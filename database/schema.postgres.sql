-- ============================================================
-- IFCE IVENTUS - BANCO DE DADOS POSTGRESQL
-- Script de Criação e Migração Idempotente para PostgreSQL 14+
-- Compatível com Supabase (Direct & Pooler), Vercel Postgres e Render
-- ============================================================

-- 1. Tipos ENUM
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'perfil_usuario_enum') THEN
        CREATE TYPE perfil_usuario_enum AS ENUM ('ADMINISTRADOR', 'PROFESSOR', 'PARTICIPANTE');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_conta_enum') THEN
        CREATE TYPE status_conta_enum AS ENUM ('PENDENTE', 'ATIVO', 'RECUSADO');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'modalidade_enum') THEN
        CREATE TYPE modalidade_enum AS ENUM ('Presencial', 'Online');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_evento_enum') THEN
        CREATE TYPE status_evento_enum AS ENUM ('RASCUNHO', 'PUBLICADO', 'ENCERRADO', 'CANCELADO');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_inscricao_enum') THEN
        CREATE TYPE status_inscricao_enum AS ENUM ('CONFIRMADA', 'CANCELADA');
    END IF;
END $$;

-- 2. Tabela USUARIO
CREATE TABLE IF NOT EXISTS usuario (
    id_usuario SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    matricula VARCHAR(40) UNIQUE,
    perfil VARCHAR(30) NOT NULL DEFAULT 'PARTICIPANTE'
        CHECK (perfil IN ('ADMINISTRADOR', 'PROFESSOR', 'PARTICIPANTE')),
    status_conta VARCHAR(30) NOT NULL DEFAULT 'PENDENTE'
        CHECK (status_conta IN ('PENDENTE', 'ATIVO', 'RECUSADO')),
    email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
    email_verificado_em TIMESTAMP WITH TIME ZONE,
    foto_perfil TEXT,
    telefone VARCHAR(30),
    materias VARCHAR(200),
    card_badges JSONB,
    aprovado_por INT REFERENCES usuario(id_usuario) ON DELETE SET NULL,
    decisao_em TIMESTAMP WITH TIME ZONE,
    motivo_decisao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE usuario ADD COLUMN IF NOT EXISTS status_conta VARCHAR(30) NOT NULL DEFAULT 'PENDENTE';
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS email_verificado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS email_verificado_em TIMESTAMP WITH TIME ZONE;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS foto_perfil TEXT;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS telefone VARCHAR(30);
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS materias VARCHAR(200);
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS card_badges JSONB;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS aprovado_por INT REFERENCES usuario(id_usuario) ON DELETE SET NULL;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS decisao_em TIMESTAMP WITH TIME ZONE;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS motivo_decisao TEXT;

DO $$
BEGIN
    ALTER TABLE usuario ALTER COLUMN foto_perfil TYPE TEXT;
    ALTER TABLE usuario ALTER COLUMN matricula TYPE VARCHAR(40);
    ALTER TABLE usuario ALTER COLUMN telefone TYPE VARCHAR(30);
    ALTER TABLE usuario ALTER COLUMN materias TYPE VARCHAR(200);
EXCEPTION WHEN others THEN
    NULL;
END $$;

-- 3. Tabela EMAIL_VERIFICATION_TOKENS
CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id SERIAL PRIMARY KEY,
    id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    code_hash VARCHAR(64),
    failed_attempts INT NOT NULL DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    ip_origem VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE email_verification_tokens ADD COLUMN IF NOT EXISTS code_hash VARCHAR(64);
ALTER TABLE email_verification_tokens ADD COLUMN IF NOT EXISTS failed_attempts INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_email_verif_usuario ON email_verification_tokens(id_usuario);
CREATE INDEX IF NOT EXISTS idx_email_verif_expires ON email_verification_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_email_verif_code ON email_verification_tokens(code_hash);

-- Backfill seguro de contas legadas sem tokens de verificação
UPDATE usuario
SET email_verificado = TRUE,
    email_verificado_em = COALESCE(email_verificado_em, created_at, CURRENT_TIMESTAMP)
WHERE status_conta = 'ATIVO'
  AND email_verificado = FALSE
  AND (
    perfil <> 'PARTICIPANTE'
    OR NOT EXISTS (
      SELECT 1 FROM email_verification_tokens evt WHERE evt.id_usuario = usuario.id_usuario
    )
  );

UPDATE usuario
SET status_conta = 'ATIVO'
WHERE perfil = 'PARTICIPANTE' AND status_conta = 'PENDENTE';

-- 4. Tabela PASSWORD_RESET_TOKENS
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id SERIAL PRIMARY KEY,
    id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    code_hash VARCHAR(64) NOT NULL,
    failed_attempts INT NOT NULL DEFAULT 0,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    ip_origem VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pwd_reset_usuario ON password_reset_tokens(id_usuario);
CREATE INDEX IF NOT EXISTS idx_pwd_reset_expires ON password_reset_tokens(expires_at);

-- 5. Tabela EVENTO
CREATE TABLE IF NOT EXISTS evento (
    id_evento SERIAL PRIMARY KEY,
    id_organizador INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE RESTRICT ON UPDATE CASCADE,
    titulo VARCHAR(150) NOT NULL,
    descricao TEXT,
    banner_url TEXT,
    data_inicio TIMESTAMP WITH TIME ZONE NOT NULL,
    data_fim TIMESTAMP WITH TIME ZONE NOT NULL,
    inicio_inscricoes TIMESTAMP WITH TIME ZONE NOT NULL,
    fim_inscricoes TIMESTAMP WITH TIME ZONE NOT NULL,
    local VARCHAR(150) NOT NULL,
    modalidade VARCHAR(20) NOT NULL DEFAULT 'Presencial' CHECK (modalidade IN ('Presencial', 'Online')),
    status VARCHAR(20) NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO', 'PUBLICADO', 'ENCERRADO', 'CANCELADO')),
    status_alterado_em TIMESTAMP WITH TIME ZONE,
    co_organizadores_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    emite_certificado BOOLEAN NOT NULL DEFAULT TRUE,
    percentual_minimo_presenca INT NOT NULL DEFAULT 75,
    categoria VARCHAR(40),
    tipo_evento VARCHAR(80),
    carga_horaria INT NOT NULL DEFAULT 20,
    limite_vagas INT NOT NULL DEFAULT 100,
    horario_formatado VARCHAR(80),
    data_formatada VARCHAR(120),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE evento ADD COLUMN IF NOT EXISTS status_alterado_em TIMESTAMP WITH TIME ZONE;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS co_organizadores_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS emite_certificado BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS percentual_minimo_presenca INT NOT NULL DEFAULT 75;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS categoria VARCHAR(40);
ALTER TABLE evento ADD COLUMN IF NOT EXISTS tipo_evento VARCHAR(80);
ALTER TABLE evento ADD COLUMN IF NOT EXISTS carga_horaria INT NOT NULL DEFAULT 20;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS limite_vagas INT NOT NULL DEFAULT 100;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS horario_formatado VARCHAR(80);
ALTER TABLE evento ADD COLUMN IF NOT EXISTS data_formatada VARCHAR(120);

DO $$
BEGIN
    ALTER TABLE evento ALTER COLUMN banner_url TYPE TEXT;
    ALTER TABLE evento ALTER COLUMN local TYPE VARCHAR(150);
EXCEPTION WHEN others THEN
    NULL;
END $$;

UPDATE evento
SET status_alterado_em = CURRENT_TIMESTAMP
WHERE status IN ('ENCERRADO', 'CANCELADO') AND status_alterado_em IS NULL;

-- 6. Tabela ATIVIDADE
CREATE TABLE IF NOT EXISTS atividade (
    id_atividade SERIAL PRIMARY KEY,
    id_evento INT NOT NULL REFERENCES evento(id_evento) ON DELETE CASCADE ON UPDATE CASCADE,
    titulo VARCHAR(150) NOT NULL,
    descricao TEXT,
    tipo VARCHAR(50) NOT NULL DEFAULT 'Palestra',
    dia VARCHAR(80),
    horario VARCHAR(80),
    conta_percentual BOOLEAN NOT NULL DEFAULT TRUE,
    data_hora_inicio TIMESTAMP WITH TIME ZONE NOT NULL,
    data_hora_fim TIMESTAMP WITH TIME ZONE NOT NULL,
    local VARCHAR(150) NOT NULL,
    limite_vagas INT NOT NULL DEFAULT 100 CHECK (limite_vagas > 0),
    carga_horaria INT NOT NULL DEFAULT 20,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE atividade ADD COLUMN IF NOT EXISTS dia VARCHAR(80);
ALTER TABLE atividade ADD COLUMN IF NOT EXISTS horario VARCHAR(80);
ALTER TABLE atividade ADD COLUMN IF NOT EXISTS conta_percentual BOOLEAN NOT NULL DEFAULT TRUE;

-- 7. Tabela INSCRICAO
CREATE TABLE IF NOT EXISTS inscricao (
    id_inscricao SERIAL PRIMARY KEY,
    id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE ON UPDATE CASCADE,
    id_atividade INT NOT NULL REFERENCES atividade(id_atividade) ON DELETE CASCADE ON UPDATE CASCADE,
    data_inscricao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA' CHECK (status IN ('CONFIRMADA', 'CANCELADA')),
    CONSTRAINT uk_usuario_atividade UNIQUE (id_usuario, id_atividade)
);

-- 8. Tabela FREQUENCIA
CREATE TABLE IF NOT EXISTS frequencia (
    id_frequencia SERIAL PRIMARY KEY,
    id_inscricao INT NOT NULL REFERENCES inscricao(id_inscricao) ON DELETE CASCADE ON UPDATE CASCADE,
    id_atividade INT REFERENCES atividade(id_atividade) ON DELETE CASCADE ON UPDATE CASCADE,
    presente BOOLEAN NOT NULL DEFAULT FALSE,
    status_presenca VARCHAR(1) NOT NULL DEFAULT 'P',
    data_registro TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE frequencia ADD COLUMN IF NOT EXISTS id_atividade INT REFERENCES atividade(id_atividade) ON DELETE CASCADE;
ALTER TABLE frequencia ADD COLUMN IF NOT EXISTS status_presenca VARCHAR(1) NOT NULL DEFAULT 'P';

DO $$
BEGIN
    ALTER TABLE frequencia DROP CONSTRAINT IF EXISTS frequencia_id_inscricao_key;
EXCEPTION WHEN others THEN
    NULL;
END $$;

UPDATE frequencia f
SET id_atividade = COALESCE(
        f.id_atividade,
        (SELECT i.id_atividade FROM inscricao i WHERE i.id_inscricao = f.id_inscricao LIMIT 1)
    ),
    status_presenca = CASE
        WHEN f.status_presenca IN ('P', 'F', 'J') THEN f.status_presenca
        WHEN f.presente THEN 'P'
        ELSE 'F'
    END;

CREATE UNIQUE INDEX IF NOT EXISTS uk_frequencia_inscricao_atividade
    ON frequencia (id_inscricao, COALESCE(id_atividade, 0));

-- 9. Tabela CERTIFICADO
CREATE TABLE IF NOT EXISTS certificado (
    id_certificado SERIAL PRIMARY KEY,
    id_frequencia INT REFERENCES frequencia(id_frequencia) ON DELETE SET NULL ON UPDATE CASCADE,
    id_usuario INT REFERENCES usuario(id_usuario) ON DELETE SET NULL ON UPDATE CASCADE,
    id_evento INT REFERENCES evento(id_evento) ON DELETE SET NULL ON UPDATE CASCADE,
    codigo_validacao VARCHAR(64) NOT NULL UNIQUE,
    status_aprovacao VARCHAR(20) NOT NULL DEFAULT 'PENDENTE' CHECK (status_aprovacao IN ('PENDENTE', 'APROVADO', 'RECUSADO')),
    participante_nome VARCHAR(150),
    participante_matricula VARCHAR(60),
    evento_titulo VARCHAR(200),
    atividade_titulo VARCHAR(200),
    organizador_nome VARCHAR(150),
    carga_horaria INT NOT NULL DEFAULT 20,
    data_evento VARCHAR(120),
    data_emissao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE certificado ADD COLUMN IF NOT EXISTS id_usuario INT REFERENCES usuario(id_usuario) ON DELETE SET NULL;
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS id_evento INT REFERENCES evento(id_evento) ON DELETE SET NULL;
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS status_aprovacao VARCHAR(20) NOT NULL DEFAULT 'PENDENTE';
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS participante_nome VARCHAR(150);
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS participante_matricula VARCHAR(60);
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS evento_titulo VARCHAR(200);
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS atividade_titulo VARCHAR(200);
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS organizador_nome VARCHAR(150);
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS carga_horaria INT NOT NULL DEFAULT 20;
ALTER TABLE certificado ADD COLUMN IF NOT EXISTS data_evento VARCHAR(120);

DO $$
BEGIN
    ALTER TABLE certificado ALTER COLUMN participante_nome TYPE VARCHAR(150);
    ALTER TABLE certificado ALTER COLUMN participante_matricula TYPE VARCHAR(60);
    ALTER TABLE certificado ALTER COLUMN evento_titulo TYPE VARCHAR(200);
    ALTER TABLE certificado ALTER COLUMN atividade_titulo TYPE VARCHAR(200);
    ALTER TABLE certificado ALTER COLUMN organizador_nome TYPE VARCHAR(150);
    ALTER TABLE certificado ALTER COLUMN data_evento TYPE VARCHAR(120);
EXCEPTION WHEN others THEN
    NULL;
END $$;

-- 10. Tabela FAVORITO
CREATE TABLE IF NOT EXISTS favorito (
    id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    id_evento INT NOT NULL REFERENCES evento(id_evento) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_usuario, id_evento)
);

-- 11. Tabela FEEDBACK_EVENTO
CREATE TABLE IF NOT EXISTS feedback_evento (
    id_feedback SERIAL PRIMARY KEY,
    id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    id_evento INT NOT NULL REFERENCES evento(id_evento) ON DELETE CASCADE,
    nota INT NOT NULL CHECK (nota BETWEEN 1 AND 5),
    comentario TEXT,
    check_in_confirmado BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_feedback_usuario_evento UNIQUE (id_usuario, id_evento)
);

-- 12. Tabela EVENTO_LOG
CREATE TABLE IF NOT EXISTS evento_log (
    id_log SERIAL PRIMARY KEY,
    id_evento INT NOT NULL REFERENCES evento(id_evento) ON DELETE CASCADE,
    autor_id INT REFERENCES usuario(id_usuario) ON DELETE SET NULL,
    autor_nome VARCHAR(120) NOT NULL,
    acao VARCHAR(80) NOT NULL,
    detalhes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. Índices de Integridade e Performance por Evento
CREATE INDEX IF NOT EXISTS idx_evento_organizador ON evento(id_organizador);
CREATE INDEX IF NOT EXISTS idx_atividade_evento ON atividade(id_evento);
CREATE INDEX IF NOT EXISTS idx_inscricao_atividade ON inscricao(id_atividade);
CREATE INDEX IF NOT EXISTS idx_inscricao_usuario ON inscricao(id_usuario);
CREATE INDEX IF NOT EXISTS idx_frequencia_inscricao ON frequencia(id_inscricao);
CREATE INDEX IF NOT EXISTS idx_feedback_usuario ON feedback_evento(id_usuario);
CREATE INDEX IF NOT EXISTS idx_feedback_evento ON feedback_evento(id_evento);
CREATE INDEX IF NOT EXISTS idx_evento_log_evento ON evento_log(id_evento);

-- Nota: O primeiro administrador do ambiente de produção deve ser criado pela tela inicial
-- de configuração do sistema ou pelas variáveis INITIAL_ADMIN_EMAIL / INITIAL_ADMIN_PASSWORD.
