import { Pool, PoolClient, PoolConfig, QueryResult, QueryResultRow } from 'pg';
import bcrypt from 'bcryptjs';

export type DatabaseProviderKind =
  | 'supabase-pooler'
  | 'supabase-direct'
  | 'neon'
  | 'localhost'
  | 'postgres'
  | 'none';

export interface ParsedPostgresConnection {
  host: string;
  port: number;
  user?: string;
  password?: string;
  database: string;
  options?: string;
  sslMode: string | null;
  sslDisabled: boolean;
  isLocalhost: boolean;
  provider: DatabaseProviderKind;
}

export interface DatabaseConnectionResolution {
  configured: boolean;
  sourceVar: string | null;
  sanitizedUrl?: string;
  parsed: ParsedPostgresConnection | null;
  parseError: string | null;
  poolConfig: PoolConfig | null;
}

export interface DatabaseDiagnostics {
  configured: boolean;
  provider: DatabaseProviderKind;
  sourceVar: string | null;
  host: string | null;
  port: number | null;
  database: string | null;
  sslEnabled: boolean;
  sslMode: string | null;
  parseError: string | null;
  schemaReady: boolean;
}

/**
 * Redacts credentials from any PostgreSQL URI that might appear inside error strings.
 */
export function redactConnectionSecrets(input?: string): string {
  if (!input) return '';
  return input.replace(/(postgres(?:ql)?:\/\/)([^:@\s]+)(?::([^@\s]*))?@/gi, '$1***:***@');
}

/**
 * Sanitizes and validates the PostgreSQL connection string.
 * Strips outer quotes, `psql` CLI prefixes, whitespace, and accidental trailing punctuation.
 */
export function sanitizeConnectionString(raw?: string): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^psql\s+/i, '').trim();
  cleaned = cleaned.replace(/^["']|["']$/g, '').trim();
  cleaned = cleaned.replace(/[),;]+$/, '').trim();
  cleaned = cleaned.replace(/^["']|["']$/g, '').trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

/**
 * Detects if the connection string is an unresolved placeholder (e.g. Supabase [YOUR-PASSWORD] template).
 */
export function isPlaceholderUrl(url?: string): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  return (
    lower.includes('dpg-xxxxx') ||
    lower.includes('my_database_url') ||
    lower.includes('example.com') ||
    lower.includes('your-render-db') ||
    lower.includes('user:password@localhost') ||
    lower.includes('usuario:senha@host') ||
    lower.includes('[your-password]') ||
    lower.includes('your_password') ||
    lower.includes('your-password') ||
    lower.includes('<password>') ||
    lower.includes('sua_senha') ||
    lower.includes('[sua-senha]')
  );
}

function tryDecodeUriPart(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function detectDatabaseProvider(host: string): DatabaseProviderKind {
  const normalized = host.toLowerCase();
  if (normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1' || normalized === '[::1]') {
    return 'localhost';
  }
  if (normalized.endsWith('.pooler.supabase.com')) {
    return 'supabase-pooler';
  }
  if (normalized.endsWith('.supabase.co')) {
    return 'supabase-direct';
  }
  if (normalized.includes('neon.tech')) {
    return 'neon';
  }
  return 'postgres';
}

/**
 * Parses a PostgreSQL / Supabase URI into explicit PoolConfig fields without passing
 * raw `connectionString` into `pg-connection-string` (avoids Node SSL alias warnings
 * and handles unencoded special characters like `#`, `@`, `%` in passwords).
 */
export function parsePostgresUrl(rawUrl: string): {
  parsed?: ParsedPostgresConnection;
  error?: string;
} {
  const cleaned = sanitizeConnectionString(rawUrl);
  if (!cleaned) {
    return { error: 'String de conexão PostgreSQL vazia.' };
  }

  const schemeMatch = cleaned.match(/^(postgres(?:ql)?):\/\/(.*)$/i);
  if (!schemeMatch) {
    return {
      error:
        'Formato inválido em DATABASE_URL/POSTGRES_URL: a URI deve iniciar com "postgresql://" ou "postgres://".',
    };
  }

  const rest = schemeMatch[2].trim();
  if (!rest) {
    return { error: 'URI PostgreSQL incompleta: informe host e banco de dados após "://".' };
  }

  // Match either `userinfo@host(:port)?(/database)?(?query)?` or `host(:port)?(/database)?(?query)?`.
  // Greedy `(.+)` before `@` cleanly consumes `@`, `#`, `?`, or `%` characters inside passwords.
  const authorityWithUserMatch = rest.match(
    /^(.+)@([a-zA-Z0-9._-]+|\[[0-9a-fA-F:]+\])(?::(\d{1,5}))?(?:\/([^?#]*))?(?:\?([^#]*))?(?:#.*)?$/
  );
  const authorityNoUserMatch = !authorityWithUserMatch
    ? rest.match(
        /^([a-zA-Z0-9._-]+|\[[0-9a-fA-F:]+\])(?::(\d{1,5}))?(?:\/([^?#]*))?(?:\?([^#]*))?(?:#.*)?$/
      )
    : null;

  let rawUserInfo: string | undefined;
  let host = '';
  let rawPort: string | undefined;
  let rawDatabase: string | undefined;
  let rawQuery: string | undefined;

  if (authorityWithUserMatch) {
    rawUserInfo = authorityWithUserMatch[1];
    host = authorityWithUserMatch[2];
    rawPort = authorityWithUserMatch[3];
    rawDatabase = authorityWithUserMatch[4];
    rawQuery = authorityWithUserMatch[5];
  } else if (authorityNoUserMatch) {
    host = authorityNoUserMatch[1];
    rawPort = authorityNoUserMatch[2];
    rawDatabase = authorityNoUserMatch[3];
    rawQuery = authorityNoUserMatch[4];
  } else {
    try {
      const fallbackUrl = new URL(cleaned);
      host = fallbackUrl.hostname;
      rawPort = fallbackUrl.port || undefined;
      rawDatabase = fallbackUrl.pathname.replace(/^\/+/, '');
      rawQuery = fallbackUrl.search.replace(/^\?/, '');
      if (fallbackUrl.username || fallbackUrl.password) {
        rawUserInfo = `${fallbackUrl.username}:${fallbackUrl.password}`;
      }
    } catch {
      return {
        error:
          'Não foi possível interpretar a URI PostgreSQL (verifique se caracteres especiais na senha ou host estão corretos).',
      };
    }
  }

  host = host.replace(/^\[|\]$/g, '').trim();
  if (!host) {
    return { error: 'Host ausente na URI do PostgreSQL.' };
  }

  const port = rawPort ? Number(rawPort) : 5432;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { error: `Porta PostgreSQL inválida na URI ("${rawPort}").` };
  }

  let user: string | undefined;
  let password: string | undefined;
  if (rawUserInfo !== undefined) {
    const colonIdx = rawUserInfo.indexOf(':');
    if (colonIdx === -1) {
      user = tryDecodeUriPart(rawUserInfo);
    } else {
      user = tryDecodeUriPart(rawUserInfo.slice(0, colonIdx));
      password = tryDecodeUriPart(rawUserInfo.slice(colonIdx + 1));
    }
  }

  const database = tryDecodeUriPart((rawDatabase || '').replace(/^\/+/, '').trim()) || 'postgres';
  const searchParams = new URLSearchParams(rawQuery || '');
  const sslMode = searchParams.get('sslmode')?.trim().toLowerCase() || null;
  const sslParam = searchParams.get('ssl')?.trim().toLowerCase() || null;
  const optionsParam = searchParams.get('options')?.trim() || undefined;

  const provider = detectDatabaseProvider(host);
  const isLocalhost = provider === 'localhost';
  const envSslMode = process.env.PGSSLMODE?.trim().toLowerCase();
  const sslDisabled =
    isLocalhost ||
    envSslMode === 'disable' ||
    sslMode === 'disable' ||
    sslParam === 'false' ||
    sslParam === '0';

  return {
    parsed: {
      host,
      port,
      user,
      password,
      database,
      options: optionsParam,
      sslMode,
      sslDisabled,
      isLocalhost,
      provider,
    },
  };
}

function collectPrefixedEnvCandidates(
  suffixRegex: RegExp,
  excludeRegex?: RegExp
): Array<{ key: string; value: string }> {
  return Object.entries(process.env)
    .filter(
      ([key, value]) =>
        Boolean(value) &&
        suffixRegex.test(key) &&
        (!excludeRegex || !excludeRegex.test(key))
    )
    .sort(([a], [b]) => b.localeCompare(a, undefined, { numeric: true }))
    .map(([key, value]) => ({ key, value: value as string }));
}

function buildDiscretePgUrlFromEnv(): { sourceVar: string; url: string } | null {
  const host = sanitizeConnectionString(process.env.PGHOST || process.env.POSTGRES_HOST);
  const user = sanitizeConnectionString(process.env.PGUSER || process.env.POSTGRES_USER);
  const database =
    sanitizeConnectionString(process.env.PGDATABASE || process.env.POSTGRES_DATABASE) || 'postgres';
  const password = process.env.PGPASSWORD ?? process.env.POSTGRES_PASSWORD ?? '';
  const port = sanitizeConnectionString(process.env.PGPORT) || '5432';

  if (!host || !user) return null;

  const encodedUser = encodeURIComponent(user);
  const encodedPass = password ? `:${encodeURIComponent(password)}` : '';
  const sslSuffix =
    process.env.PGSSLMODE?.trim().toLowerCase() === 'disable' ? '?sslmode=disable' : '';

  return {
    sourceVar: 'PGHOST/PGUSER/PGDATABASE',
    url: `postgresql://${encodedUser}${encodedPass}@${host}:${port}/${encodeURIComponent(database)}${sslSuffix}`,
  };
}

function buildPoolConfigFromParsed(parsed: ParsedPostgresConnection): PoolConfig {
  const isVercel = Boolean(process.env.VERCEL);
  return {
    host: parsed.host,
    port: parsed.port,
    user: parsed.user,
    password: parsed.password,
    database: parsed.database,
    options: parsed.options,
    application_name: 'ifce-iventus',
    ssl: parsed.sslDisabled ? false : { rejectUnauthorized: false },
    max: isVercel ? 3 : isProductionEnvironment() ? 8 : 5,
    idleTimeoutMillis: isVercel ? 5000 : 10000,
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: isVercel,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  };
}

/**
 * Resolves the PostgreSQL connection source cleanly across local `.env`, Vercel,
 * and Supabase (preferring IPv4-safe Pooler URLs before Direct/Non-Pooling URLs).
 */
export function resolveDatabaseConnectionConfig(): DatabaseConnectionResolution {
  const primaryNamedKeys = [
    'DATABASE_URL',
    'POSTGRES_URL',
    'SUPABASE_DB_URL',
    'SUPABASE_DATABASE_URL',
    'SUPABASE_POSTGRES_URL',
    'POSTGRES_PRISMA_URL',
  ];

  const prefixedPooled = collectPrefixedEnvCandidates(
    /^(?:DATABASE\d*|STORAGE\d*|SUPABASE\d*)_(?:DATABASE_URL|POSTGRES_URL|POSTGRES_PRISMA_URL)$/i,
    /(?:NON_POOLING|UNPOOLED|DIRECT)/i
  );

  const secondaryKeys = [
    'POSTGRES_URL_NON_POOLING',
    'DIRECT_URL',
    'SUPABASE_DIRECT_URL',
    'RENDER_DATABASE_URL',
  ];

  const prefixedDirect = collectPrefixedEnvCandidates(
    /^(?:DATABASE\d*|STORAGE\d*|SUPABASE\d*)_(?:POSTGRES_URL_NON_POOLING|DIRECT_URL|URL_UNPOOLED)$/i
  );

  const rawCandidates: Array<{ key: string; raw?: string }> = [
    ...primaryNamedKeys.map((key) => ({ key, raw: process.env[key] })),
    ...prefixedPooled.map((item) => ({ key: item.key, raw: item.value })),
    ...secondaryKeys.map((key) => ({ key, raw: process.env[key] })),
    ...prefixedDirect.map((item) => ({ key: item.key, raw: item.value })),
  ];

  const discretePg = buildDiscretePgUrlFromEnv();
  if (discretePg) {
    rawCandidates.push({ key: discretePg.sourceVar, raw: discretePg.url });
  }

  let firstInvalidCandidate: { key: string; sanitized: string; error: string } | null = null;

  for (const candidate of rawCandidates) {
    const cleaned = sanitizeConnectionString(candidate.raw);
    if (!cleaned || isPlaceholderUrl(cleaned)) {
      continue;
    }

    const { parsed, error } = parsePostgresUrl(cleaned);
    if (parsed) {
      return {
        configured: true,
        sourceVar: candidate.key,
        sanitizedUrl: cleaned,
        parsed,
        parseError: null,
        poolConfig: buildPoolConfigFromParsed(parsed),
      };
    }

    if (!firstInvalidCandidate && error) {
      firstInvalidCandidate = { key: candidate.key, sanitized: cleaned, error };
    }
  }

  if (firstInvalidCandidate) {
    return {
      configured: false,
      sourceVar: firstInvalidCandidate.key,
      sanitizedUrl: firstInvalidCandidate.sanitized,
      parsed: null,
      parseError: `${firstInvalidCandidate.key}: ${firstInvalidCandidate.error}`,
      poolConfig: null,
    };
  }

  return {
    configured: false,
    sourceVar: null,
    sanitizedUrl: undefined,
    parsed: null,
    parseError: null,
    poolConfig: null,
  };
}

const initialResolution = resolveDatabaseConnectionConfig();

export const sanitizedUrl = initialResolution.sanitizedUrl;
export const isConfiguredWithRealDatabase = initialResolution.configured;

export function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
}

export function isDemoModeEnabled(): boolean {
  if (process.env.ENABLE_DEMO_MODE === 'true') {
    return true;
  }
  if (isProductionEnvironment()) {
    return false;
  }
  return !resolveDatabaseConnectionConfig().configured;
}

export interface InMemoryUser {
  id_usuario: number;
  nome: string;
  email: string;
  senha_hash: string;
  matricula: string | null;
  perfil: 'ADMINISTRADOR' | 'PROFESSOR' | 'PARTICIPANTE';
  status_conta: 'PENDENTE' | 'ATIVO' | 'RECUSADO';
  email_verificado: boolean;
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

export interface InMemoryVerificationToken {
  id: number;
  id_usuario: number;
  token_hash: string;
  code_hash?: string | null;
  failed_attempts: number;
  expires_at: string;
  used_at: string | null;
  ip_origem?: string | null;
  created_at: string;
}

export interface InMemoryPasswordResetToken {
  id: number;
  id_usuario: number;
  token_hash: string;
  code_hash: string;
  failed_attempts: number;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface InMemoryEvent {
  id_evento: number;
  id_organizador: number;
  organizador_nome: string;
  co_organizadores_ids?: number[];
  titulo: string;
  descricao: string;
  banner_url: string | null;
  data_inicio: string;
  data_fim: string;
  inicio_inscricoes: string;
  fim_inscricoes: string;
  local: string;
  modalidade: 'Presencial' | 'Online';
  status: 'RASCUNHO' | 'PUBLICADO' | 'ENCERRADO' | 'CANCELADO';
  status_alterado_em?: string | null;
  emite_certificado?: boolean;
  percentual_minimo_presenca?: number;
  categoria?: 'Ensino' | 'Pesquisa' | 'Extensão' | 'Workshop';
  tipo_evento?: string;
  carga_horaria?: number;
  limite_vagas?: number;
  horario_formatado: string;
  data_formatada: string;
  created_at: string;
}

export interface InMemoryActivity {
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
  carga_horaria: number;
  created_at: string;
}

export interface InMemoryEventInscription {
  id_inscricao: number;
  id_usuario: number;
  id_atividade: number;
  id_evento: number;
  status: 'CONFIRMADA' | 'CANCELADA';
  data_inscricao: string;
}

export interface InMemoryAttendance {
  id_frequencia: number;
  id_inscricao: number;
  id_atividade?: number;
  presente: boolean;
  status_presenca?: 'P' | 'F' | 'J';
  data_registro: string;
}

export interface InMemoryCertificate {
  id_certificado: number;
  id_frequencia: number;
  id_usuario?: number | null;
  id_evento?: number | null;
  codigo_validacao: string;
  data_emissao: string;
  status_aprovacao: 'PENDENTE' | 'APROVADO' | 'RECUSADO';
  participante_nome: string;
  participante_matricula: string | null;
  evento_titulo: string;
  atividade_titulo: string;
  organizador_nome: string;
  carga_horaria: number;
  data_evento: string;
}

export interface InMemoryEventFeedback {
  id_feedback: number;
  id_evento: number;
  id_usuario: number;
  nota: number;
  comentario: string | null;
  check_in_confirmado: boolean;
  created_at: string;
}

export interface InMemoryEventLog {
  id_log: number;
  id_evento: number;
  autor_id?: number | null;
  autor_nome: string;
  acao: string;
  detalhes?: string | null;
  created_at: string;
}

// Lazy demo data only used in non-production preview or explicit ENABLE_DEMO_MODE=true
let cachedDemoHash: string | null = null;
function getDemoHash(): string {
  if (!cachedDemoHash) {
    cachedDemoHash = bcrypt.hashSync('alunoifce', 10);
  }
  return cachedDemoHash;
}

function createInitialDemoUsers(): InMemoryUser[] {
  const hash = getDemoHash();
  return [
    {
      id_usuario: 1,
      nome: 'Luiz Thomas Marte Moreira',
      email: 'luiz.thomas@gmail.com',
      senha_hash: hash,
      matricula: '123456789101112',
      perfil: 'PARTICIPANTE',
      status_conta: 'ATIVO',
      email_verificado: true,
      email_verificado_em: '2024-01-10T10:05:00Z',
      telefone: '(88) 99999-9999',
      created_at: '2024-01-10T10:00:00Z',
    },
    {
      id_usuario: 2,
      nome: 'Lucas Nogueira',
      email: 'lucas.nogueira@ifce.edu.br',
      senha_hash: hash,
      matricula: 'ADM-2024-991',
      perfil: 'ADMINISTRADOR',
      status_conta: 'ATIVO',
      email_verificado: true,
      email_verificado_em: '2023-12-01T08:05:00Z',
      telefone: '(88) 98888-0001',
      materias: 'Gestão de Tecnologia e Redes',
      created_at: '2023-12-01T08:00:00Z',
    },
    {
      id_usuario: 3,
      nome: 'Saulo Bezerra',
      email: 'saulo_bezerra@gmail.com',
      senha_hash: hash,
      matricula: 'DOC-8831',
      perfil: 'PROFESSOR',
      status_conta: 'ATIVO',
      email_verificado: true,
      email_verificado_em: '2023-11-15T09:05:00Z',
      telefone: '(88) 96798-1099',
      materias: 'LDS ARQM',
      created_at: '2023-11-15T09:00:00Z',
    },
    {
      id_usuario: 4,
      nome: 'José Olinda',
      email: 'jose.olinda@ifce.edu.br',
      senha_hash: hash,
      matricula: 'DOC-7720',
      perfil: 'PROFESSOR',
      status_conta: 'ATIVO',
      email_verificado: true,
      email_verificado_em: '2023-10-10T11:05:00Z',
      telefone: '(88) 97777-2233',
      materias: 'Algoritmos e Estruturas de Dados',
      created_at: '2023-10-10T11:00:00Z',
    },
    {
      id_usuario: 5,
      nome: 'Lyrane Brito Bezerra',
      email: 'lyrane@ifce.edu.br',
      senha_hash: hash,
      matricula: 'DOC-5501',
      perfil: 'PROFESSOR',
      status_conta: 'ATIVO',
      email_verificado: true,
      email_verificado_em: '2024-02-01T14:05:00Z',
      telefone: '(88) 99655-4433',
      materias: 'Inteligência Artificial',
      created_at: '2024-02-01T14:00:00Z',
    },
    {
      id_usuario: 16,
      nome: 'Mariana Ribeiro Feitosa',
      email: 'mariana.feitosa@gmail.com',
      senha_hash: hash,
      matricula: '20241INFO08',
      perfil: 'PARTICIPANTE',
      status_conta: 'ATIVO',
      email_verificado: false,
      email_verificado_em: null,
      telefone: '(88) 99888-1122',
      created_at: '2026-10-14T09:15:00Z',
    },
    {
      id_usuario: 17,
      nome: 'Prof. Rodrigo Cavalcante Maia',
      email: 'rodrigo.maia@ifce.edu.br',
      senha_hash: hash,
      matricula: 'DOC-9912',
      perfil: 'PROFESSOR',
      status_conta: 'PENDENTE',
      email_verificado: true,
      email_verificado_em: '2026-10-14T10:30:00Z',
      telefone: '(88) 99777-3344',
      materias: 'Sistemas Embarcados e IoT',
      created_at: '2026-10-14T10:30:00Z',
    },
    {
      id_usuario: 18,
      nome: 'Profa. Fernanda Alencar Moura',
      email: 'fernanda.moura@ifce.edu.br',
      senha_hash: hash,
      matricula: 'DOC-9945',
      perfil: 'PROFESSOR',
      status_conta: 'PENDENTE',
      email_verificado: true,
      email_verificado_em: '2026-10-15T14:20:00Z',
      telefone: '(88) 99612-8890',
      materias: 'Engenharia de Software e Banco de Dados',
      created_at: '2026-10-15T14:20:00Z',
    },
  ];
}

export const inMemoryUsers: InMemoryUser[] = isDemoModeEnabled() ? createInitialDemoUsers() : [];
export const inMemoryVerificationTokens: InMemoryVerificationToken[] = [];
export const inMemoryPasswordResetTokens: InMemoryPasswordResetToken[] = [];

export const inMemoryEvents: InMemoryEvent[] = isDemoModeEnabled()
  ? [
      {
        id_evento: 1,
        id_organizador: 3,
        organizador_nome: 'Saulo Bezerra',
        titulo: 'Semana da Computação 2024',
        descricao:
          'A Semana da Computação é o maior evento acadêmico integrado de ciência da computação e tecnologia do IFCE Campus Cedro. Inclui minicursos práticos, maratonas de programação, palestras sobre o mercado de tecnologia e mostras de projetos de iniciação científica e extensão.',
        banner_url: null,
        data_inicio: '2024-05-16 08:00:00',
        data_fim: '2024-05-18 18:00:00',
        inicio_inscricoes: '2024-04-01 00:00:00',
        fim_inscricoes: '2024-05-15 23:59:59',
        status: 'PUBLICADO',
        local: 'Campus Cedro - IFCE',
        modalidade: 'Presencial',
        categoria: 'Ensino',
        tipo_evento: 'Simpósio / Mesa Redonda',
        carga_horaria: 20,
        limite_vagas: 120,
        horario_formatado: '08:00h - 18:00h',
        data_formatada: '16 a 18 de Maio de 2024',
        created_at: '2024-03-01T10:00:00Z',
      },
      {
        id_evento: 2,
        id_organizador: 5,
        organizador_nome: 'Lyrane Brito Bezerra',
        co_organizadores_ids: [3],
        titulo: 'Workshop de IA',
        descricao:
          'Workshop imersivo abordando Modelos de Linguagem de Grande Escala (LLMs), Visão Computacional e agentes inteligentes aplicados à resolução de problemas regionais e automação sustentável no estado do Ceará.',
        banner_url: null,
        data_inicio: '2024-05-20 14:00:00',
        data_fim: '2024-05-20 18:00:00',
        inicio_inscricoes: '2024-04-10 00:00:00',
        fim_inscricoes: '2024-05-19 23:59:59',
        status: 'CANCELADO',
        status_alterado_em: new Date().toISOString(),
        emite_certificado: true,
        percentual_minimo_presenca: 75,
        local: 'Online',
        modalidade: 'Online',
        categoria: 'Workshop',
        tipo_evento: 'Oficina / Workshop',
        carga_horaria: 8,
        limite_vagas: 50,
        horario_formatado: '14:00h - 18:00h',
        data_formatada: '20 de Maio de 2024',
        created_at: '2024-03-10T11:00:00Z',
      },
      {
        id_evento: 3,
        id_organizador: 3,
        organizador_nome: 'Saulo Bezerra',
        co_organizadores_ids: [],
        titulo: 'Mostra Científica IFCE',
        descricao:
          'Apresentação de artigos, banners científicos e protótipos de engenharia e computação desenvolvidos pelos grupos de pesquisa do IFCE. Espaço propício para networking com pesquisadores, empresas juniores e fomento à inovação.',
        banner_url: null,
        data_inicio: '2024-06-05 13:00:00',
        data_fim: '2024-06-05 17:00:00',
        inicio_inscricoes: '2024-05-01 00:00:00',
        fim_inscricoes: '2024-06-04 23:59:59',
        status: 'PUBLICADO',
        status_alterado_em: null,
        emite_certificado: true,
        percentual_minimo_presenca: 75,
        local: 'Campus Cedro - IFCE',
        modalidade: 'Presencial',
        categoria: 'Pesquisa',
        tipo_evento: 'Feira / Exposição',
        carga_horaria: 15,
        limite_vagas: 100,
        horario_formatado: '13:00h - 15:00h',
        data_formatada: '05 de Junho de 2024',
        created_at: '2024-03-15T09:00:00Z',
      },
      {
        id_evento: 4,
        id_organizador: 2,
        organizador_nome: 'Lucas Nogueira',
        co_organizadores_ids: [],
        titulo: 'Palestra Inovação e Tecnologia',
        descricao:
          'Discussão sobre as novas fronteiras da computação em nuvem, metodologias ágeis em equipes multidisciplinares e práticas de Clean Architecture em projetos de alta escala.',
        banner_url: null,
        data_inicio: '2024-06-10 09:00:00',
        data_fim: '2024-06-10 11:30:00',
        inicio_inscricoes: '2024-05-15 00:00:00',
        fim_inscricoes: '2024-06-09 23:59:59',
        status: 'RASCUNHO',
        status_alterado_em: null,
        emite_certificado: true,
        percentual_minimo_presenca: 75,
        local: 'Campus Cedro - IFCE',
        modalidade: 'Presencial',
        categoria: 'Extensão',
        tipo_evento: 'Palestra',
        carga_horaria: 10,
        limite_vagas: 80,
        horario_formatado: '09:00h - 11:30h',
        data_formatada: '10 de Junho de 2024',
        created_at: '2024-04-01T08:00:00Z',
      },
      {
        id_evento: 5,
        id_organizador: 4,
        organizador_nome: 'José Olinda',
        co_organizadores_ids: [3],
        titulo: 'Minicurso de Python',
        descricao:
          'Minicurso prático com foco em análise exploratória de dados, manipulação com Pandas e visualização gráfica com Seaborn e Matplotlib para iniciação científica.',
        banner_url: null,
        data_inicio: '2024-06-12 14:00:00',
        data_fim: '2024-06-12 18:00:00',
        inicio_inscricoes: '2024-05-20 00:00:00',
        fim_inscricoes: '2024-06-11 23:59:59',
        status: 'PUBLICADO',
        status_alterado_em: null,
        emite_certificado: true,
        percentual_minimo_presenca: 75,
        local: 'Online',
        modalidade: 'Online',
        categoria: 'Workshop',
        tipo_evento: 'Minicurso',
        carga_horaria: 12,
        limite_vagas: 45,
        horario_formatado: '14:00h - 18:00h',
        data_formatada: '12 de Junho de 2024',
        created_at: '2024-04-05T12:00:00Z',
      },
      {
        id_evento: 6,
        id_organizador: 3,
        organizador_nome: 'Saulo Bezerra',
        co_organizadores_ids: [],
        titulo: 'Simpósio de Pesquisa',
        descricao:
          'Encontro com avaliadores externos, bancas de qualificação e palestras magnas sobre fomento à pesquisa pelo CNPq e FUNCAP no interior cearense.',
        banner_url: null,
        data_inicio: '2024-06-15 08:30:00',
        data_fim: '2024-06-15 17:30:00',
        inicio_inscricoes: '2024-05-25 00:00:00',
        fim_inscricoes: '2024-06-14 23:59:59',
        status: 'PUBLICADO',
        status_alterado_em: null,
        emite_certificado: true,
        percentual_minimo_presenca: 75,
        local: 'Campus Cedro - IFCE',
        modalidade: 'Presencial',
        categoria: 'Pesquisa',
        tipo_evento: 'Palestra',
        carga_horaria: 16,
        limite_vagas: 90,
        horario_formatado: '08:30h - 17:30h',
        data_formatada: '15 de Junho de 2024',
        created_at: '2024-04-10T15:00:00Z',
      },
      {
        id_evento: 7,
        id_organizador: 2,
        organizador_nome: 'Lucas Nogueira',
        co_organizadores_ids: [],
        titulo: 'E.A.G.L.E. 2026 — Desafio & Liderança',
        descricao:
          'Encontro Acadêmico de Grandes Lideranças Estudantis e Extensão Tecnológica com gincanas de inovação e maratona de soluções integrando os campi do IFCE.',
        banner_url: null,
        data_inicio: '2026-09-30 08:00:00',
        data_fim: '2026-10-02 18:00:00',
        inicio_inscricoes: '2026-08-01 00:00:00',
        fim_inscricoes: '2026-09-29 23:59:59',
        status: 'PUBLICADO',
        status_alterado_em: null,
        emite_certificado: true,
        percentual_minimo_presenca: 75,
        local: 'Auditório Principal - IFCE',
        modalidade: 'Presencial',
        categoria: 'Extensão',
        tipo_evento: 'Gincana / Competição',
        carga_horaria: 20,
        limite_vagas: 60,
        horario_formatado: '08:00h - 18:00h',
        data_formatada: '30 de Setembro a 02 de Outubro de 2026',
        created_at: '2026-08-01T10:00:00Z',
      },
      {
        id_evento: 8,
        id_organizador: 4,
        organizador_nome: 'José Olinda',
        co_organizadores_ids: [],
        titulo: 'Semana da Computação 2023',
        descricao:
          'Edição histórica com oficinas de Arduino, maratona de programação competitiva e painel sobre mulheres na tecnologia.',
        banner_url: null,
        data_inicio: '2023-05-12 08:00:00',
        data_fim: '2023-05-14 18:00:00',
        inicio_inscricoes: '2023-04-01 00:00:00',
        fim_inscricoes: '2023-05-11 23:59:59',
        status: 'ENCERRADO',
        status_alterado_em: new Date().toISOString(),
        emite_certificado: true,
        percentual_minimo_presenca: 75,
        local: 'Campus Cedro - IFCE',
        modalidade: 'Presencial',
        categoria: 'Ensino',
        tipo_evento: 'Oficina / Workshop',
        carga_horaria: 20,
        limite_vagas: 100,
        horario_formatado: '08:00h - 18:00h',
        data_formatada: '12 de Maio de 2023',
        created_at: '2023-04-01T10:00:00Z',
      },
    ]
  : [];

export const inMemoryActivities: InMemoryActivity[] = isDemoModeEnabled()
  ? [
      {
        id_atividade: 1,
        id_evento: 1,
        titulo: 'Palestra Magna: Engenharia de Software Moderna e Cloud',
        descricao: 'Palestra inaugural sobre arquiteturas resilientes e observabilidade.',
        tipo: 'Palestra',
        dia: '16/05/2024',
        horario: '09:00h - 11:30h',
        conta_percentual: true,
        data_hora_inicio: '2024-05-16 09:00:00',
        data_hora_fim: '2024-05-16 11:30:00',
        local: 'Auditório Central',
        limite_vagas: 120,
        carga_horaria: 10,
        created_at: '2024-03-05T10:00:00Z',
      },
      {
        id_atividade: 5,
        id_evento: 1,
        titulo: 'Oficina Prática: APIs Serverless e PostgreSQL',
        descricao: 'Sessão prática de desenvolvimento back-end.',
        tipo: 'Oficina / Workshop',
        dia: '17/05/2024',
        horario: '14:00h - 17:30h',
        conta_percentual: true,
        data_hora_inicio: '2024-05-17 14:00:00',
        data_hora_fim: '2024-05-17 17:30:00',
        local: 'Lab. Informática 02',
        limite_vagas: 120,
        carga_horaria: 10,
        created_at: '2024-03-05T10:05:00Z',
      },
      {
        id_atividade: 2,
        id_evento: 2,
        titulo: 'Workshop Prático: Agentes Inteligentes com LLMs',
        descricao: 'Construção de aplicações com modelos generativos.',
        tipo: 'Workshop',
        dia: '20/05/2024',
        horario: '14:00h - 18:00h',
        conta_percentual: true,
        data_hora_inicio: '2024-05-20 14:00:00',
        data_hora_fim: '2024-05-20 18:00:00',
        local: 'Sala Virtual Google Meet',
        limite_vagas: 50,
        carga_horaria: 8,
        created_at: '2024-03-12T10:00:00Z',
      },
      {
        id_atividade: 3,
        id_evento: 3,
        titulo: 'Mostra Científica: Apresentação de Pôsteres e Protótipos',
        descricao: 'Avaliação presencial de trabalhos de pesquisa.',
        tipo: 'Apresentação de Artigos',
        dia: '05/06/2024',
        horario: '13:00h - 17:00h',
        conta_percentual: true,
        data_hora_inicio: '2024-06-05 13:00:00',
        data_hora_fim: '2024-06-05 17:00:00',
        local: 'Pátio Acadêmico IFCE',
        limite_vagas: 100,
        carga_horaria: 15,
        created_at: '2024-03-16T10:00:00Z',
      },
      {
        id_atividade: 4,
        id_evento: 5,
        titulo: 'Minicurso: Python para Ciência de Dados',
        descricao: 'Hands-on com NumPy, Pandas e visualização de dados.',
        tipo: 'Minicurso',
        dia: '12/06/2024',
        horario: '14:00h - 18:00h',
        conta_percentual: true,
        data_hora_inicio: '2024-06-12 14:00:00',
        data_hora_fim: '2024-06-12 18:00:00',
        local: 'Laboratório Virtual',
        limite_vagas: 45,
        carga_horaria: 12,
        created_at: '2024-04-06T10:00:00Z',
      },
    ]
  : [];

export const inMemoryInscriptions: InMemoryEventInscription[] = isDemoModeEnabled()
  ? [
      {
        id_inscricao: 1,
        id_usuario: 1,
        id_atividade: 1,
        id_evento: 1,
        status: 'CONFIRMADA',
        data_inscricao: '2024-04-10T14:22:00Z',
      },
      {
        id_inscricao: 2,
        id_usuario: 1,
        id_atividade: 3,
        id_evento: 3,
        status: 'CONFIRMADA',
        data_inscricao: '2024-05-02T16:15:00Z',
      },
    ]
  : [];

export const inMemoryAttendances: InMemoryAttendance[] = isDemoModeEnabled()
  ? [
      {
        id_frequencia: 1,
        id_inscricao: 1,
        id_atividade: 1,
        presente: true,
        status_presenca: 'P',
        data_registro: '2024-05-16T10:00:00Z',
      },
    ]
  : [];

export const inMemoryCertificates: InMemoryCertificate[] = isDemoModeEnabled()
  ? [
      {
        id_certificado: 1,
        id_frequencia: 101,
        id_usuario: 1,
        id_evento: 8,
        codigo_validacao: 'IFCE-SC23-9F8A-7C21-BD3E-88A1',
        data_emissao: '2023-05-12T17:00:00Z',
        status_aprovacao: 'APROVADO',
        participante_nome: 'Luiz Thomas Marte Moreira',
        participante_matricula: '123456789101112',
        evento_titulo: 'Semana da Computação 2023',
        atividade_titulo: 'Ciclo de Minicursos e Palestras Técnicas',
        organizador_nome: 'José Olinda',
        carga_horaria: 20,
        data_evento: '12/05/2023',
      },
    ]
  : [];

export const inMemoryFavorites = new Map<number, number[]>([[1, [1, 3]]]);
export const inMemoryFeedbacks: InMemoryEventFeedback[] = [];
export const inMemoryEventLogs: InMemoryEventLog[] = isDemoModeEnabled()
  ? [
      {
        id_log: 1,
        id_evento: 1,
        autor_id: 3,
        autor_nome: 'Saulo Bezerra',
        acao: 'Evento Criado',
        detalhes: 'Publicação inicial com 2 subatividades no cronograma oficial.',
        created_at: '2024-03-01T10:00:00Z',
      },
      {
        id_log: 2,
        id_evento: 1,
        autor_id: 3,
        autor_nome: 'Saulo Bezerra',
        acao: 'Frequência Registrada',
        detalhes: 'Presença (P) registrada para Luiz Thomas Marte Moreira na Palestra Magna.',
        created_at: '2024-05-16T10:00:00Z',
      },
    ]
  : [];

const globalWithPool = globalThis as typeof globalThis & {
  __iventusPgPool?: Pool | null;
  __iventusPgPoolSignature?: string | null;
};

let schemaInitialized = false;
let schemaPromise: Promise<void> | null = null;

export function getDatabaseDiagnostics(): DatabaseDiagnostics {
  const res = resolveDatabaseConnectionConfig();
  return {
    configured: res.configured,
    provider: res.parsed?.provider ?? 'none',
    sourceVar: res.sourceVar,
    host: res.parsed?.host ?? null,
    port: res.parsed?.port ?? null,
    database: res.parsed?.database ?? null,
    sslEnabled: res.parsed ? !res.parsed.sslDisabled : false,
    sslMode: res.parsed?.sslMode ?? null,
    parseError: res.parseError,
    schemaReady: schemaInitialized,
  };
}

function logDatabaseError(context: string, err: any): void {
  const res = resolveDatabaseConnectionConfig();
  const mapped = mapPostgresError(err);
  const rawMessage = redactConnectionSecrets(
    err instanceof Error ? err.message : String(err || 'Erro desconhecido')
  );
  const code = String(err?.code || '');
  const isDirectOnVercel =
    Boolean(process.env.VERCEL) &&
    res.parsed?.provider === 'supabase-direct' &&
    ['ENOTFOUND', 'ETIMEDOUT', 'ENETUNREACH', 'EAI_AGAIN', 'EHOSTUNREACH'].includes(code);

  console.error(`[${context}]:`, {
    provider: res.parsed?.provider ?? 'none',
    sourceVar: res.sourceVar,
    host: res.parsed?.host ?? null,
    port: res.parsed?.port ?? null,
    sslEnabled: res.parsed ? !res.parsed.sslDisabled : false,
    pgCode: code || null,
    errorCode: mapped.errorCode || null,
    message: rawMessage,
    ...(isDirectOnVercel
      ? {
          hint: 'Host direto do Supabase (db.*.supabase.co) pode exigir IPv6 na Vercel. Utilize a URI do Transaction/Session Pooler (*.pooler.supabase.com:6543 ou :5432) em DATABASE_URL/POSTGRES_URL.',
        }
      : {}),
  });
}

export function getPool(): Pool | null {
  const resolution = resolveDatabaseConnectionConfig();

  if (!resolution.configured || !resolution.poolConfig || !resolution.parsed) {
    if (resolution.parseError) {
      const err = new Error(
        `Configuração de banco de dados inválida (${resolution.parseError}). Corrija a URL de conexão PostgreSQL nas variáveis de ambiente.`
      );
      (err as any).statusCode = 503;
      (err as any).errorCode = 'DATABASE_INVALID_URL';
      throw err;
    }
    return null;
  }

  const signature = `${resolution.sourceVar}:${resolution.parsed.host}:${resolution.parsed.port}:${resolution.parsed.database}:${resolution.parsed.user || ''}:${resolution.parsed.sslDisabled ? 'plain' : 'ssl'}:${resolution.sanitizedUrl?.length || 0}`;

  if (globalWithPool.__iventusPgPool && globalWithPool.__iventusPgPoolSignature !== signature) {
    const stalePool = globalWithPool.__iventusPgPool;
    globalWithPool.__iventusPgPool = null;
    globalWithPool.__iventusPgPoolSignature = null;
    schemaInitialized = false;
    schemaPromise = null;
    stalePool.end().catch(() => {
      // ignore stale pool shutdown error
    });
  }

  if (!globalWithPool.__iventusPgPool) {
    globalWithPool.__iventusPgPool = new Pool(resolution.poolConfig);
    globalWithPool.__iventusPgPoolSignature = signature;

    globalWithPool.__iventusPgPool.on('error', (err) => {
      console.warn(
        '[DATABASE POOL NOTICE]: Conexão ociosa redefinida pelo PostgreSQL:',
        redactConnectionSecrets(err.message)
      );
    });
  }

  return globalWithPool.__iventusPgPool;
}

/**
 * Throws 503 if running in production without a real PostgreSQL connection.
 */
export function assertStorageAvailable(): void {
  const resolution = resolveDatabaseConnectionConfig();
  if (resolution.parseError) {
    const err = new Error(
      `URL do PostgreSQL inválida (${resolution.parseError}). Verifique DATABASE_URL / POSTGRES_URL no Vercel.`
    );
    (err as any).statusCode = 503;
    (err as any).errorCode = 'DATABASE_INVALID_URL';
    throw err;
  }
  if (!resolution.configured && isProductionEnvironment() && !isDemoModeEnabled()) {
    const err = new Error(
      'Banco de dados PostgreSQL não configurado no ambiente de produção. Defina DATABASE_URL ou POSTGRES_URL nas variáveis de ambiente do Vercel.'
    );
    (err as any).statusCode = 503;
    (err as any).errorCode = 'DATABASE_NOT_CONFIGURED';
    throw err;
  }
}

function isTransientPgConnectionError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  return (
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === '08000' ||
    code === '08003' ||
    code === '08006' ||
    code === 'ECONNRESET' ||
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT' ||
    code === 'EPIPE' ||
    msg.includes('Connection terminated') ||
    msg.includes('terminating connection') ||
    msg.includes('timeout exceeded') ||
    msg.includes('Client has encountered a connection error') ||
    msg.includes('Connection ended unexpectedly') ||
    msg.includes('socket hang up')
  );
}

/**
 * Helper to run a SQL query with automatic reconnection retry for cloud/serverless PostgreSQL instances
 */
export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const activePool = getPool();

  if (!activePool) {
    const err = new Error('DATABASE_URL_NOT_CONFIGURED');
    (err as any).statusCode = 503;
    (err as any).errorCode = 'DATABASE_NOT_CONFIGURED';
    throw err;
  }

  const start = Date.now();
  let attempts = 0;
  const maxAttempts = 2;

  while (attempts < maxAttempts) {
    attempts++;
    try {
      const res = await activePool.query<T>(text, params);
      const duration = Date.now() - start;
      if (process.env.DEBUG_SQL === 'true') {
        console.log('[SQL EXECUTADO]', {
          text: text.trim().slice(0, 100),
          duration: `${duration}ms`,
          rows: res.rowCount,
        });
      }
      return res;
    } catch (error: any) {
      const duration = Date.now() - start;
      if (isTransientPgConnectionError(error) && attempts < maxAttempts) {
        console.warn(
          `[DATABASE RETRY]: Conexão redefinida pelo PostgreSQL (${error?.code || 'transient'}). Repetindo consulta (${attempts}/${maxAttempts})...`
        );
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }

      console.warn('[SQL QUERY NOTICE]:', {
        text: text.trim().slice(0, 80),
        duration: `${duration}ms`,
        code: error?.code || null,
        error: redactConnectionSecrets(error instanceof Error ? error.message : String(error)),
      });
      throw error;
    }
  }

  throw new Error('Falha na consulta após tentativas de reconexão ao PostgreSQL.');
}

/**
 * Maps PostgreSQL / network driver errors into safe, user-friendly HTTP errors
 * without ever exposing database credentials or connection strings.
 */
export function mapPostgresError(error: any): Error & { statusCode?: number; errorCode?: string } {
  if (error?.statusCode && error?.errorCode) {
    return error;
  }

  const code = String(error?.code || '');
  const msg = redactConnectionSecrets(String(error?.message || ''));
  const lowerMsg = msg.toLowerCase();

  // Supabase Supavisor / Pooler specific errors (PostgreSQL SQLSTATE XX000)
  if (lowerMsg.includes('tenant or user not found')) {
    const mapped = new Error(
      'Projeto Supabase ou usuário do Pooler não encontrado (Tenant or user not found). Confirme se o projeto Supabase está ativo e se DATABASE_URL/POSTGRES_URL usa o usuário correto (postgres.<project-ref>) e a região exata do Pooler.'
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_AUTH_ERROR';
    return mapped;
  }

  if (
    lowerMsg.includes('circuit breaker open') ||
    lowerMsg.includes('max client connections') ||
    lowerMsg.includes('too many clients')
  ) {
    const mapped = new Error(
      'O pool de conexões do Supabase/PostgreSQL atingiu o limite temporário de sessões simultâneas. Aguarde alguns segundos ou utilize a porta 6543 (Transaction Pooler) na string de conexão.'
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_QUOTA_EXCEEDED';
    return mapped;
  }

  const isQuotaOrLimitIssue =
    code === '53000' ||
    code === '53300' ||
    code === '54000' ||
    /exceeded the quota|quota|compute time|too many connections|remaining connection slots/i.test(
      msg
    );

  if (isQuotaOrLimitIssue) {
    const mapped = new Error(
      'O limite de cota ou conexões do banco de dados PostgreSQL (Supabase/Vercel) foi atingido no plano atual. Verifique conexões ativas, uso de armazenamento ou utilize a URI do Transaction Pooler (porta 6543).'
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_QUOTA_EXCEEDED';
    return mapped;
  }

  const isSslIssue =
    code === 'SELF_SIGNED_CERT_IN_CHAIN' ||
    code === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
    code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
    code === 'ERR_TLS_CERT_ALTNAME_INVALID' ||
    /does not support ssl|ssl connection|tls/i.test(lowerMsg);

  if (isSslIssue) {
    const mapped = new Error(
      'Falha na negociação SSL/TLS com o banco de dados PostgreSQL. Verifique as configurações de SSL ou a string de conexão do Supabase.'
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_SSL_ERROR';
    return mapped;
  }

  const isConnIssue =
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'ENETUNREACH' ||
    code === 'EHOSTUNREACH' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === '08001' ||
    code === '08003' ||
    code === '08006' ||
    msg.includes('timeout exceeded') ||
    msg.includes('Connection terminated') ||
    msg.includes('no pg_hba.conf entry');

  if (isConnIssue) {
    const resolution = resolveDatabaseConnectionConfig();
    const directHint =
      Boolean(process.env.VERCEL) && resolution.parsed?.provider === 'supabase-direct'
        ? ' Dica Supabase na Vercel: prefira a string do Transaction/Session Pooler (*.pooler.supabase.com:6543) com suporte a IPv4.'
        : '';
    const mapped = new Error(
      `Não foi possível conectar ao banco de dados PostgreSQL. Verifique DATABASE_URL / POSTGRES_URL, rede e disponibilidade do projeto Supabase.${directHint}`
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_CONNECTION_ERROR';
    return mapped;
  }

  if (code === '28P01' || code === '28000') {
    const mapped = new Error(
      'Falha de autenticação no PostgreSQL. Verifique usuário, senha (e caracteres especiais) configurados em DATABASE_URL / POSTGRES_URL.'
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_AUTH_ERROR';
    return mapped;
  }

  if (code === '3D000') {
    const mapped = new Error(
      'O banco de dados especificado em DATABASE_URL não existe no servidor PostgreSQL.'
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_NOT_FOUND';
    return mapped;
  }

  if (code === '23505') {
    const detail = String(error?.detail || error?.constraint || '').toLowerCase();
    const isMatricula = detail.includes('matricula');
    const isEmail = detail.includes('email');
    const mapped = new Error(
      isMatricula
        ? 'Esta matrícula / SIAPE já está vinculada a outro cadastro no sistema.'
        : isEmail
          ? 'Já existe um usuário cadastrado com este e-mail.'
          : 'Já existe um registro com os mesmos dados exclusivos.'
    );
    (mapped as any).statusCode = 409;
    (mapped as any).errorCode = isMatricula ? 'DUPLICATE_MATRICULA' : 'DUPLICATE_EMAIL';
    return mapped;
  }

  if (code === '22001') {
    const mapped = new Error(
      'Um dos campos informados excede o tamanho máximo permitido (verifique nome, matrícula, telefone ou área de atuação).'
    );
    (mapped as any).statusCode = 400;
    (mapped as any).errorCode = 'VALUE_TOO_LONG';
    return mapped;
  }

  if (code === '23502' || code === '23514' || code === '22P02') {
    const mapped = new Error(
      'Os dados enviados não atendem às restrições esperadas pelo banco de dados. Confira todos os campos.'
    );
    (mapped as any).statusCode = 400;
    (mapped as any).errorCode = 'INVALID_DATA_CONSTRAINT';
    return mapped;
  }

  if (code === '42501') {
    const mapped = new Error(
      'O usuário configurado em DATABASE_URL não possui permissão suficiente para criar ou alterar tabelas/registros.'
    );
    (mapped as any).statusCode = 503;
    (mapped as any).errorCode = 'DATABASE_PERMISSION_ERROR';
    return mapped;
  }

  if (code === '42P01' || code === '42703') {
    const mapped = new Error(
      'A estrutura de tabelas/colunas do PostgreSQL está incompleta ou desatualizada.'
    );
    (mapped as any).statusCode = 500;
    (mapped as any).errorCode = 'DATABASE_SCHEMA_ERROR';
    return mapped;
  }

  if (error instanceof Error) {
    return error;
  }
  return new Error('Erro interno ao consultar o banco de dados.');
}

/**
 * Executes multiple SQL statements atomically inside a single PostgreSQL transaction.
 */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const activePool = getPool();
  if (!activePool) {
    const err = new Error('DATABASE_URL_NOT_CONFIGURED');
    (err as any).statusCode = 503;
    (err as any).errorCode = 'DATABASE_NOT_CONFIGURED';
    throw err;
  }

  let client: PoolClient | null = null;
  let began = false;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      client = await activePool.connect();
      await client.query('BEGIN');
      began = true;
      break;
    } catch (err: any) {
      if (client) {
        client.release();
        client = null;
      }
      if (isTransientPgConnectionError(err) && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      throw err;
    }
  }

  if (!client || !began) {
    throw new Error('Não foi possível iniciar transação no PostgreSQL.');
  }

  try {
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback failure if connection dropped
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Ensures all IFCE Iventus PostgreSQL tables and migrations exist
 */
export async function initPostgresSchema(): Promise<void> {
  const resolution = resolveDatabaseConnectionConfig();
  if (!resolution.configured) {
    if (resolution.parseError) {
      const err = new Error(
        `Configuração de banco de dados inválida (${resolution.parseError}).`
      );
      (err as any).statusCode = 503;
      (err as any).errorCode = 'DATABASE_INVALID_URL';
      logDatabaseError('DATABASE INIT ERROR', err);
      throw err;
    }
    if (!isProductionEnvironment()) {
      console.log(
        '[DATABASE INFO]: Modo preview/desenvolvimento local sem DATABASE_URL. Configure DATABASE_URL no .env ou no Vercel para persistência real em PostgreSQL.'
      );
    }
    return;
  }

  const activePool = getPool();
  if (!activePool) return;

  try {
    const quickSchemaCheck = await activePool.query<{
      has_evento_log: string | null;
      has_certificado: string | null;
      has_feedback: string | null;
      has_co_org: boolean;
      has_status_presenca: boolean;
    }>(`
      SELECT
        to_regclass('public.evento_log')::text AS has_evento_log,
        to_regclass('public.certificado')::text AS has_certificado,
        to_regclass('public.feedback_evento')::text AS has_feedback,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'evento' AND column_name = 'co_organizadores_ids'
        ) AS has_co_org,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'frequencia' AND column_name = 'status_presenca'
        ) AS has_status_presenca
    `);

    const row = quickSchemaCheck.rows[0];
    if (
      row?.has_evento_log &&
      row?.has_certificado &&
      row?.has_feedback &&
      row?.has_co_org &&
      row?.has_status_presenca
    ) {
      schemaInitialized = true;
      return;
    }
  } catch (err: any) {
    logDatabaseError('DATABASE INIT ERROR', err);
    throw mapPostgresError(err);
  }

  const createAndMigrateSQL = `
    CREATE TABLE IF NOT EXISTS usuario (
      id_usuario SERIAL PRIMARY KEY,
      nome VARCHAR(100) NOT NULL,
      email VARCHAR(120) NOT NULL UNIQUE,
      senha_hash VARCHAR(255) NOT NULL,
      matricula VARCHAR(40) UNIQUE,
      perfil VARCHAR(30) NOT NULL DEFAULT 'PARTICIPANTE',
      status_conta VARCHAR(30) NOT NULL DEFAULT 'PENDENTE',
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
    ALTER TABLE usuario ADD COLUMN IF NOT EXISTS aprovado_por INT;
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

    -- Safe migration: only backfill legacy accounts created before email verification tokens existed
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

    -- Safe migration: participants do not require administrative approval
    UPDATE usuario
    SET status_conta = 'ATIVO'
    WHERE perfil = 'PARTICIPANTE' AND status_conta = 'PENDENTE';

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
      modalidade VARCHAR(20) NOT NULL DEFAULT 'Presencial',
      status VARCHAR(20) NOT NULL DEFAULT 'RASCUNHO',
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
    ALTER TABLE evento ALTER COLUMN banner_url TYPE TEXT;
    ALTER TABLE evento ALTER COLUMN local TYPE VARCHAR(150);

    UPDATE evento
    SET status_alterado_em = CURRENT_TIMESTAMP
    WHERE status IN ('ENCERRADO', 'CANCELADO') AND status_alterado_em IS NULL;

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

    CREATE TABLE IF NOT EXISTS inscricao (
      id_inscricao SERIAL PRIMARY KEY,
      id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE ON UPDATE CASCADE,
      id_atividade INT NOT NULL REFERENCES atividade(id_atividade) ON DELETE CASCADE ON UPDATE CASCADE,
      data_inscricao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA',
      CONSTRAINT uk_usuario_atividade UNIQUE (id_usuario, id_atividade)
    );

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

    CREATE TABLE IF NOT EXISTS certificado (
      id_certificado SERIAL PRIMARY KEY,
      id_frequencia INT REFERENCES frequencia(id_frequencia) ON DELETE SET NULL ON UPDATE CASCADE,
      id_usuario INT REFERENCES usuario(id_usuario) ON DELETE SET NULL ON UPDATE CASCADE,
      id_evento INT REFERENCES evento(id_evento) ON DELETE SET NULL ON UPDATE CASCADE,
      codigo_validacao VARCHAR(64) NOT NULL UNIQUE,
      status_aprovacao VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
      participante_nome VARCHAR(120),
      participante_matricula VARCHAR(30),
      evento_titulo VARCHAR(150),
      atividade_titulo VARCHAR(150),
      organizador_nome VARCHAR(120),
      carga_horaria INT NOT NULL DEFAULT 20,
      data_evento VARCHAR(60),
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

    CREATE TABLE IF NOT EXISTS favorito (
      id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
      id_evento INT NOT NULL REFERENCES evento(id_evento) ON DELETE CASCADE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id_usuario, id_evento)
    );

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

    CREATE TABLE IF NOT EXISTS evento_log (
      id_log SERIAL PRIMARY KEY,
      id_evento INT NOT NULL REFERENCES evento(id_evento) ON DELETE CASCADE,
      autor_id INT REFERENCES usuario(id_usuario) ON DELETE SET NULL,
      autor_nome VARCHAR(120) NOT NULL,
      acao VARCHAR(80) NOT NULL,
      detalhes TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_evento_organizador ON evento(id_organizador);
    CREATE INDEX IF NOT EXISTS idx_atividade_evento ON atividade(id_evento);
    CREATE INDEX IF NOT EXISTS idx_inscricao_atividade ON inscricao(id_atividade);
    CREATE INDEX IF NOT EXISTS idx_inscricao_usuario ON inscricao(id_usuario);
    CREATE INDEX IF NOT EXISTS idx_frequencia_inscricao ON frequencia(id_inscricao);
    CREATE INDEX IF NOT EXISTS idx_feedback_usuario ON feedback_evento(id_usuario);
    CREATE INDEX IF NOT EXISTS idx_feedback_evento ON feedback_evento(id_evento);
    CREATE INDEX IF NOT EXISTS idx_evento_log_evento ON evento_log(id_evento);
  `;

  try {
    await activePool.query(createAndMigrateSQL);

    // Optional production admin bootstrap via environment variables (safe: never uses hardcoded demo password)
    const initialAdminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
    const initialAdminPassword = process.env.INITIAL_ADMIN_PASSWORD?.trim();
    const initialAdminName = process.env.INITIAL_ADMIN_NAME?.trim() || 'Administrador IFCE Iventus';
    const initialAdminMatricula = process.env.INITIAL_ADMIN_MATRICULA?.trim() || null;

    if (initialAdminEmail && initialAdminPassword && initialAdminPassword.length >= 8) {
      const adminCountRes = await activePool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM usuario WHERE perfil = 'ADMINISTRADOR'`
      );
      if ((adminCountRes.rows[0]?.total || 0) === 0) {
        const hash = await bcrypt.hash(initialAdminPassword, 12);
        await activePool.query(
          `INSERT INTO usuario (
            nome, email, senha_hash, matricula, perfil, status_conta, email_verificado, email_verificado_em
          ) VALUES ($1, $2, $3, $4, 'ADMINISTRADOR', 'ATIVO', TRUE, CURRENT_TIMESTAMP)
          ON CONFLICT (email) DO NOTHING`,
          [initialAdminName, initialAdminEmail, hash, initialAdminMatricula]
        );
        console.log('[DATABASE INIT]: Administrador inicial configurado via variáveis de ambiente.');
      }
    }

    // Seed demo accounts and sample events ONLY when explicit demo mode is enabled
    if (process.env.ENABLE_DEMO_MODE === 'true') {
      for (const u of createInitialDemoUsers()) {
        await activePool.query(
          `INSERT INTO usuario (
            nome, email, senha_hash, matricula, perfil, status_conta,
            email_verificado, email_verificado_em, telefone, materias, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT DO NOTHING`,
          [
            u.nome,
            u.email,
            u.senha_hash,
            u.matricula,
            u.perfil,
            u.status_conta,
            u.email_verificado,
            u.email_verificado_em || null,
            u.telefone || null,
            u.materias || null,
            u.created_at,
          ]
        );
      }

      const evCountRes = await activePool.query<{ total: number }>(
        'SELECT COUNT(*)::int AS total FROM evento'
      );
      if ((evCountRes.rows[0]?.total || 0) === 0 && inMemoryEvents.length > 0) {
        const orgRes = await activePool.query<{ id_usuario: number; email: string }>(
          'SELECT id_usuario, email FROM usuario'
        );
        const emailToId = new Map(orgRes.rows.map((r) => [r.email.toLowerCase(), r.id_usuario]));
        const fallbackOrgId = orgRes.rows[0]?.id_usuario;

        if (fallbackOrgId) {
          const demoUsersById = new Map(createInitialDemoUsers().map((u) => [u.id_usuario, u.email.toLowerCase()]));
          const eventIdMap = new Map<number, number>();

          for (const ev of inMemoryEvents) {
            const origEmail = demoUsersById.get(ev.id_organizador) || '';
            const realOrgId = emailToId.get(origEmail) || fallbackOrgId;
            const insEv = await activePool.query<{ id_evento: number }>(
              `INSERT INTO evento (
                id_organizador, titulo, descricao, banner_url, data_inicio, data_fim,
                inicio_inscricoes, fim_inscricoes, local, modalidade, status,
                categoria, tipo_evento, carga_horaria, limite_vagas, horario_formatado, data_formatada, created_at
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
              RETURNING id_evento`,
              [
                realOrgId,
                ev.titulo,
                ev.descricao,
                ev.banner_url,
                ev.data_inicio,
                ev.data_fim,
                ev.inicio_inscricoes,
                ev.fim_inscricoes,
                ev.local,
                ev.modalidade,
                ev.status,
                ev.categoria || 'Ensino',
                ev.tipo_evento || 'Palestra',
                ev.carga_horaria || 20,
                ev.limite_vagas || 100,
                ev.horario_formatado,
                ev.data_formatada,
                ev.created_at,
              ]
            );
            eventIdMap.set(ev.id_evento, insEv.rows[0].id_evento);
          }

          for (const act of inMemoryActivities) {
            const realEventId = eventIdMap.get(act.id_evento);
            if (!realEventId) continue;
            await activePool.query(
              `INSERT INTO atividade (
                id_evento, titulo, descricao, tipo, data_hora_inicio, data_hora_fim,
                local, limite_vagas, carga_horaria, created_at
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
              [
                realEventId,
                act.titulo,
                act.descricao || '',
                act.tipo,
                act.data_hora_inicio,
                act.data_hora_fim,
                act.local,
                act.limite_vagas,
                act.carga_horaria,
                act.created_at,
              ]
            );
          }
        }
      }
      console.log('[DATABASE SEED]: Contas de demonstração verificadas/populadas (ENABLE_DEMO_MODE=true).');
    }

    schemaInitialized = true;
    console.log('[DATABASE INIT]: Schema PostgreSQL verificado com sucesso.');
  } catch (err: any) {
    logDatabaseError('DATABASE INIT ERROR', err);
    throw mapPostgresError(err);
  }
}

/**
 * Ensures PostgreSQL schema/migrations run once per serverless/server lifecycle before queries.
 */
export async function ensurePostgresSchema(): Promise<void> {
  assertStorageAvailable();
  const resolution = resolveDatabaseConnectionConfig();
  if (!resolution.configured || schemaInitialized) return;
  if (!schemaPromise) {
    schemaPromise = initPostgresSchema().finally(() => {
      if (!schemaInitialized) {
        schemaPromise = null;
      }
    });
  }
  await schemaPromise;
}

export function isSchemaReady(): boolean {
  return schemaInitialized;
}
