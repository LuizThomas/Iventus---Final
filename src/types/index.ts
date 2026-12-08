export type PerfilUsuario = 'ADMINISTRADOR' | 'PROFESSOR' | 'PARTICIPANTE';

export type StatusConta = 'ATIVO' | 'PENDENTE' | 'RECUSADO';

export type StatusEvento = 'RASCUNHO' | 'PUBLICADO' | 'ENCERRADO' | 'CANCELADO';

export type StatusInscricao = 'CONFIRMADA' | 'CANCELADA';

export type StatusPresenca = 'P' | 'F' | 'J';

export type CategoriaEvento = 'Ensino' | 'Pesquisa' | 'Extensão' | 'Workshop';

export type PassportAxisId =
  | 'Ensino'
  | 'Pesquisa'
  | 'Extensao'
  | 'Workshop'
  | 'Inovacao'
  | 'Simposios';

export type TipoEvento =
  | 'Palestra'
  | 'Oficina / Workshop'
  | 'Gincana / Competição'
  | 'Minicurso'
  | 'Simpósio / Mesa Redonda'
  | 'Feira / Exposição';

export type BadgeFamilyId =
  | 'cirurgico'
  | 'destruidor'
  | 'disciplinado'
  | 'enciclopedico'
  | 'implacavel'
  | 'pesquisador'
  | 'voz_ativa';

export interface Usuario {
  id_usuario: number;
  nome: string;
  email: string;
  senha_hash?: string;
  matricula?: string | null;
  perfil: PerfilUsuario;
  status_conta?: StatusConta;
  email_verificado?: boolean;
  email_verificado_em?: string | null;
  foto_perfil?: string | null;
  telefone?: string | null;
  materias?: string | null;
  card_badges?: string[] | null;
  aprovado_por?: number | null;
  decisao_em?: string | null;
  motivo_decisao?: string | null;
  created_at: string;
}

export interface StaffOrganizerSummary {
  id_usuario: number;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
  materias?: string | null;
}

export interface Evento {
  id_evento: number;
  id_organizador: number;
  organizador_nome?: string;
  co_organizadores_ids?: number[];
  co_organizadores_nomes?: string[];
  titulo: string;
  descricao: string;
  banner_url?: string | null;
  data_inicio: string;
  data_fim: string;
  inicio_inscricoes: string;
  fim_inscricoes: string;
  status: StatusEvento;
  status_alterado_em?: string | null;
  emite_certificado?: boolean;
  percentual_minimo_presenca?: number;
  local: string;
  modalidade: 'Presencial' | 'Online';
  categoria?: CategoriaEvento | null;
  tipo_evento?: TipoEvento | string | null;
  carga_horaria?: number;
  limite_vagas?: number | null;
  horario_formatado?: string;
  data_formatada?: string;
  created_at: string;
  inscritos_count?: number;
}

export interface Atividade {
  id_atividade: number;
  id_evento: number;
  titulo: string;
  descricao?: string;
  tipo: string;
  dia?: string;
  horario?: string;
  conta_percentual?: boolean;
  data_hora_inicio: string;
  data_hora_fim: string;
  local: string;
  limite_vagas: number;
  vagas_ocupadas?: number;
  carga_horaria?: number;
  created_at: string;
}

export interface Inscricao {
  id_inscricao: number;
  id_usuario: number;
  id_atividade: number;
  data_inscricao: string;
  status: StatusInscricao;
  usuario_nome?: string;
  usuario_email?: string;
  usuario_matricula?: string;
  usuario_turma?: string;
  usuario_perfil?: PerfilUsuario;
  atividade_titulo?: string;
  evento_titulo?: string;
  evento_id?: number;
  evento_local?: string;
  evento_modalidade?: 'Presencial' | 'Online';
  evento_data?: string;
  presente?: boolean | null;
  status_presenca?: StatusPresenca | null;
  frequencia_registrada_em?: string | null;
}

export interface Frequencia {
  id_frequencia: number;
  id_inscricao: number;
  id_atividade?: number;
  presente: boolean;
  status_presenca: StatusPresenca;
  data_registro: string;
}

export interface Certificado {
  id_certificado: number;
  id_frequencia: number;
  id_usuario?: number;
  id_evento?: number;
  codigo_validacao: string;
  data_emissao: string;
  status_aprovacao?: 'PENDENTE' | 'APROVADO' | 'RECUSADO';
  participante_nome?: string;
  participante_matricula?: string;
  participante_cpf?: string;
  evento_titulo?: string;
  atividade_titulo?: string;
  organizador_nome?: string;
  carga_horaria?: number;
  data_evento?: string;
}

export interface SolicitacaoCertificadoModeracao {
  id_certificado: number;
  evento_titulo: string;
  organizador_nome: string;
  data_solicitacao: string;
  status_moderacao: 'PENDENTE' | 'APROVADO' | 'RECUSADO';
  participante_nome: string;
}

export interface EventoFeedback {
  id_feedback: number;
  id_evento: number;
  id_usuario: number;
  nota: number;
  comentario?: string | null;
  check_in_confirmado: boolean;
  created_at: string;
  evento_titulo?: string;
  organizador_id?: number;
  usuario_nome?: string;
  usuario_email?: string;
}

export interface EventoAuditLog {
  id_log: number;
  id_evento: number;
  autor_id?: number | null;
  autor_nome: string;
  acao: string;
  detalhes?: string | null;
  created_at: string;
}

