import {
  CategoriaEvento,
  Certificado,
  Evento,
  EventoFeedback,
  Inscricao,
  TipoEvento,
  Usuario,
} from '../types';
import { ActiveTab } from '../components/layout/Sidebar';
import {
  calculateUserGamification,
  inferEventCategory,
  normalizeCategoryValue,
} from '../utils/gamification';
import { getEventBannerSrc } from '../utils/eventImages';
import {
  inferEventType,
  normalizeEventTypeValue,
  suggestCategoryForEventType,
} from '../utils/eventThemes';
import {
  buildEventScheduleText,
  buildPersuasiveDescription,
  generateEventCoverDataUrl,
} from '../utils/eventCoverGenerator';

export type LdsActionType =
  | 'NONE'
  | 'NAVIGATE'
  | 'INSCRIBE_EVENT'
  | 'OPEN_EVENT_DETAILS'
  | 'OPEN_CREATE_EVENT'
  | 'OPEN_ATTENDANCE'
  | 'LIST_OPEN_EVENTS'
  | 'DOWNLOAD_CERTIFICATE';

export interface LdsAction {
  type: LdsActionType;
  targetTab?: ActiveTab;
  eventId?: number;
  eventTitle?: string;
  certificateId?: number;
}

export type JarvisWizardStep =
  | 'titulo'
  | 'categoria'
  | 'agenda'
  | 'local'
  | 'descricao'
  | 'confirm';

export type IAventusWizardStep = JarvisWizardStep;

export interface EventDraftData {
  titulo: string;
  tipo_evento: TipoEvento;
  categoria: CategoriaEvento;
  data_formatada: string;
  horario_formatado: string;
  carga_horaria: number;
  limite_vagas: number;
  local: string;
  modalidade: 'Presencial' | 'Online';
  descricao: string;
  banner_url: string;
  coverVariant?: number;
  submittedStatus?: 'PUBLICADO' | 'RASCUNHO' | 'CANCELLED';
}

export interface JarvisEventWizardState {
  active: boolean;
  step: JarvisWizardStep;
  draft: Partial<EventDraftData>;
}

export type IAventusEventWizardState = JarvisEventWizardState;

export interface AssistantQuizData {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AssistantCopilotCopy {
  kind: 'DESCRIPTION' | 'SCHEDULE';
  title: string;
  tipoEvento: TipoEvento;
  categoria: CategoriaEvento;
  text: string;
}

export interface AssistantCopilotCover {
  title: string;
  tipoEvento: TipoEvento;
  categoria: CategoriaEvento;
  variant: number;
  bannerUrl: string;
}

export interface LdsMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedEvents?: Evento[];
  quickOptions?: string[];
  eventDraftPreview?: EventDraftData;
  quiz?: AssistantQuizData;
  copilotCopy?: AssistantCopilotCopy;
  copilotCover?: AssistantCopilotCover;
  actionAppliedLabel?: string;
  isError?: boolean;
}

export interface LdsLocalContext {
  currentUser: Usuario;
  currentTab: ActiveTab;
  eventos: Evento[];
  inscricoes: Inscricao[];
  certificados: Certificado[];
  allUsers?: Usuario[];
  feedbacks?: EventoFeedback[];
  askedQuizIds?: string[];
}

export const QUIZ_BANK: AssistantQuizData[] = [
  {
    id: 'quiz-ia-1',
    topic: 'Inteligência Artificial',
    question:
      'Em modelos de linguagem modernos (LLMs), qual mecanismo permite ponderar a relevância entre diferentes palavras de uma mesma sequência simultaneamente?',
    options: [
      'Atenção Própria (Self-Attention)',
      'Ordenação Bubble Sort',
      'Compressão Huffman',
      'Polling Síncrono',
    ],
    correctIndex: 0,
    explanation:
      'A arquitetura Transformer utiliza camadas de Self-Attention para relacionar cada token ao contexto completo em paralelo.',
  },
  {
    id: 'quiz-ia-2',
    topic: 'Machine Learning',
    question:
      'Quando um modelo acerta quase 100% nos dados de treino, mas tem desempenho ruim em dados novos, como esse fenômeno é chamado?',
    options: ['Underfitting', 'Overfitting (Sobreajuste)', 'Normalização', 'Tokenização'],
    correctIndex: 1,
    explanation:
      'O Overfitting ocorre quando o modelo memoriza ruídos do treino em vez de aprender padrões generalizáveis.',
  },
  {
    id: 'quiz-prog-1',
    topic: 'Algoritmos & Estruturas',
    question:
      'Qual é a complexidade de tempo média de uma busca em uma Tabela Hash bem distribuída (Hash Map)?',
    options: ['O(n²)', 'O(n log n)', 'O(log n)', 'O(1)'],
    correctIndex: 3,
    explanation:
      'Com uma boa função de espalhamento e baixa taxa de colisões, o acesso direto por chave ocorre em tempo constante O(1).',
  },
  {
    id: 'quiz-prog-2',
    topic: 'TypeScript & Web',
    question:
      'No TypeScript, qual recurso permite criar componentes ou funções reutilizáveis preservando a tipagem exata dos dados recebidos?',
    options: ['Generics (<T>)', 'eval()', 'document.write()', 'var global'],
    correctIndex: 0,
    explanation:
      'Generics (<T>) garantem segurança de tipos em tempo de compilação sem duplicar código para cada tipo.',
  },
  {
    id: 'quiz-eng-1',
    topic: 'Engenharia de Software',
    question:
      'Nos princípios SOLID, o que determina o "S" (Single Responsibility Principle)?',
    options: [
      'Todo sistema deve rodar em servidor único',
      'Uma classe ou módulo deve ter apenas um motivo para mudar',
      'Toda variável precisa ser estática',
      'O banco de dados não pode ter chaves estrangeiras',
    ],
    correctIndex: 1,
    explanation:
      'A Responsabilidade Única aumenta a coesão, facilita testes automatizados e reduz efeitos colaterais em manutenções.',
  },
  {
    id: 'quiz-db-1',
    topic: 'Banco de Dados',
    question:
      'Em bancos relacionais como PostgreSQL, qual propriedade ACID garante que uma transação seja executada por completo ou totalmente revertida em caso de falha?',
    options: ['Atomicidade', 'Indexação', 'Sharding', 'Replicação eventual'],
    correctIndex: 0,
    explanation:
      'Atomicidade significa "tudo ou nada": se qualquer comando da transação falhar, o estado anterior é restaurado via rollback.',
  },
  {
    id: 'quiz-cloud-1',
    topic: 'Cloud & Arquitetura',
    question:
      'Qual é uma característica essencial de APIs Serverless (como funções na Vercel)?',
    options: [
      'Exigem manutenção manual do sistema operacional',
      'Escalam sob demanda e executam por requisição sem servidor fixo sempre ligado',
      'Só funcionam sem HTTPS',
      'Substituem a necessidade de autenticação',
    ],
    correctIndex: 1,
    explanation:
      'Em ambientes Serverless, a execução escala automaticamente por demanda, exigindo statelessness entre requisições.',
  },
  {
    id: 'quiz-sec-1',
    topic: 'Segurança Digital',
    question:
      'Qual técnica protege senhas armazenadas no banco de dados mesmo em caso de vazamento da tabela?',
    options: [
      'Armazenar em texto puro com Base64',
      'Hash criptográfico lento com Salt único (ex: scrypt, argon2 ou bcrypt)',
      'Ocultar a coluna no CSS do frontend',
      'Comprimir com ZIP sem senha',
    ],
    correctIndex: 1,
    explanation:
      'Funções de derivação como scrypt/argon2 com salt aleatório resistem a rainbow tables e ataques de força bruta.',
  },
  {
    id: 'quiz-ux-1',
    topic: 'Acessibilidade (WCAG)',
    question:
      'De acordo com as diretrizes WCAG 2.1 nível AA, qual razão mínima de contraste é recomendada para textos normais?',
    options: ['1.5 : 1', '2.0 : 1', '4.5 : 1', '12 : 1'],
    correctIndex: 2,
    explanation:
      'Textos padrão exigem contraste mínimo de 4.5:1 (e textos grandes 3:1) para legibilidade em pessoas com baixa visão.',
  },
  {
    id: 'quiz-cie-1',
    topic: 'Ciência & Sustentabilidade',
    question:
      'Qual tecnologia permite treinar sistemas de monitoramento agrícola para detectar estresse hídrico em plantações com baixo consumo de água?',
    options: [
      'Sensores IoT + Visão Computacional multiespectral',
      'Impressão matricial',
      'Protocolo Telnet sem criptografia',
      'Armazenamento em disquete',
    ],
    correctIndex: 0,
    explanation:
      'Sensores IoT aliados a imagens multiespectrais otimizam irrigação de precisão e economia de recursos naturais.',
  },
  {
    id: 'quiz-git-1',
    topic: 'Controle de Versão',
    question:
      'No Git, qual comando cria uma nova branch e já alterna imediatamente para ela em versões modernas?',
    options: ['git switch -c nova-branch', 'git rm -rf .', 'git init --bare', 'git status -s'],
    correctIndex: 0,
    explanation:
      'O comando `git switch -c <nome>` (equivalente ao clássico `git checkout -b <nome>`) cria e ativa a branch.',
  },
  {
    id: 'quiz-ifce-1',
    topic: 'Cultura Acadêmica IFCE',
    question:
      'No IFCE Iventus, quais ações somam XP diretamente para subir de Divisão e desbloquear selos?',
    options: [
      'Apenas alterar a cor do tema',
      'Presenças confirmadas (+50 XP), avaliações pós-evento (+25 XP) e certificados emitidos (+150 XP)',
      'Sair e entrar novamente no navegador',
      'Enviar o mesmo formulário vazio',
    ],
    correctIndex: 1,
    explanation:
      'A jornada acadêmica recompensa participação real: presença validada, feedback construtivo e certificação oficial.',
  },
];

export function getRandomQuizChallenge(
  topicHint?: string,
  excludeIds: string[] = []
): AssistantQuizData {
  const cleanHint = normalizeText(topicHint || '');
  const excluded = new Set(excludeIds);

  let pool = QUIZ_BANK.filter((q) => !excluded.has(q.id));
  if (pool.length === 0) {
    pool = [...QUIZ_BANK];
  }

  if (cleanHint) {
    const topicMatches = pool.filter((q) => {
      const topicNorm = normalizeText(q.topic + ' ' + q.question);
      if (cleanHint.includes('ia') || cleanHint.includes('inteligencia')) {
        return topicNorm.includes('inteligencia') || topicNorm.includes('machine');
      }
      if (cleanHint.includes('program') || cleanHint.includes('codigo') || cleanHint.includes('web')) {
        return (
          topicNorm.includes('algoritmo') ||
          topicNorm.includes('typescript') ||
          topicNorm.includes('engenharia') ||
          topicNorm.includes('git')
        );
      }
      if (cleanHint.includes('banco') || cleanHint.includes('dados') || cleanHint.includes('sql')) {
        return topicNorm.includes('banco');
      }
      if (cleanHint.includes('seguranca') || cleanHint.includes('cloud')) {
        return topicNorm.includes('seguranca') || topicNorm.includes('cloud');
      }
      if (cleanHint.includes('ciencia') || cleanHint.includes('sustent')) {
        return topicNorm.includes('ciencia') || topicNorm.includes('acessibilidade');
      }
      return false;
    });
    if (topicMatches.length > 0) {
      pool = topicMatches;
    }
  }

  const picked = pool[Math.floor(Math.random() * pool.length)];
  return picked;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function extractCopilotEventDetails(
  rawPrompt: string,
  eventos: Evento[]
): { title: string; tipoEvento: TipoEvento; categoria: CategoriaEvento } {
  const matchedExisting = findMatchingEvento(rawPrompt, eventos);

  let extractedTitle = matchedExisting?.titulo || '';
  if (!extractedTitle) {
    const quoted = rawPrompt.match(/["“']([^"”']{3,90})["”']/);
    if (quoted && quoted[1]) {
      extractedTitle = quoted[1].trim();
    } else {
      const afterPrep = rawPrompt.match(
        /(?:sobre|para|chamado|intitulado|tema|de)\s+([A-Za-zÀ-ÿ0-9\s\-:&/+]{4,80})$/i
      );
      if (afterPrep && afterPrep[1]) {
        const cleaned = afterPrep[1]
          .replace(/^(?:o|a|um|uma)\s+(?:evento|palestra|oficina|minicurso|workshop)\s*/i, '')
          .trim();
        if (cleaned.length >= 4 && !normalizeText(cleaned).startsWith('evento')) {
          extractedTitle = cleaned;
        }
      }
    }
  }

  const tipoEvento =
    normalizeEventTypeValue(rawPrompt) ||
    (matchedExisting ? inferEventType(matchedExisting) : inferEventType({ titulo: extractedTitle || rawPrompt }));

  const fallbackTitleByType: Record<TipoEvento, string> = {
    Palestra: 'Palestra Tendências em IA e Inovação Acadêmica',
    'Oficina / Workshop': 'Oficina Prática de Prototipagem e Desenvolvimento Web',
    'Gincana / Competição': 'Maratona & Gincana Tecnológica IFCE',
    Minicurso: 'Minicurso Intensivo de Ciência de Dados e Python',
    'Simpósio / Mesa Redonda': 'Simpósio de Pesquisa, Inovação e Sociedade',
    'Feira / Exposição': 'Feira de Projetos Científicos e Tecnologia IFCE',
  };

  const title = extractedTitle || fallbackTitleByType[tipoEvento];
  const categoria =
    normalizeCategoryValue(rawPrompt) ||
    matchedExisting?.categoria ||
    suggestCategoryForEventType(tipoEvento);

  return { title, tipoEvento, categoria };
}

export function findMatchingEvento(query: string, eventos: Evento[]): Evento | null {
  const cleanQuery = normalizeText(query);
  if (!cleanQuery) return null;

  const idMatch = cleanQuery.match(/(?:#|evento\s+)(\d+)\b/);
  if (idMatch) {
    const id = Number(idMatch[1]);
    const byId = eventos.find((e) => e.id_evento === id);
    if (byId) return byId;
  }

  const exact = eventos.find((e) => cleanQuery.includes(normalizeText(e.titulo)));
  if (exact) return exact;

  const stopWords = new Set([
    'me',
    'inscreva',
    'inscrever',
    'inscricao',
    'fazer',
    'quero',
    'entrar',
    'participar',
    'no',
    'na',
    'em',
    'do',
    'da',
    'de',
    'o',
    'a',
    'os',
    'as',
    'evento',
    'eventos',
    'abrir',
    'detalhes',
    'ver',
    'frequencia',
    'presenca',
    'chamada',
    'por',
    'favor',
    'sobre',
    'para',
    'com',
    'criar',
    'gerar',
    'capa',
    'descricao',
    'cronograma',
  ]);

  const queryTokens = cleanQuery
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  if (queryTokens.length === 0) return null;

  let bestEvento: Evento | null = null;
  let bestScore = 0;

  for (const ev of eventos) {
    const titleNorm = normalizeText(ev.titulo);
    const localNorm = normalizeText(ev.local || '');
    let score = 0;
    for (const tok of queryTokens) {
      if (titleNorm.includes(tok)) score += 3;
      else if (localNorm.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEvento = ev;
    }
  }

  return bestScore >= 3 ? bestEvento : null;
}

export function getOpenAvailableEvents(
  eventos: Evento[],
  inscricoes: Inscricao[],
  userId: number
): Evento[] {
  const subscribedIds = new Set(
    inscricoes
      .filter((i) => i.id_usuario === userId && i.status === 'CONFIRMADA')
      .map((i) => i.evento_id)
      .filter((id): id is number => typeof id === 'number')
  );

  return eventos.filter((e) => e.status === 'PUBLICADO' && !subscribedIds.has(e.id_evento));
}

export function isCreateEventWizardIntent(rawPrompt: string): boolean {
  const q = normalizeText(rawPrompt);
  if (
    q.includes('abrir modal') ||
    q.includes('abrir formulario') ||
    q.includes('capa') ||
    q.includes('banner') ||
    q.includes('logo') ||
    q.includes('descricao') ||
    q.includes('cronograma')
  ) {
    return false;
  }
  return (
    q.includes('criar evento') ||
    q.includes('criar um novo evento') ||
    q.includes('criar um evento') ||
    q.includes('novo evento') ||
    q.includes('cadastrar evento') ||
    q.includes('cadastrar um evento') ||
    q.includes('propor evento') ||
    q.includes('criar workshop') ||
    q.includes('criar oficina') ||
    q.includes('criar minicurso') ||
    q.includes('criar palestra') ||
    q.includes('criar gincana') ||
    q.includes('criar feira') ||
    q.includes('criar simposio')
  );
}

function parseAgendaInput(raw: string): {
  data_formatada: string;
  horario_formatado: string;
  carga_horaria: number;
} {
  const clean = raw.trim();

  let cargaHoraria = 4;
  const hoursMatch = clean.match(/(\d{1,3})\s*(?:horas|hora|h)\b(?![\s:-]*\d{2})/i);
  const explicitChMatch = clean.match(/(?:carga|ch)[:\s]*(\d{1,3})\s*h?/i);
  if (explicitChMatch) {
    cargaHoraria = Math.max(1, Math.min(200, Number(explicitChMatch[1]) || 4));
  } else {
    const allHourCandidates = Array.from(
      clean.matchAll(/(?:^|[,\s])(\d{1,3})\s*(?:horas|hora|h)(?=$|[,\s.])/gi)
    );
    if (allHourCandidates.length > 0) {
      const lastCandidate = Number(allHourCandidates[allHourCandidates.length - 1][1]);
      if (lastCandidate >= 1 && lastCandidate <= 200) {
        cargaHoraria = lastCandidate;
      }
    } else if (hoursMatch) {
      const val = Number(hoursMatch[1]);
      if (val >= 1 && val <= 200) cargaHoraria = val;
    }
  }

  let horarioFormatado = '14:00h - 18:00h';
  const timeRangeMatch = clean.match(
    /(\d{1,2}(?::\d{2}|h\d{0,2}))\s*(?:-|–|a|ate|até|as|às)\s*(\d{1,2}(?::\d{2}|h\d{0,2}))/i
  );
  if (timeRangeMatch) {
    const fmt = (tok: string) => {
      const t = tok.toLowerCase();
      if (t.includes(':')) return t.endsWith('h') ? t : `${t}h`;
      const m = t.match(/^(\d{1,2})h(\d{2})?$/);
      if (m) return `${m[1].padStart(2, '0')}:${m[2] || '00'}h`;
      return tok;
    };
    horarioFormatado = `${fmt(timeRangeMatch[1])} - ${fmt(timeRangeMatch[2])}`;
  } else {
    const singleTime = clean.match(/(\d{1,2}:\d{2})h?/i);
    if (singleTime) {
      horarioFormatado = `${singleTime[1]}h`;
    }
  }

  let dataFormatada = '25/11/2026';
  const extDate = clean.match(
    /\d{1,2}(?:\s*(?:a|ate|até|-|–)\s*\d{1,2})?\s+de\s+[a-zçãõáéíóúâêô]+(?:\s+de\s+\d{4})?/i
  );
  const slashDate = clean.match(/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/);
  if (extDate) {
    dataFormatada = extDate[0].trim();
  } else if (slashDate) {
    dataFormatada = slashDate[0].trim();
  }

  return {
    data_formatada: dataFormatada,
    horario_formatado: horarioFormatado,
    carga_horaria: cargaHoraria,
  };
}

function buildAutoDescription(draft: Partial<EventDraftData>): string {
  const tipo = draft.tipo_evento || 'Palestra';
  const cat = draft.categoria || suggestCategoryForEventType(tipo);
  return buildPersuasiveDescription({
    titulo: draft.titulo || 'Evento Acadêmico IFCE',
    tipoEvento: tipo,
    categoria: cat,
    cargaHoraria: draft.carga_horaria || 8,
    modalidade: draft.modalidade || 'Presencial',
    local: draft.local,
  });
}

export function startEventCreationWizard(initialPrompt: string): {
  state: JarvisEventWizardState;
  reply: string;
  quickOptions: string[];
} {
  let extractedTitle = '';
  const matchAfterVerb = initialPrompt.match(
    /(?:criar|novo|cadastrar|propor)\s+(?:um\s+|uma\s+|novo\s+)?(?:evento|workshop|oficina|minicurso|palestra|gincana|feira|simposio|simpósio)(?:\s+(?:chamado|intitulado|sobre|de))?\s*[:\-]?\s*(.+)$/i
  );
  if (matchAfterVerb && matchAfterVerb[1]) {
    const candidate = matchAfterVerb[1].trim();
    if (
      candidate.length >= 4 &&
      !normalizeText(candidate).startsWith('no sistema') &&
      !normalizeText(candidate).startsWith('agora')
    ) {
      extractedTitle = candidate;
    }
  }

  const inferredTipo = normalizeEventTypeValue(initialPrompt);
  const inferredCat =
    normalizeCategoryValue(initialPrompt) ||
    (inferredTipo ? suggestCategoryForEventType(inferredTipo) : undefined);

  if (extractedTitle) {
    if (inferredTipo && inferredCat) {
      return {
        state: {
          active: true,
          step: 'agenda',
          draft: {
            titulo: extractedTitle,
            tipo_evento: inferredTipo,
            categoria: inferredCat,
          },
        },
        reply: `Excelente! Vamos criar **"${extractedTitle}"** como **${inferredTipo}** (eixo ${inferredCat}).\n\n**Passo 3/6 — Data, Horário e Carga Horária:**\nInforme a data, o horário e quantas horas o evento terá (ex: 25/11/2026, 14:00h - 18:00h, 4h):`,
        quickOptions: [
          '25/11/2026, 14:00h - 18:00h, 4h',
          '10/12/2026, 08:00h - 12:00h, 8h',
          'Cancelar criação',
        ],
      };
    }

    return {
      state: {
        active: true,
        step: 'categoria',
        draft: { titulo: extractedTitle, ...(inferredTipo ? { tipo_evento: inferredTipo } : {}) },
      },
      reply: `Perfeito! Título definido como **"${extractedTitle}"**.\n\n**Passo 2/6 — Tipo de Evento:**\nEscolha o formato do evento (ele define automaticamente o tema visual do card!):`,
      quickOptions: [
        'Palestra',
        'Oficina / Workshop',
        'Minicurso',
        'Gincana / Competição',
        'Simpósio / Mesa Redonda',
        'Feira / Exposição',
      ],
    };
  }

  return {
    state: {
      active: true,
      step: 'titulo',
      draft: {
        ...(inferredTipo ? { tipo_evento: inferredTipo } : {}),
        ...(inferredCat ? { categoria: inferredCat } : {}),
      },
    },
    reply:
      'Copiloto Jarvis de Criação ativado! Vou guiar você em 6 passos rápidos até a publicação.\n\n**Passo 1/6 — Título do Evento:**\nQual será o nome oficial do seu evento?',
    quickOptions: ['Cancelar criação'],
  };
}

export function advanceEventCreationWizard(
  state: JarvisEventWizardState,
  userMessage: string
): {
  nextState: JarvisEventWizardState;
  reply: string;
  quickOptions?: string[];
  eventDraftPreview?: EventDraftData;
  shouldExecuteAction?: 'PUBLICADO' | 'RASCUNHO';
} {
  const clean = userMessage.trim();
  const q = normalizeText(clean);

  if (q === 'cancelar' || q === 'cancelar criacao' || q === 'sair' || q === 'parar') {
    return {
      nextState: { active: false, step: 'titulo', draft: {} },
      reply:
        'Criação de evento cancelada. Se quiser recomeçar depois, basta pedir "Criar um novo evento".',
    };
  }

  const draft: Partial<EventDraftData> = { ...state.draft };

  switch (state.step) {
    case 'titulo': {
      if (clean.length < 3) {
        return {
          nextState: state,
          reply: 'Por favor, informe um título com pelo menos 3 caracteres para o evento.',
          quickOptions: ['Cancelar criação'],
        };
      }
      draft.titulo = clean;
      if (draft.tipo_evento && draft.categoria) {
        return {
          nextState: { active: true, step: 'agenda', draft },
          reply: `Título registrado: **"${draft.titulo}"** (${draft.tipo_evento} · ${draft.categoria}).\n\n**Passo 3/6 — Data, Horário e Carga Horária:**\nInforme data, horário e carga horária (ex: 25/11/2026, 14:00h - 18:00h, 4h):`,
          quickOptions: [
            '25/11/2026, 14:00h - 18:00h, 4h',
            '10/12/2026, 08:00h - 12:00h, 8h',
            'Cancelar criação',
          ],
        };
      }
      return {
        nextState: { active: true, step: 'categoria', draft },
        reply: `Título registrado: **"${draft.titulo}"**.\n\n**Passo 2/6 — Tipo de Evento:**\nEscolha o formato do evento (o card assumirá as cores e ícones exclusivos desse formato):`,
        quickOptions: [
          'Palestra',
          'Oficina / Workshop',
          'Minicurso',
          'Gincana / Competição',
          'Simpósio / Mesa Redonda',
          'Feira / Exposição',
        ],
      };
    }

    case 'categoria': {
      const matchedTipo =
        normalizeEventTypeValue(clean) || inferEventType({ titulo: clean });
      const matchedCat =
        normalizeCategoryValue(clean) || suggestCategoryForEventType(matchedTipo);
      draft.tipo_evento = matchedTipo;
      draft.categoria = matchedCat;
      return {
        nextState: { active: true, step: 'agenda', draft },
        reply: `Formato definido: **${matchedTipo}** (eixo **${matchedCat}**).\n\n**Passo 3/6 — Data, Horário e Carga Horária:**\nInforme data, horário e duração (ex: 25/11/2026, 14:00h - 18:00h, 8h):`,
        quickOptions: [
          '25/11/2026, 14:00h - 18:00h, 4h',
          '10/12/2026, 08:00h - 17:00h, 8h',
          '15/12/2026, 08:00h - 18:00h, 20h',
        ],
      };
    }

    case 'agenda': {
      const parsed = parseAgendaInput(clean);
      draft.data_formatada = parsed.data_formatada;
      draft.horario_formatado = parsed.horario_formatado;
      draft.carga_horaria = parsed.carga_horaria;
      return {
        nextState: { active: true, step: 'local', draft },
        reply: `Agenda configurada: **${parsed.data_formatada}** · **${parsed.horario_formatado}** (**${parsed.carga_horaria}h**).\n\n**Passo 4/6 — Local e Modalidade:**\nOnde será realizado (Presencial ou Online)?`,
        quickOptions: [
          'Auditório Central - IFCE (Presencial)',
          'Laboratório LDS - IFCE Campus Cedro (Presencial)',
          'Google Meet - Transmissão ao vivo (Online)',
        ],
      };
    }

    case 'local': {
      const isOnline =
        q.includes('online') ||
        q.includes('meet') ||
        q.includes('zoom') ||
        q.includes('remoto') ||
        q.includes('youtube');
      draft.modalidade = isOnline ? 'Online' : 'Presencial';
      const cleanedLocal = clean.replace(/\((?:presencial|online)\)/gi, '').trim();
      draft.local =
        cleanedLocal || (isOnline ? 'Plataforma Online IFCE' : 'Campus Cedro - IFCE');
      return {
        nextState: { active: true, step: 'descricao', draft },
        reply: `Local salvo: **${draft.local}** (${draft.modalidade}).\n\n**Passo 5/6 — Descrição Persuasiva:**\nEscreva um resumo sobre a programação ou clique para eu redigir uma descrição persuasiva completa:`,
        quickOptions: ['Gerar descrição persuasiva', 'Cancelar criação'],
      };
    }

    case 'descricao': {
      const useAuto =
        q.includes('gerar') || q.includes('automatica') || q.includes('persuasiva') || clean.length < 4;
      const finalDescription = useAuto ? buildAutoDescription(draft) : clean;
      const tipoEvento = draft.tipo_evento || 'Palestra';
      const categoria = draft.categoria || suggestCategoryForEventType(tipoEvento);

      const generatedPng = generateEventCoverDataUrl({
        titulo: draft.titulo || 'Novo Evento IFCE',
        tipoEvento,
        categoria,
        cargaHoraria: draft.carga_horaria || 8,
        modalidade: draft.modalidade || 'Presencial',
        variant: 0,
      });

      const autoBanner =
        generatedPng ||
        getEventBannerSrc({
          id_evento: 0,
          titulo: draft.titulo || 'Evento IFCE',
          tipo_evento: tipoEvento,
          categoria,
          modalidade: draft.modalidade || 'Presencial',
          banner_url: null,
        });

      const completeDraft: EventDraftData = {
        titulo: draft.titulo || 'Novo Evento IFCE',
        tipo_evento: tipoEvento,
        categoria,
        data_formatada: draft.data_formatada || '25/11/2026',
        horario_formatado: draft.horario_formatado || '14:00h - 18:00h',
        carga_horaria: draft.carga_horaria || 8,
        limite_vagas: 100,
        local: draft.local || 'Campus Cedro - IFCE',
        modalidade: draft.modalidade || 'Presencial',
        descricao: finalDescription,
        banner_url: autoBanner,
        coverVariant: 0,
      };

      return {
        nextState: { active: true, step: 'confirm', draft: completeDraft },
        reply:
          '**Passo 6/6 — Capa Personalizada e Confirmação Final!**\nGerei uma arte exclusiva para esse formato de evento. Confira o preview abaixo (você pode trocar o estilo da capa antes de publicar):',
        eventDraftPreview: completeDraft,
      };
    }

    case 'confirm': {
      if (q.includes('rascunho')) {
        return {
          nextState: { active: false, step: 'titulo', draft: {} },
          reply: 'Salvando seu evento como rascunho no catálogo...',
          shouldExecuteAction: 'RASCUNHO',
        };
      }
      if (
        q.includes('confirmar') ||
        q.includes('publicar') ||
        q.includes('sim') ||
        q.includes('ok')
      ) {
        return {
          nextState: { active: false, step: 'titulo', draft: {} },
          reply: 'Publicando seu evento no IFCE Iventus agora mesmo!',
          shouldExecuteAction: 'PUBLICADO',
        };
      }
      return {
        nextState: state,
        reply:
          'Use os botões no card acima para **Confirmar e Publicar**, **Trocar Capa**, **Salvar Rascunho** ou **Cancelar**.',
      };
    }
  }
}

export function resolveLocalLdsAssistant(
  rawPrompt: string,
  ctx: LdsLocalContext
): {
  reply: string;
  action: LdsAction;
  suggestedEvents?: Evento[];
  quickOptions?: string[];
  quiz?: AssistantQuizData;
  copilotCopy?: AssistantCopilotCopy;
  copilotCover?: AssistantCopilotCover;
} {
  const q = normalizeText(rawPrompt);
  const role = ctx.currentUser.perfil;
  const isStaff = role === 'PROFESSOR' || role === 'ADMINISTRADOR';
  const openEvents = getOpenAvailableEvents(
    ctx.eventos,
    ctx.inscricoes,
    ctx.currentUser.id_usuario
  );
  const myCerts = ctx.certificados.filter(
    (c) =>
      (c.id_usuario && c.id_usuario === ctx.currentUser.id_usuario) ||
      c.participante_nome?.trim().toLowerCase() === ctx.currentUser.nome.trim().toLowerCase()
  );

  // S1. Student & General Quiz / Educational Challenge
  if (
    q.includes('quiz') ||
    q.includes('desafio') ||
    q.includes('me desafie') ||
    q.includes('pergunta de') ||
    q.includes('proxima pergunta') ||
    q.includes('testar conhec')
  ) {
    const quiz = getRandomQuizChallenge(rawPrompt, ctx.askedQuizIds || []);
    return {
      reply: `Desafio relâmpago preparado! Responda à questão de **${quiz.topic}** diretamente no card interativo abaixo:`,
      action: { type: 'NONE' },
      quiz,
      quickOptions: ['Próximo desafio', 'Quiz sobre IA', 'Quiz sobre Programação'],
    };
  }

  // S2. Professor/Admin Copilot: Cover / Logo / Banner generator
  if (
    q.includes('gerar capa') ||
    q.includes('criar capa') ||
    q.includes('gerar banner') ||
    q.includes('criar banner') ||
    q.includes('criar logo') ||
    q.includes('gerar logo') ||
    q.includes('arte para') ||
    (q.includes('capa') && (q.includes('evento') || q.includes('oficina') || q.includes('palestra') || q.includes('gincana') || q.includes('minicurso')))
  ) {
    if (!isStaff) {
      return {
        reply:
          'A criação de capas e eventos é reservada para **Professores aprovados** e **Administradores**. Como Participante, posso recomendar eventos ideais para seu Passaporte ou lançar um Quiz Interativo!',
        action: { type: 'NONE' },
        quickOptions: ['Recomendar minha trilha ideal', 'Me desafie com um Quiz'],
      };
    }

    const details = extractCopilotEventDetails(rawPrompt, ctx.eventos);
    const bannerUrl =
      generateEventCoverDataUrl({
        titulo: details.title,
        tipoEvento: details.tipoEvento,
        categoria: details.categoria,
        cargaHoraria: 8,
        modalidade: 'Presencial',
        variant: 0,
      }) ||
      getEventBannerSrc({
        id_evento: 0,
        titulo: details.title,
        tipo_evento: details.tipoEvento,
        categoria: details.categoria,
        modalidade: 'Presencial',
        banner_url: null,
      });

    return {
      reply: `Arte visual gerada em alta definição para **${details.tipoEvento}**: **"${details.title}"**. Você pode alternar o estilo da composição, baixar o PNG ou aplicar diretamente em um novo evento:`,
      action: { type: 'NONE' },
      copilotCover: {
        title: details.title,
        tipoEvento: details.tipoEvento,
        categoria: details.categoria,
        variant: 0,
        bannerUrl,
      },
      quickOptions: ['Gerar descrição persuasiva', 'Criar cronograma do evento'],
    };
  }

  // S3. Professor/Admin Copilot: Persuasive Description Generator
  if (
    q.includes('descricao persuasiva') ||
    q.includes('gerar descricao') ||
    q.includes('escrever descricao') ||
    q.includes('texto de divulgacao') ||
    q.includes('copy do evento') ||
    (q.includes('descricao') && (q.includes('evento') || q.includes('oficina') || q.includes('palestra') || q.includes('minicurso') || q.includes('gincana')))
  ) {
    if (!isStaff) {
      return {
        reply:
          'A geração de descrições para publicação de eventos é um recurso do Copiloto para Professores e Administradores.',
        action: { type: 'NONE' },
      };
    }

    const details = extractCopilotEventDetails(rawPrompt, ctx.eventos);
    const text = buildPersuasiveDescription({
      titulo: details.title,
      tipoEvento: details.tipoEvento,
      categoria: details.categoria,
      cargaHoraria: 8,
      modalidade: 'Presencial',
      local: 'Campus Cedro - IFCE',
    });

    return {
      reply: `Redigi uma descrição persuasiva estruturada para **${details.tipoEvento} — ${details.title}**. Copie com um clique ou já abra o modal pré-preenchido:`,
      action: { type: 'NONE' },
      copilotCopy: {
        kind: 'DESCRIPTION',
        title: details.title,
        tipoEvento: details.tipoEvento,
        categoria: details.categoria,
        text,
      },
      quickOptions: ['Gerar capa para esse evento', 'Criar cronograma para esse evento'],
    };
  }

  // S4. Professor/Admin Copilot: Schedule / Cronograma Generator
  if (
    q.includes('cronograma') ||
    q.includes('roteiro do evento') ||
    q.includes('programacao do evento') ||
    q.includes('horarios do evento')
  ) {
    if (!isStaff) {
      return {
        reply:
          'O gerador de cronogramas faz parte do Copiloto de Professores. Como Participante, você pode ver a programação oficial nos detalhes de cada evento do catálogo.',
        action: { type: 'NAVIGATE', targetTab: 'eventos' },
      };
    }

    const details = extractCopilotEventDetails(rawPrompt, ctx.eventos);
    const text = buildEventScheduleText({
      titulo: details.title,
      tipoEvento: details.tipoEvento,
      cargaHoraria: 8,
    });

    return {
      reply: `Estruturei um cronograma detalhado por blocos de horário para **${details.tipoEvento} — ${details.title}**:`,
      action: { type: 'NONE' },
      copilotCopy: {
        kind: 'SCHEDULE',
        title: details.title,
        tipoEvento: details.tipoEvento,
        categoria: details.categoria,
        text,
      },
      quickOptions: ['Gerar descrição persuasiva', 'Gerar capa para esse evento'],
    };
  }

  // S5. Personalized Track Recommender
  if (
    q.includes('trilha ideal') ||
    q.includes('recomende') ||
    q.includes('recomendacao') ||
    q.includes('qual evento devo') ||
    q.includes('acelerar jornada') ||
    q.includes('completar passaporte')
  ) {
    const g = calculateUserGamification(
      ctx.currentUser,
      ctx.certificados,
      ctx.inscricoes,
      ctx.eventos,
      ctx.feedbacks || []
    );

    const missingCategories = g.categoryHours
      .filter((c) => c.missingHours > 0)
      .sort((a, b) => b.missingHours - a.missingHours);

    const pendingStampAxes = new Set(
      g.passport.stamps.filter((s) => !s.stamped).map((s) => s.categoria)
    );
    const lockedBadgesCount = g.badges.filter((b) => !b.unlocked).length;

    const prioritizedEvents = [...openEvents].sort((a, b) => {
      const catA = inferEventCategory(a);
      const catB = inferEventCategory(b);
      const scoreA =
        (pendingStampAxes.has(catA) ? 4 : 0) +
        (missingCategories.some((m) => m.categoria === catA) ? 3 : 0);
      const scoreB =
        (pendingStampAxes.has(catB) ? 4 : 0) +
        (missingCategories.some((m) => m.categoria === catB) ? 3 : 0);
      return scoreB - scoreA;
    });

    const missingSummary =
      missingCategories.length > 0
        ? missingCategories
            .slice(0, 3)
            .map((c) => `${c.label} (faltam ${c.missingHours}h)`)
            .join(', ')
        : 'Todas as metas mínimas por eixo já estão completas!';

    const stampSummary =
      pendingStampAxes.size > 0
        ? `Eixos pendentes no Passaporte: ${Array.from(pendingStampAxes).join(', ')}.`
        : 'Seu Passaporte Acadêmico já está 100% carimbado!';

    return {
      reply: `Analisei seu progresso atual (${g.xpTotal.toLocaleString('pt-BR')} XP · ${g.horasComplementares}h acumuladas · ${lockedBadgesCount} selo(s) a desbloquear):\n• Prioridades de horas: ${missingSummary}\n• ${stampSummary}\nSeparei os eventos abertos com maior impacto na sua trilha:`,
      action:
        prioritizedEvents.length > 0
          ? { type: 'LIST_OPEN_EVENTS' }
          : { type: 'NAVIGATE', targetTab: 'eventos' },
      suggestedEvents: prioritizedEvents.slice(0, 4),
      quickOptions: ['Me desafie com um Quiz', 'Status do meu passaporte'],
    };
  }

  // 0A. Horas complementares restantes por categoria
  if (
    q.includes('horas') ||
    q.includes('faltam') ||
    q.includes('trilha') ||
    q.includes('ensino') ||
    q.includes('pesquisa') ||
    q.includes('extensao') ||
    q.includes('workshop')
  ) {
    const g = calculateUserGamification(
      ctx.currentUser,
      ctx.certificados,
      ctx.inscricoes,
      ctx.eventos,
      ctx.feedbacks || []
    );

    const lines = g.categoryHours.map((c) => {
      const status =
        c.missingHours === 0 ? 'Meta atingida ✓' : `faltam ${c.missingHours}h`;
      return `• ${c.label}: ${c.completedHours}h / ${c.targetHours}h (${status})`;
    });

    const missingCategories = new Set(
      g.categoryHours.filter((c) => c.missingHours > 0).map((c) => c.categoria)
    );
    const recommended = openEvents.filter((ev) =>
      missingCategories.has(inferEventCategory(ev))
    );

    return {
      reply: `Resumo das suas Horas Complementares (${g.horasComplementares}h acumuladas):\n${lines.join('\n')}\nVocê pode acompanhar as barras detalhadas na aba "Trilhas de Horas" do Painel.`,
      action:
        recommended.length > 0
          ? { type: 'LIST_OPEN_EVENTS' }
          : { type: 'NAVIGATE', targetTab: 'dashboard' },
      suggestedEvents: recommended.slice(0, 3),
    };
  }

  // 0B. Passaporte Acadêmico & Selos (Badges)
  if (
    q.includes('passaporte') ||
    q.includes('carimbo') ||
    q.includes('selo') ||
    q.includes('badge') ||
    q.includes('jornada')
  ) {
    const g = calculateUserGamification(
      ctx.currentUser,
      ctx.certificados,
      ctx.inscricoes,
      ctx.eventos,
      ctx.feedbacks || []
    );

    const stamped = g.passport.stamps.filter((s) => s.stamped).map((s) => s.categoria);
    const pending = g.passport.stamps.filter((s) => !s.stamped).map((s) => s.categoria);
    const unlockedBadges = g.badges.filter((b) => b.unlocked).length;

    const passportStatus = g.passport.isJourneyComplete
      ? 'Parabéns! Todos os 4 eixos estão carimbados e seu Certificado de Participação Integral (PDF) já pode ser emitido na aba Passaporte Acadêmico!'
      : `Carimbos conquistados (${g.passport.completedCount}/4): ${stamped.length > 0 ? stamped.join(', ') : 'nenhum ainda'}.\nEixos faltantes: ${pending.join(', ')}.`;

    return {
      reply: `${passportStatus}\nVocê também desbloqueou ${unlockedBadges}/${g.badges.length} selos acadêmicos nas trilhas formativas.`,
      action: { type: 'NAVIGATE', targetTab: 'dashboard' },
      quickOptions: ['Recomendar minha trilha ideal', 'Quais eventos posso me inscrever?'],
    };
  }

  // 0C. Gamification: Patente, XP, Nível, Divisão, Carta Colecionável
  if (
    q.includes('patente') ||
    q.includes('divisao') ||
    q.includes('xp') ||
    q.includes('nivel') ||
    q.includes('carta') ||
    q.includes('insignia') ||
    q.includes('gamific') ||
    q.includes('check-in') ||
    q.includes('avaliar')
  ) {
    const g = calculateUserGamification(
      ctx.currentUser,
      ctx.certificados,
      ctx.inscricoes,
      ctx.eventos,
      ctx.feedbacks || []
    );
    const nextInfo = g.nextDivision
      ? `Faltam ${g.xpToNextDivision.toLocaleString('pt-BR')} XP para alcançar a ${g.nextDivision.name}.`
      : 'Você já alcançou a patente máxima: Divisão Mestre LDS!';
    const targetCardTab: ActiveTab =
      q.includes('perfil') || role !== 'PARTICIPANTE' ? 'configuracoes' : 'dashboard';
    return {
      reply: `Seu status atual na plataforma:\n• Patente: ${g.division.name} (Nível ${g.level} • ${g.xpTotal.toLocaleString('pt-BR')} XP)\n• Conquistas: ${g.eventosConcluidos} evento(s), ${g.certificadosLiberados} certificado(s), ${g.horasComplementares}h, ${g.feedbackCount} avaliação(ões)\n• Dica de XP: Presenças valem +50 XP, Avaliações +25 XP e Certificados +150 XP.\n${nextInfo}`,
      action:
        q.includes('abrir') || q.includes('ver carta') || q.includes('mostrar carta')
          ? { type: 'NAVIGATE', targetTab: targetCardTab }
          : { type: 'NONE' },
    };
  }

  // 1. Ask which events user can enroll in
  if (
    (q.includes('quais') ||
      q.includes('qual') ||
      q.includes('listar') ||
      q.includes('disponiveis') ||
      q.includes('abertos')) &&
    (q.includes('evento') || q.includes('inscrever') || q.includes('participar'))
  ) {
    if (openEvents.length === 0) {
      return {
        reply:
          'No momento você já está inscrito(a) em todos os eventos publicados ou não há novos eventos abertos. Você pode revisar suas participações na aba Inscrições.',
        action: { type: 'LIST_OPEN_EVENTS' },
      };
    }
    const lista = openEvents
      .slice(0, 5)
      .map(
        (e) =>
          `• ${e.titulo} (${e.tipo_evento || inferEventType(e)} · ${e.data_formatada || e.data_inicio})`
      )
      .join('\n');
    return {
      reply: `Encontrei ${openEvents.length} evento(s) aberto(s) para você se inscrever agora:\n${lista}\nClique em "Inscrever-se" em qualquer card abaixo ou me peça "Me inscreva no evento [nome]".`,
      action: { type: 'LIST_OPEN_EVENTS' },
      suggestedEvents: openEvents.slice(0, 5),
    };
  }

  // 2. Enroll in specific event
  if (
    q.includes('inscrev') ||
    q.includes('fazer inscricao') ||
    q.includes('matricular') ||
    (q.includes('participar') && q.includes('evento'))
  ) {
    const matched = findMatchingEvento(rawPrompt, ctx.eventos);
    if (!matched) {
      if (openEvents.length > 0) {
        return {
          reply:
            'Não identifiquei exatamente o nome do evento no seu pedido. Veja abaixo os eventos abertos e clique em "Inscrever-se" no que desejar:',
          action: { type: 'LIST_OPEN_EVENTS' },
          suggestedEvents: openEvents.slice(0, 4),
        };
      }
      return {
        reply:
          'Não encontrei esse evento no catálogo. Abra a aba Eventos para conferir a programação publicada.',
        action: { type: 'NAVIGATE', targetTab: 'eventos' },
      };
    }

    const alreadyEnrolled = ctx.inscricoes.some(
      (i) =>
        i.id_usuario === ctx.currentUser.id_usuario &&
        i.status === 'CONFIRMADA' &&
        i.evento_id === matched.id_evento
    );

    if (alreadyEnrolled) {
      return {
        reply: `Você já está inscrito(a) no evento "${matched.titulo}". Vou abrir suas inscrições para você acompanhar os detalhes e sua frequência.`,
        action: { type: 'NAVIGATE', targetTab: 'minhas_inscricoes', eventId: matched.id_evento },
      };
    }

    if (matched.status !== 'PUBLICADO') {
      return {
        reply: `O evento "${matched.titulo}" está com status ${matched.status} e não aceita novas inscrições no momento.`,
        action: { type: 'OPEN_EVENT_DETAILS', eventId: matched.id_evento, eventTitle: matched.titulo },
      };
    }

    return {
      reply: `Inscrição solicitada para "${matched.titulo}" (${matched.modalidade} · ${matched.local}). Confirmando sua vaga na plataforma agora!`,
      action: { type: 'INSCRIBE_EVENT', eventId: matched.id_evento, eventTitle: matched.titulo },
    };
  }

  // 3. Attendance / Chamada
  if (
    q.includes('frequencia') ||
    q.includes('presenca') ||
    q.includes('chamada') ||
    q.includes('lista de inscritos')
  ) {
    if (role === 'PARTICIPANTE') {
      return {
        reply:
          'Como participante, você pode acompanhar seu status de presença e avaliar eventos (+25 XP) na aba Inscrições ou no Painel.',
        action: { type: 'NAVIGATE', targetTab: 'minhas_inscricoes' },
      };
    }
    const matched = findMatchingEvento(rawPrompt, ctx.eventos);
    if (role === 'PROFESSOR') {
      return {
        reply: matched
          ? `Abrindo o controle de inscritos e frequência para "${matched.titulo}". Selecione Presente ou Ausente para cada participante e depois emita os certificados em PDF.`
          : 'Para registrar presença: abra "Frequência e Presença", escolha o evento desejado no seletor superior e marque "Presente" ou "Ausente" em cada aluno. Estou levando você para lá.',
        action: matched
          ? { type: 'OPEN_ATTENDANCE', eventId: matched.id_evento, eventTitle: matched.titulo }
          : { type: 'NAVIGATE', targetTab: 'inscritos_frequencia' },
      };
    }
    return {
      reply:
        'Administradores podem acompanhar todas as inscrições em Inscrições ("Todas da Instituição") ou abrir o controle de presença por evento. Levando você à aba de frequência.',
      action: matched
        ? { type: 'OPEN_ATTENDANCE', eventId: matched.id_evento, eventTitle: matched.titulo }
        : { type: 'NAVIGATE', targetTab: 'inscritos_frequencia' },
    };
  }

  // 4. Certificates: validate, issue, download
  if (
    q.includes('certificado') ||
    q.includes('pdf') ||
    q.includes('validar') ||
    q.includes('autenticidade')
  ) {
    if (q.includes('validar') || q.includes('codigo') || q.includes('autenticidade')) {
      return {
        reply:
          'Para validar um certificado oficial, acesse "Validar Certificado" na barra lateral, informe o código único (ex: IFCE-...) e clique em "Verificar Certificado". Estou abrindo essa tela para você.',
        action: { type: 'NAVIGATE', targetTab: 'validar_certificado' },
      };
    }

    if (q.includes('baixar') || q.includes('download') || q.includes('gerar meu')) {
      if (myCerts.length > 0) {
        const matchedCert =
          myCerts.find((c) => q.includes(normalizeText(c.evento_titulo || ''))) || myCerts[0];
        return {
          reply: `Gerando o PDF oficial do seu certificado de "${matchedCert.evento_titulo}" (Chave ${matchedCert.codigo_validacao}). Você também pode visualizar todos na aba Certificados.`,
          action: {
            type: 'DOWNLOAD_CERTIFICATE',
            certificateId: matchedCert.id_certificado,
            targetTab: 'certificados',
          },
        };
      }
      return {
        reply:
          'Você ainda não possui certificados emitidos. Assim que tiver presença confirmada em um evento e o docente emitir seu certificado, ele ficará disponível na aba Certificados.',
        action: { type: 'NAVIGATE', targetTab: 'certificados' },
      };
    }

    if (role === 'ADMINISTRADOR' && (q.includes('homologar') || q.includes('aprovar'))) {
      return {
        reply:
          'Como Administrador, você homologa solicitações de certificados na aba "Homologar Certificados". Abrindo essa seção agora.',
        action: { type: 'NAVIGATE', targetTab: 'moderacao_certificados' },
      };
    }

    return {
      reply:
        role === 'PARTICIPANTE'
          ? 'Seus certificados ficam na aba "Certificados" após a confirmação de presença pelo professor. Ao completar os 4 eixos do Passaporte Acadêmico, você também libera o Certificado Integral.'
          : 'Professores emitem certificados individuais ou em lote na aba "Frequência e Presença" para participantes marcados como Presente.',
      action: { type: 'NAVIGATE', targetTab: 'certificados' },
    };
  }

  // 5. Create or Edit Event fallback
  if (
    q.includes('criar evento') ||
    q.includes('novo evento') ||
    q.includes('editar evento') ||
    q.includes('abrir modal')
  ) {
    if (role === 'PARTICIPANTE') {
      return {
        reply:
          'Apenas usuários com perfil Professor (aprovado) ou Administrador podem criar e editar eventos no IFCE Iventus.',
        action: { type: 'NONE' },
      };
    }
    if (q.includes('editar')) {
      return {
        reply:
          'Para editar um evento, acesse "Eventos" -> "Meus Eventos" e clique no ícone de lápis.',
        action: { type: 'NAVIGATE', targetTab: 'meus_eventos' },
      };
    }
    return {
      reply:
        'Abrindo o formulário completo de criação de evento! Você também pode usar os botões de geração automática de capa, descrição e cronograma lá dentro.',
      action: { type: 'OPEN_CREATE_EVENT' },
    };
  }

  // 6. Admin: approve professors / change user roles
  if (
    q.includes('aprovar') ||
    q.includes('professor') ||
    q.includes('perfil') ||
    q.includes('usuario') ||
    q.includes('transformar')
  ) {
    if (role === 'ADMINISTRADOR') {
      return {
        reply:
          'Na aba "Aprovação e Usuários", você encontra solicitações de professores e a gestão da Base de Usuários (alterar perfis ou suspender acessos).',
        action: { type: 'NAVIGATE', targetTab: 'moderacao_usuarios' },
      };
    }
    return {
      reply:
        'A aprovação de novos professores e alteração de perfis de usuários são funções exclusivas do Administrador em "Aprovação e Usuários".',
      action: { type: 'NONE' },
    };
  }

  // 7. Navigation commands
  if (q.includes('minhas inscricoes') || (q.includes('abrir') && q.includes('inscric'))) {
    return {
      reply: 'Abrindo a tela de Inscrições para você acompanhar suas vagas, frequências e avaliações.',
      action: { type: 'NAVIGATE', targetTab: 'minhas_inscricoes' },
    };
  }

  if (q.includes('catalogo') || q.includes('ver eventos') || q.includes('ir para eventos')) {
    return {
      reply: 'Levando você para o catálogo completo de Eventos do IFCE Iventus.',
      action: { type: 'NAVIGATE', targetTab: 'eventos' },
    };
  }

  if (q.includes('configurac') || q.includes('perfil') || q.includes('tema') || q.includes('senha')) {
    return {
      reply:
        'Abrindo Configurações onde você pode editar seus dados, foto, senha e alternar entre modo claro e escuro.',
      action: { type: 'NAVIGATE', targetTab: 'configuracoes' },
    };
  }

  if (q.includes('detalhe') || q.includes('sobre o evento')) {
    const matched = findMatchingEvento(rawPrompt, ctx.eventos);
    if (matched) {
      return {
        reply: `Abrindo os detalhes completos de "${matched.titulo}".`,
        action: { type: 'OPEN_EVENT_DETAILS', eventId: matched.id_evento, eventTitle: matched.titulo },
      };
    }
  }

  const roleCapabilities =
    role === 'ADMINISTRADOR'
      ? 'Como Administrador, posso atuar como seu Copiloto para criar eventos, gerar capas exclusivas, redigir descrições persuasivas e cronogramas, ou abrir aprovações institucionais.'
      : role === 'PROFESSOR'
      ? 'Como Professor, sou seu Copiloto de eventos: crio eventos passo a passo pelo chat, gero capas em PNG, descrições persuasivas e cronogramas, além de abrir sua chamada/frequência.'
      : 'Como Participante, calculo suas horas complementares restantes, recomendo sua trilha ideal do Passaporte Acadêmico, lanço Quizzes Interativos e realizo inscrições em eventos.';

  return {
    reply: `Olá, ${ctx.currentUser.nome.split(' ')[0]}! Eu sou o **Jarvis**, sua inteligência artificial no IFCE Iventus. ${roleCapabilities}`,
    action: { type: 'NONE' },
    quickOptions:
      role === 'PARTICIPANTE'
        ? [
            'Recomendar minha trilha ideal',
            'Me desafie com um Quiz',
            'Quantas horas faltam?',
            'Quais eventos posso me inscrever?',
          ]
        : [
            'Criar um novo evento',
            'Gerar capa para Oficina de IA',
            'Gerar descrição persuasiva',
            'Me desafie com um Quiz',
          ],
  };
}
