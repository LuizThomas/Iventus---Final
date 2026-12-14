import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getWorkspaceDataForUser } from './eventsService.js';
import { Usuario } from '../types/index.js';
import { calculateUserGamification } from '../utils/gamification.js';

export type AssistantActionType =
  | 'NONE'
  | 'NAVIGATE'
  | 'INSCRIBE_EVENT'
  | 'OPEN_EVENT_DETAILS'
  | 'OPEN_CREATE_EVENT'
  | 'OPEN_ATTENDANCE'
  | 'LIST_OPEN_EVENTS'
  | 'DOWNLOAD_CERTIFICATE';

export interface AssistantAction {
  type: AssistantActionType;
  targetTab?: string;
  eventId?: number;
  eventTitle?: string;
  certificateId?: number;
}

export interface AssistantCopilotPayload {
  kind: 'DESCRIPTION' | 'SCHEDULE' | 'COVER' | 'NONE';
  title?: string;
  tipoEvento?: string;
  categoria?: string;
  content?: string;
}

export interface AssistantHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantReplyResult {
  reply: string;
  action: AssistantAction;
  copilot?: AssistantCopilotPayload;
  model: string;
}

const VALID_TABS = new Set([
  'dashboard',
  'eventos',
  'minhas_inscricoes',
  'certificados',
  'meus_eventos',
  'inscritos_frequencia',
  'feedbacks_eventos',
  'relatorios',
  'moderacao_usuarios',
  'moderacao_certificados',
  'configuracoes',
  'validar_certificado',
]);

const VALID_ACTIONS = new Set<AssistantActionType>([
  'NONE',
  'NAVIGATE',
  'INSCRIBE_EVENT',
  'OPEN_EVENT_DETAILS',
  'OPEN_CREATE_EVENT',
  'OPEN_ATTENDANCE',
  'LIST_OPEN_EVENTS',
  'DOWNLOAD_CERTIFICATE',
]);

interface ClassifiedGeminiError {
  statusCode: number;
  errorCode:
    | 'GEMINI_NOT_CONFIGURED'
    | 'GEMINI_QUOTA_EXCEEDED'
    | 'GEMINI_AUTH_ERROR'
    | 'GEMINI_UNAVAILABLE';
  message: string;
  retryable: boolean;
}

function classifyGeminiApiError(err: any): ClassifiedGeminiError {
  const rawStatus = Number(
    err?.status ?? err?.statusCode ?? err?.response?.status ?? err?.error?.code ?? 0
  );
  const rawText = [
    err?.message,
    err?.status,
    err?.code,
    err?.error?.status,
    err?.error?.message,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    rawStatus === 429 ||
    /resource_exhausted|exceeded the quota|quota|rate.?limit|too many requests|\b429\b/i.test(
      rawText
    )
  ) {
    return {
      statusCode: 429,
      errorCode: 'GEMINI_QUOTA_EXCEEDED',
      message:
        'O limite temporário de requisições da IA foi atingido no momento. Tente novamente em instantes ou continue usando os comandos locais do Edu. Se o aviso persistir, verifique a cota ou o plano da API no painel do servidor.',
      retryable: false,
    };
  }

  if (
    rawStatus === 401 ||
    rawStatus === 403 ||
    /permission_denied|api_key_invalid|api key not valid|unauthenticated|unauthorized|acesso n[aã]o autorizado|forbidden|\b401\b|\b403\b/i.test(
      rawText
    )
  ) {
    return {
      statusCode: 403,
      errorCode: 'GEMINI_AUTH_ERROR',
      message:
        'A chave ou permissão de acesso à IA precisa de verificação no servidor. Enquanto isso, os recursos locais e estruturados do Edu seguem ativos.',
      retryable: false,
    };
  }

  return {
    statusCode: 503,
    errorCode: 'GEMINI_UNAVAILABLE',
    message:
      'O serviço de IA está temporariamente indisponível no momento. Tente novamente em instantes ou continue utilizando os recursos locais do Edu.',
    retryable: rawStatus !== 400 && rawStatus !== 404,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function resolveGeminiApiKey(): string {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GEMINI_KEY,
    process.env.VITE_GEMINI_API_KEY,
  ];

  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
    if (cleaned && cleaned !== 'MY_GEMINI_API_KEY') {
      return cleaned;
    }
  }

  return '';
}

export function isAssistantConfigured(): boolean {
  return Boolean(resolveGeminiApiKey());
}

export async function askLdsAssistant(
  user: Omit<Usuario, 'senha_hash'>,
  input: {
    message: string;
    currentTab?: string;
    history?: AssistantHistoryMessage[];
  }
): Promise<AssistantReplyResult> {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    const err = new Error(
      'A integração de IA não está configurada no servidor no momento. Os comandos locais do Edu continuam disponíveis normalmente.'
    );
    (err as any).statusCode = 503;
    (err as any).errorCode = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  const cleanMessage = typeof input.message === 'string' ? input.message.trim().slice(0, 1200) : '';
  if (!cleanMessage) {
    const err = new Error('Digite uma pergunta ou comando para o Edu.');
    (err as any).statusCode = 400;
    (err as any).errorCode = 'EMPTY_MESSAGE';
    throw err;
  }

  const workspace = await getWorkspaceDataForUser(user);

  const subscribedEventIds = new Set(
    workspace.inscricoes
      .filter((i) => i.id_usuario === user.id_usuario && i.status === 'CONFIRMADA')
      .map((i) => i.evento_id)
      .filter((id): id is number => typeof id === 'number')
  );

  const eventsSummary = workspace.eventos.slice(0, 30).map((e) => ({
    id_evento: e.id_evento,
    titulo: e.titulo,
    tipo_evento: e.tipo_evento || 'Palestra',
    categoria: e.categoria || 'Ensino',
    carga_horaria: e.carga_horaria || 20,
    limite_vagas: e.limite_vagas || 100,
    status: e.status,
    modalidade: e.modalidade,
    local: e.local,
    data: e.data_formatada || e.data_inicio,
    organizador_id: e.id_organizador,
    organizador_nome: e.organizador_nome || 'IFCE',
    inscritos_count: e.inscritos_count || 0,
    usuario_ja_inscrito: subscribedEventIds.has(e.id_evento),
  }));

  const userCertificates = workspace.certificados
    .filter(
      (c) =>
        (c.id_usuario && c.id_usuario === user.id_usuario) ||
        c.participante_nome?.trim().toLowerCase() === user.nome.trim().toLowerCase()
    )
    .slice(0, 15)
    .map((c) => ({
      id_certificado: c.id_certificado,
      evento_titulo: c.evento_titulo,
      codigo_validacao: c.codigo_validacao,
      carga_horaria: c.carga_horaria || 20,
    }));

  const safeHistory = Array.isArray(input.history)
    ? input.history
        .slice(-8)
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .map((m) => `${m.role === 'user' ? 'Usuário' : 'Edu'}: ${m.content.trim().slice(0, 500)}`)
        .join('\n')
    : '';

  const gamification = calculateUserGamification(
    user,
    workspace.certificados,
    workspace.inscricoes,
    workspace.eventos,
    workspace.feedbacks || []
  );

  const unlockedRanksTotal = gamification.badgeFamilies.reduce(
    (acc, f) => acc + f.unlockedRank,
    0
  );
  const totalPossibleRanks = gamification.badgeFamilies.length * 8;
  const unlockedFamilies = gamification.badgeFamilies
    .filter((f) => f.unlockedRank > 0)
    .map((f) => `${f.title} (Rank ${f.unlockedRank})`);

  const isStaff = user.perfil === 'PROFESSOR' || user.perfil === 'ADMINISTRADOR';

  const systemInstruction = `
Você é o **Edu** ("Edu — Conectando você à Educação"), o assistente inteligente e copiloto oficial da plataforma acadêmica **IFCE Iventus** (gestão de eventos científicos do Instituto Federal do Ceará).
Responda sempre em Português do Brasil de forma clara, inspiradora, cordial e objetiva (2 a 5 frases curtas, usando marcadores curtos apenas quando listar eventos, eixos ou passos).

### Contexto Atual do Usuário Autenticado:
- Nome: ${user.nome}
- Perfil (role): ${user.perfil}
- ID usuário: ${user.id_usuario}
- Tela atual: ${input.currentTab || 'dashboard'}

### Patente, XP e Galeria de Selos do Usuário:
- Divisão atual: ${gamification.division.name} (Nível ${gamification.level} · ${gamification.xpTotal} XP)
- Regras de XP: +150 XP por certificado emitido, +50 XP por presença confirmada, +25 XP por avaliação pós-evento (feedback), e +150 XP para professores por evento proposto concluído com certificados emitidos.
- Próxima divisão: ${gamification.nextDivision ? `${gamification.nextDivision.name} (faltam ${gamification.xpToNextDivision} XP)` : 'Patente máxima alcançada (Mestre LDS)'}
- Carga horária acumulada: ${gamification.horasComplementares}h (Streak: ${gamification.streak}x)
- Galeria de Selos: ${unlockedRanksTotal}/${totalPossibleRanks} ranks conquistados (${unlockedFamilies.join(', ') || 'Nenhum ainda'}).

### Arquitetura de Rotas/Abas e Regras de Permissão do IFCE Iventus:
1. "dashboard" (Painel): Visão geral de KPIs, Carta do Participante, Galeria de Selos e Check-in & Feedback (+25 XP).
2. "eventos" (Eventos): Catálogo de eventos publicados com cards temáticos por tipo (Palestra, Oficina / Workshop, Gincana / Competição, Minicurso, Simpósio / Mesa Redonda, Feira / Exposição), filtros e botão "Inscrever-se". Para PROFESSOR e ADMINISTRADOR há também "meus_eventos".
3. "minhas_inscricoes" (Inscrições): Acompanhamento de vagas, frequência e avaliação rápida pós-evento (+25 XP).
4. "certificados" (Certificados): Pré-visualização e download do PDF oficial com código de validação.
5. "validar_certificado" (Validar Certificado): Consulta de autenticidade pelo código único (ex: IFCE-...).
6. "configuracoes" (Configurações): Editar perfil, foto, senha e alternar tema claro/escuro.
7. "meus_eventos" (Eventos — modo gestão para PROFESSOR e ADMINISTRADOR): Gerenciar eventos próprios, co-organizados ou institucionais.
8. "inscritos_frequencia" (Frequência e Presença — PROFESSOR e ADMINISTRADOR): Registrar presenças por sessão/subatividade (P, F, J), ver logs e emitir certificados em PDF conforme percentual mínimo.
9. "feedbacks_eventos" (Feedbacks e Avaliações — PROFESSOR e ADMINISTRADOR): Visualizar notas e comentários dos participantes nos eventos.
10. "relatorios" (Dashboard e Relatórios — PROFESSOR e ADMINISTRADOR): Métricas comparativas dos eventos, presença acumulada e geração de relatório institucional em PDF.
11. "moderacao_usuarios" (Aprovação e Usuários — apenas ADMINISTRADOR).
12. "moderacao_certificados" (Homologar Certificados — apenas ADMINISTRADOR).

### Dados Reais do Ambiente Atual:
Eventos na plataforma:
${JSON.stringify(eventsSummary)}

Certificados do usuário:
${JSON.stringify(userCertificates)}

### Superpoderes do Edu (Retorno Estruturado Opcional):
1. **Copiloto de Criação ("copilot")**: ${
    isStaff
      ? 'Como o usuário é PROFESSOR ou ADMINISTRADOR, quando ele pedir para criar/gerar uma **descrição persuasiva** (kind: "DESCRIPTION"), **cronograma/roteiro** (kind: "SCHEDULE") ou **capa/banner/logo** (kind: "COVER") para um evento, preencha o objeto `copilot` com `kind`, `title`, `tipoEvento` (um entre: Palestra, Oficina / Workshop, Gincana / Competição, Minicurso, Simpósio / Mesa Redonda, Feira / Exposição), `categoria` (Ensino, Pesquisa, Extensão ou Workshop) e `content` (texto completo pronto para copiar no caso de DESCRIPTION ou SCHEDULE).'
      : 'O usuário atual é PARTICIPANTE (não é staff). Não gere materiais de criação/edição de eventos com `copilot`; deixe `copilot.kind = "NONE"` e explique gentilmente caso ele peça para criar capas ou eventos.'
  }

### Regras de Ação (actionType):
Escolha a ação mais útil para executar na interface:
- "LIST_OPEN_EVENTS": Quando o usuário perguntar em quais eventos pode se inscrever, eventos abertos ou pedir recomendações para evoluir horas e selos.
- "INSCRIBE_EVENT": Quando pedir explicitamente para se inscrever em um evento específico (informe "eventId" exato e "eventTitle"). Só use se status="PUBLICADO" e usuario_ja_inscrito=false.
- "OPEN_EVENT_DETAILS": Quando pedir para ver detalhes/programação de um evento específico (informe "eventId" e "eventTitle").
- "NAVIGATE": Quando pedir para abrir/ir para uma tela/aba específica (informe "targetTab" válido e permitido para ${user.perfil}).
- "OPEN_CREATE_EVENT": Quando um PROFESSOR ou ADMINISTRADOR pedir explicitamente para abrir o modal/formulário clássico de criação de evento.
- "OPEN_ATTENDANCE": Quando um PROFESSOR ou ADMINISTRADOR pedir para fazer chamada/frequência ou ver inscritos de um evento (informe "eventId" se citado).
- "DOWNLOAD_CERTIFICATE": Quando pedir para baixar/gerar o PDF de um certificado seu (informe "certificateId" se encontrado, ou "targetTab": "certificados").
- "NONE": Para respostas de copiloto, dúvidas sobre horas, regras da plataforma ou explicações informativas.
`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const promptContent = safeHistory
    ? `Histórico recente:\n${safeHistory}\n\nNova mensagem do usuário: ${cleanMessage}`
    : cleanMessage;

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
  let activeModel = 'gemini-3.5-flash-lite';
  const modelCandidates: Array<{ model: string; useThinkingLow: boolean }> = [
    { model: 'gemini-3.5-flash-lite', useThinkingLow: false },
    { model: 'gemini-4-hydrogen', useThinkingLow: true },
  ];

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      reply: {
        type: Type.STRING,
        description: 'Resposta clara em Português do Brasil para o usuário.',
      },
      actionType: {
        type: Type.STRING,
        description:
          'Uma entre: NONE, NAVIGATE, INSCRIBE_EVENT, OPEN_EVENT_DETAILS, OPEN_CREATE_EVENT, OPEN_ATTENDANCE, LIST_OPEN_EVENTS, DOWNLOAD_CERTIFICATE',
      },
      targetTab: {
        type: Type.STRING,
        description: 'Aba de destino quando actionType for NAVIGATE ou DOWNLOAD_CERTIFICATE.',
      },
      eventId: {
        type: Type.INTEGER,
        description: 'ID numérico do evento quando aplicável.',
      },
      eventTitle: {
        type: Type.STRING,
        description: 'Título do evento relacionado quando aplicável.',
      },
      certificateId: {
        type: Type.INTEGER,
        description: 'ID do certificado quando actionType for DOWNLOAD_CERTIFICATE.',
      },
      copilot: {
        type: Type.OBJECT,
        description:
          'Preencha apenas para professores/admins pedindo descrição persuasiva, cronograma ou capa.',
        properties: {
          kind: {
            type: Type.STRING,
            description: 'Uma entre: NONE, DESCRIPTION, SCHEDULE, COVER',
          },
          title: { type: Type.STRING },
          tipoEvento: { type: Type.STRING },
          categoria: { type: Type.STRING },
          content: { type: Type.STRING },
        },
      },
    },
    required: ['reply', 'actionType'],
  };

  let lastClassified: ClassifiedGeminiError | null = null;

  for (let idx = 0; idx < modelCandidates.length; idx += 1) {
    const candidate = modelCandidates[idx];
    const hasNextModel = idx < modelCandidates.length - 1;

    try {
      response = await ai.models.generateContent({
        model: candidate.model,
        contents: promptContent,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          ...(candidate.useThinkingLow
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      activeModel = candidate.model;
      lastClassified = null;
      break;
    } catch (upstreamErr: any) {
      const classified = classifyGeminiApiError(upstreamErr);
      lastClassified = classified;

      // Auth/key errors will fail across all models immediately; transient 503/429 can fail over to the next cloud model
      if (classified.errorCode === 'GEMINI_AUTH_ERROR' || !hasNextModel) {
        console.warn(
          `[Edu AI] Model ${candidate.model} failed with ${classified.errorCode} (HTTP ${classified.statusCode})`
        );
        break;
      }
      await sleep(250);
    }
  }

  if (!response && lastClassified) {
    const friendlyErr = new Error(lastClassified.message);
    (friendlyErr as any).statusCode = lastClassified.statusCode;
    (friendlyErr as any).errorCode = lastClassified.errorCode;
    throw friendlyErr;
  }

  const rawText = (response?.text ?? '').trim();
  let parsed: any = {};
  try {
    parsed = rawText ? JSON.parse(rawText) : {};
  } catch {
    parsed = {
      reply: rawText || 'Pronto! Como o Edu pode acelerar sua jornada educacional no IFCE Iventus?',
      actionType: 'NONE',
    };
  }

  const rawAction = String(parsed.actionType || 'NONE').toUpperCase() as AssistantActionType;
  const actionType: AssistantActionType = VALID_ACTIONS.has(rawAction) ? rawAction : 'NONE';
  const targetTab =
    typeof parsed.targetTab === 'string' && VALID_TABS.has(parsed.targetTab)
      ? parsed.targetTab
      : undefined;

  let copilot: AssistantCopilotPayload | undefined;
  if (isStaff && parsed.copilot && typeof parsed.copilot.kind === 'string') {
    const kind = parsed.copilot.kind.toUpperCase();
    if (kind === 'DESCRIPTION' || kind === 'SCHEDULE' || kind === 'COVER') {
      copilot = {
        kind,
        title: typeof parsed.copilot.title === 'string' ? parsed.copilot.title.trim() : undefined,
        tipoEvento:
          typeof parsed.copilot.tipoEvento === 'string' ? parsed.copilot.tipoEvento.trim() : undefined,
        categoria:
          typeof parsed.copilot.categoria === 'string' ? parsed.copilot.categoria.trim() : undefined,
        content:
          typeof parsed.copilot.content === 'string' ? parsed.copilot.content.trim() : undefined,
      };
    }
  }

  return {
    reply:
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Estou pronto para ajudar no IFCE Iventus.',
    action: {
      type: actionType,
      targetTab,
      eventId: Number.isFinite(Number(parsed.eventId)) ? Number(parsed.eventId) : undefined,
      eventTitle: typeof parsed.eventTitle === 'string' ? parsed.eventTitle : undefined,
      certificateId: Number.isFinite(Number(parsed.certificateId))
        ? Number(parsed.certificateId)
        : undefined,
    },
    copilot,
    model: activeModel,
  };
}
