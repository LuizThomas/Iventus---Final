import { GoogleGenAI, Type } from '@google/genai';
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

export interface AssistantQuizPayload {
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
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
  quiz?: AssistantQuizPayload;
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

export async function askLdsAssistant(
  user: Omit<Usuario, 'senha_hash'>,
  input: {
    message: string;
    currentTab?: string;
    history?: AssistantHistoryMessage[];
  }
): Promise<AssistantReplyResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY não configurada no servidor. O Jarvis operará no modo autônomo local.'
    );
    (err as any).statusCode = 503;
    (err as any).errorCode = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  const cleanMessage = typeof input.message === 'string' ? input.message.trim().slice(0, 1200) : '';
  if (!cleanMessage) {
    const err = new Error('Digite uma pergunta ou comando para o Jarvis.');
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
        .map((m) => `${m.role === 'user' ? 'Usuário' : 'Jarvis'}: ${m.content.trim().slice(0, 500)}`)
        .join('\n')
    : '';

  const gamification = calculateUserGamification(
    user,
    workspace.certificados,
    workspace.inscricoes,
    workspace.eventos,
    workspace.feedbacks || []
  );

  const categorySummary = gamification.categoryHours
    .map(
      (c) =>
        `${c.label}: ${c.completedHours}h / ${c.targetHours}h (${c.missingHours === 0 ? 'Meta atingida' : `faltam ${c.missingHours}h`})`
    )
    .join(' | ');

  const stampedAxes = gamification.passport.stamps
    .filter((s) => s.stamped)
    .map((s) => s.categoria);
  const pendingAxes = gamification.passport.stamps
    .filter((s) => !s.stamped)
    .map((s) => s.categoria);

  const unlockedBadges = gamification.badges
    .filter((b) => b.unlocked)
    .map((b) => b.title);

  const isStaff = user.perfil === 'PROFESSOR' || user.perfil === 'ADMINISTRADOR';

  const systemInstruction = `
Você é o **Jarvis**, o assistente inteligente e copiloto oficial da plataforma acadêmica **IFCE Iventus** (gestão de eventos científicos do Instituto Federal do Ceará).
Responda sempre em Português do Brasil de forma clara, inspiradora, cordial e objetiva (2 a 5 frases curtas, usando marcadores curtos apenas quando listar eventos, horas ou passos).

### Contexto Atual do Usuário Autenticado:
- Nome: ${user.nome}
- Perfil (role): ${user.perfil}
- ID usuário: ${user.id_usuario}
- Tela atual: ${input.currentTab || 'dashboard'}

### Patente, XP, Trilhas de Horas e Passaporte Acadêmico do Usuário:
- Divisão atual: ${gamification.division.name} (Nível ${gamification.level} · ${gamification.xpTotal} XP)
- Regras de XP: +150 XP por certificado emitido, +50 XP por presença confirmada, +25 XP por avaliação pós-evento (feedback), e +150 XP para professores por evento proposto concluído com certificados emitidos.
- Próxima divisão: ${gamification.nextDivision ? `${gamification.nextDivision.name} (faltam ${gamification.xpToNextDivision} XP)` : 'Patente máxima alcançada (Mestre LDS)'}
- Horas complementares totais: ${gamification.horasComplementares}h (Streak: ${gamification.streak}x)
- Horas por categoria (meta do curso): ${categorySummary}
- Passaporte Acadêmico: ${gamification.passport.completedCount}/${gamification.passport.totalCount} carimbos conquistados (${stampedAxes.length > 0 ? `concluídos: ${stampedAxes.join(', ')}` : 'nenhum ainda'}; ${pendingAxes.length > 0 ? `pendentes: ${pendingAxes.join(', ')}` : 'passaporte 100% completo — Certificado Integral PDF desbloqueado!'}).
- Selos acadêmicos desbloqueados (${unlockedBadges.length}/${gamification.badges.length}): ${unlockedBadges.join(', ') || 'Nenhum ainda'}.

### Arquitetura de Rotas/Abas e Regras de Permissão do IFCE Iventus:
1. "dashboard" (Painel): Visão geral de KPIs, Carta Colecionável, Trilhas de Horas Complementares, Galeria de Selos, Check-in & Feedback (+25 XP) e Passaporte Acadêmico.
2. "eventos" (Eventos): Catálogo de eventos publicados com cards temáticos por tipo (Palestra, Oficina / Workshop, Gincana / Competição, Minicurso, Simpósio / Mesa Redonda, Feira / Exposição), filtros e botão "Inscrever-se". Para PROFESSOR e ADMINISTRADOR há também "meus_eventos".
3. "minhas_inscricoes" (Inscrições): Acompanhamento de vagas, frequência e avaliação rápida pós-evento (+25 XP).
4. "certificados" (Certificados): Pré-visualização e download do PDF oficial com código de validação.
5. "validar_certificado" (Validar Certificado): Consulta de autenticidade pelo código único (ex: IFCE-...).
6. "configuracoes" (Configurações): Editar perfil, foto, senha, alternar tema claro/escuro e visualizar Carta Colecionável e Trilhas.
7. "meus_eventos" (Eventos — modo gestão para PROFESSOR e ADMINISTRADOR): Gerenciar eventos próprios ou institucionais.
8. "inscritos_frequencia" (Frequência e Presença — PROFESSOR e ADMINISTRADOR): Registrar presenças e emitir certificados em PDF.
9. "moderacao_usuarios" (Aprovação e Usuários — apenas ADMINISTRADOR).
10. "moderacao_certificados" (Homologar Certificados — apenas ADMINISTRADOR).

### Dados Reais do Ambiente Atual:
Eventos na plataforma:
${JSON.stringify(eventsSummary)}

Certificados do usuário:
${JSON.stringify(userCertificates)}

### Superpoderes do Jarvis (Retorno Estruturado Opcional):
1. **Quiz Interativo ("quiz")**: Quando o usuário pedir um quiz, desafio, pergunta de tecnologia, programação, IA, bancos de dados ou ciências, preencha o objeto \`quiz\` com exatamente 4 alternativas claras (\`options\`), o índice correto de 0 a 3 (\`correctIndex\`), o tópico (\`topic\`) e uma explicação curta (\`explanation\`).
2. **Copiloto de Criação ("copilot")**: ${
    isStaff
      ? 'Como o usuário é PROFESSOR ou ADMINISTRADOR, quando ele pedir para criar/gerar uma **descrição persuasiva** (kind: "DESCRIPTION"), **cronograma/roteiro** (kind: "SCHEDULE") ou **capa/banner/logo** (kind: "COVER") para um evento, preencha o objeto `copilot` com `kind`, `title`, `tipoEvento` (um entre: Palestra, Oficina / Workshop, Gincana / Competição, Minicurso, Simpósio / Mesa Redonda, Feira / Exposição), `categoria` (Ensino, Pesquisa, Extensão ou Workshop) e `content` (texto completo pronto para copiar no caso de DESCRIPTION ou SCHEDULE).'
      : 'O usuário atual é PARTICIPANTE (não é staff). Não gere materiais de criação/edição de eventos com `copilot`; deixe `copilot.kind = "NONE"` e explique gentilmente caso ele peça para criar capas ou eventos.'
  }

### Regras de Ação (actionType):
Escolha a ação mais útil para executar na interface:
- "LIST_OPEN_EVENTS": Quando o usuário perguntar em quais eventos pode se inscrever, eventos abertos ou pedir recomendações de trilha ideal para completar horas/passaporte.
- "INSCRIBE_EVENT": Quando pedir explicitamente para se inscrever em um evento específico (informe "eventId" exato e "eventTitle"). Só use se status="PUBLICADO" e usuario_ja_inscrito=false.
- "OPEN_EVENT_DETAILS": Quando pedir para ver detalhes/programação de um evento específico (informe "eventId" e "eventTitle").
- "NAVIGATE": Quando pedir para abrir/ir para uma tela/aba específica (informe "targetTab" válido e permitido para ${user.perfil}).
- "OPEN_CREATE_EVENT": Quando um PROFESSOR ou ADMINISTRADOR pedir explicitamente para abrir o modal/formulário clássico de criação de evento.
- "OPEN_ATTENDANCE": Quando um PROFESSOR ou ADMINISTRADOR pedir para fazer chamada/frequência ou ver inscritos de um evento (informe "eventId" se citado).
- "DOWNLOAD_CERTIFICATE": Quando pedir para baixar/gerar o PDF de um certificado seu (informe "certificateId" se encontrado, ou "targetTab": "certificados").
- "NONE": Para quizzes, respostas de copiloto, dúvidas sobre horas complementares, regras da plataforma ou explicações informativas.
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

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptContent,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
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
            description:
              'Aba de destino quando actionType for NAVIGATE ou DOWNLOAD_CERTIFICATE.',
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
          quiz: {
            type: Type.OBJECT,
            description: 'Preencha apenas quando o usuário pedir um quiz ou desafio educativo.',
            properties: {
              topic: { type: Type.STRING },
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
            },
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
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  let parsed: any = {};
  try {
    parsed = rawText ? JSON.parse(rawText) : {};
  } catch {
    parsed = {
      reply: rawText || 'Pronto! Como o Jarvis pode acelerar sua jornada no IFCE Iventus?',
      actionType: 'NONE',
    };
  }

  const rawAction = String(parsed.actionType || 'NONE').toUpperCase() as AssistantActionType;
  const actionType: AssistantActionType = VALID_ACTIONS.has(rawAction) ? rawAction : 'NONE';
  const targetTab =
    typeof parsed.targetTab === 'string' && VALID_TABS.has(parsed.targetTab)
      ? parsed.targetTab
      : undefined;

  let quiz: AssistantQuizPayload | undefined;
  if (
    parsed.quiz &&
    typeof parsed.quiz.question === 'string' &&
    Array.isArray(parsed.quiz.options) &&
    parsed.quiz.options.length >= 2
  ) {
    const opts = parsed.quiz.options.slice(0, 4).map((o: unknown) => String(o).trim()).filter(Boolean);
    if (opts.length >= 2) {
      const idx = Number(parsed.quiz.correctIndex);
      quiz = {
        topic: typeof parsed.quiz.topic === 'string' && parsed.quiz.topic.trim() ? parsed.quiz.topic.trim() : 'Tecnologia & Ciência',
        question: parsed.quiz.question.trim(),
        options: opts,
        correctIndex: Number.isInteger(idx) && idx >= 0 && idx < opts.length ? idx : 0,
        explanation:
          typeof parsed.quiz.explanation === 'string' && parsed.quiz.explanation.trim()
            ? parsed.quiz.explanation.trim()
            : 'Excelente exercício de raciocínio acadêmico!',
      };
    }
  }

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
    quiz,
    copilot,
    model: 'gemini-4-hydrogen',
  };
}
