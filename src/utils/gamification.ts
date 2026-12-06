import {
  BadgeFamilyId,
  CategoriaEvento,
  Certificado,
  Evento,
  EventoFeedback,
  Inscricao,
  PassportAxisId,
  Usuario,
} from '../types/index.js';

export type DivisionId =
  | 'BRONZE'
  | 'PRATA'
  | 'OURO'
  | 'PLATINA'
  | 'DIAMANTE'
  | 'MESTRE_LDS';

export interface DivisionDefinition {
  id: DivisionId;
  name: string;
  shortName: string;
  minXp: number;
  maxXp: number | null;
  frameDescription: string;
  outerBorderGradient: string;
  innerSurfaceGradient: string;
  headerGradient: string;
  centralBandGradient: string;
  glowShadow: string;
  accentText: string;
  badgeText: string;
  progressBarColor: string;
  crestPrimary: string;
  crestSecondary: string;
  crestHighlight: string;
}

export interface InsigniaItem {
  title: string;
  subtitle: string;
  tier: 'emerald' | 'amber' | 'sky' | 'violet';
}

export interface CategoryProgressItem {
  categoria: CategoriaEvento;
  label: string;
  completedHours: number;
  targetHours: number;
  missingHours: number;
  percent: number;
  eventsCount: number;
}

export type BadgeTrack =
  | 'Eixo Científico'
  | 'Engajamento'
  | 'Pontualidade & Feedback';

export interface AcademicBadge {
  id: string;
  track: BadgeTrack;
  title: string;
  description: string;
  criterion: string;
  unlocked: boolean;
  current: number;
  target: number;
  iconKey:
    | 'flask'
    | 'microscope'
    | 'award'
    | 'compass'
    | 'flame'
    | 'book'
    | 'clock'
    | 'star'
    | 'message';
}

export interface PassportStamp {
  axis: PassportAxisId;
  categoria: CategoriaEvento;
  label: string;
  title: string;
  subtitle: string;
  stamped: boolean;
  eventTitle?: string;
  stampedAt?: string;
  horas: number;
}

export interface AcademicPassportSummary {
  stamps: PassportStamp[];
  completedCount: number;
  totalCount: number;
  isJourneyComplete: boolean;
  totalHoras: number;
}

export type BadgeShape = 'hexagon' | 'square' | 'circle';
export type BadgeEmblemType =
  | 'quill'
  | 'torch'
  | 'helmet_cap'
  | 'book'
  | 'spartan'
  | 'atom'
  | 'star_seal';

export interface BadgeRankTier {
  rank: number; // 1..8
  roman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII' | 'VIII';
  threshold: number;
  unlocked: boolean;
  requirementLabel: string;
}

export interface BadgeFamily {
  id: BadgeFamilyId;
  name: string;
  title: string;
  description: string;
  unitLabel: string;
  shape: BadgeShape;
  emblemType: BadgeEmblemType;
  currentValue: number;
  unlockedRank: number; // 0 if none unlocked, 1..8 highest unlocked rank
  nextTarget: number | null;
  progressToNextPercent: number;
  ranks: BadgeRankTier[];
}

export interface CardBadgeSlot {
  slotIndex: number; // 0..4
  family: BadgeFamily | null;
  displayRank: number; // 0 if locked/empty, 1..8 if unlocked
  isPinned: boolean;
}

export interface GamificationSummary {
  xpTotal: number;
  xpFromCertificates: number;
  xpFromAttendance: number;
  xpFromFeedback: number;
  feedbackCount: number;
  level: number;
  xpInLevel: number;
  xpPerLevel: number;
  levelProgressPercent: number;
  division: DivisionDefinition;
  nextDivision: DivisionDefinition | null;
  progressPercent: number;
  xpToNextDivision: number;
  eventosConcluidos: number;
  certificadosLiberados: number;
  horasComplementares: number;
  streak: number;
  insignias: [InsigniaItem, InsigniaItem];
  categoryHours: CategoryProgressItem[];
  badges: AcademicBadge[];
  badgeFamilies: BadgeFamily[];
  cardBadgeSlots: CardBadgeSlot[];
  hasCustomCardBadges: boolean;
  passport: AcademicPassportSummary;
}

export const ACADEMIC_CATEGORIES: CategoriaEvento[] = [
  'Ensino',
  'Pesquisa',
  'Extensão',
  'Workshop',
];

export const CATEGORY_TARGETS: Record<CategoriaEvento, number> = {
  Ensino: 40,
  Pesquisa: 40,
  Extensão: 40,
  Workshop: 20,
};

export const CATEGORY_META: Record<
  CategoriaEvento,
  { label: string; stampTitle: string; stampSubtitle: string }
> = {
  Ensino: {
    label: 'Ensino',
    stampTitle: 'Eixo Ensino',
    stampSubtitle: 'Semanas Acadêmicas & Palestras',
  },
  Pesquisa: {
    label: 'Pesquisa',
    stampTitle: 'Eixo Pesquisa',
    stampSubtitle: 'Iniciação Científica & Artigos',
  },
  Extensão: {
    label: 'Extensão',
    stampTitle: 'Eixo Extensão',
    stampSubtitle: 'Impacto Social & Comunidade',
  },
  Workshop: {
    label: 'Workshops',
    stampTitle: 'Eixo Workshops',
    stampSubtitle: 'Minicursos & Oficinas Práticas',
  },
};

export const PASSPORT_AXES: PassportAxisId[] = [
  'Ensino',
  'Pesquisa',
  'Extensao',
  'Workshop',
  'Inovacao',
  'Simposios',
];

export const PASSPORT_AXIS_META: Record<
  PassportAxisId,
  { categoria: CategoriaEvento; label: string; stampTitle: string; stampSubtitle: string }
> = {
  Ensino: {
    categoria: 'Ensino',
    label: 'Ensino',
    stampTitle: 'Eixo Ensino',
    stampSubtitle: 'Palestras, Talks & Aulas Magnas',
  },
  Pesquisa: {
    categoria: 'Pesquisa',
    label: 'Pesquisa',
    stampTitle: 'Eixo Pesquisa',
    stampSubtitle: 'Iniciação Científica & Artigos',
  },
  Extensao: {
    categoria: 'Extensão',
    label: 'Extensão',
    stampTitle: 'Eixo Extensão',
    stampSubtitle: 'Ação Social & Comunidade IFCE',
  },
  Workshop: {
    categoria: 'Workshop',
    label: 'Workshops',
    stampTitle: 'Eixo Workshops',
    stampSubtitle: 'Oficinas Práticas & Minicursos',
  },
  Inovacao: {
    categoria: 'Extensão',
    label: 'Inovação',
    stampTitle: 'Eixo Inovação',
    stampSubtitle: 'Hackathons, Gincanas & Desafios',
  },
  Simposios: {
    categoria: 'Pesquisa',
    label: 'Simpósios',
    stampTitle: 'Eixo Simpósios',
    stampSubtitle: 'Mesas Redondas, Feiras & Mostras',
  },
};

export const DIVISIONS: DivisionDefinition[] = [
  {
    id: 'BRONZE',
    name: 'Divisão Bronze',
    shortName: 'Bronze',
    minXp: 0,
    maxXp: 299,
    frameDescription: 'Moldura cobre & bronze forjado',
    outerBorderGradient: 'from-[#9a5022] via-[#f0b27a] to-[#6e3410]',
    innerSurfaceGradient: 'from-[#28160c] via-[#1b100a] to-[#0f0805]',
    headerGradient: 'from-[#7d3d16] via-[#c77940] to-[#6a310f]',
    centralBandGradient: 'from-[#170d08] via-[#2e1a0f] to-[#120905]',
    glowShadow: 'shadow-[0_22px_55px_-14px_rgba(199,121,64,0.48)]',
    accentText: 'text-amber-300',
    badgeText: 'text-amber-100',
    progressBarColor: 'from-amber-700 via-orange-500 to-amber-300',
    crestPrimary: '#c9783e',
    crestSecondary: '#7c3c13',
    crestHighlight: '#f4ba82',
  },
  {
    id: 'PRATA',
    name: 'Divisão Prata',
    shortName: 'Prata',
    minXp: 300,
    maxXp: 699,
    frameDescription: 'Moldura metálica prateada escovada',
    outerBorderGradient: 'from-[#64748b] via-[#f8fafc] to-[#475569]',
    innerSurfaceGradient: 'from-[#172030] via-[#0f1622] to-[#090d16]',
    headerGradient: 'from-[#334155] via-[#94a3b8] to-[#475569]',
    centralBandGradient: 'from-[#0d1424] via-[#1e293b] to-[#090d16]',
    glowShadow: 'shadow-[0_22px_55px_-14px_rgba(148,163,184,0.5)]',
    accentText: 'text-slate-100',
    badgeText: 'text-white',
    progressBarColor: 'from-slate-500 via-slate-300 to-white',
    crestPrimary: '#cbd5e1',
    crestSecondary: '#475569',
    crestHighlight: '#f8fafc',
  },
  {
    id: 'OURO',
    name: 'Divisão Ouro',
    shortName: 'Ouro',
    minXp: 700,
    maxXp: 1299,
    frameDescription: 'Moldura dourada solar brilhante',
    outerBorderGradient: 'from-[#a16207] via-[#fef08a] to-[#b45309]',
    innerSurfaceGradient: 'from-[#261b06] via-[#191204] to-[#0f0b02]',
    headerGradient: 'from-[#854d0e] via-[#eab308] to-[#78350f]',
    centralBandGradient: 'from-[#191103] via-[#2e2006] to-[#120b02]',
    glowShadow: 'shadow-[0_22px_60px_-14px_rgba(234,179,8,0.52)]',
    accentText: 'text-yellow-300',
    badgeText: 'text-amber-50',
    progressBarColor: 'from-amber-600 via-yellow-400 to-amber-200',
    crestPrimary: '#facc15',
    crestSecondary: '#a16207',
    crestHighlight: '#fef9c3',
  },
  {
    id: 'PLATINA',
    name: 'Divisão Platina',
    shortName: 'Platina',
    minXp: 1300,
    maxXp: 2099,
    frameDescription: 'Moldura ciano-platinado cristalino',
    outerBorderGradient: 'from-[#0891b2] via-[#cffafe] to-[#0d9488]',
    innerSurfaceGradient: 'from-[#0c232b] via-[#081920] to-[#050f14]',
    headerGradient: 'from-[#0e7490] via-[#22d3ee] to-[#0f766e]',
    centralBandGradient: 'from-[#06181f] via-[#0e2d38] to-[#051015]',
    glowShadow: 'shadow-[0_22px_60px_-14px_rgba(34,211,238,0.5)]',
    accentText: 'text-cyan-300',
    badgeText: 'text-cyan-50',
    progressBarColor: 'from-teal-500 via-cyan-400 to-sky-200',
    crestPrimary: '#22d3ee',
    crestSecondary: '#0e7490',
    crestHighlight: '#ecfeff',
  },
  {
    id: 'DIAMANTE',
    name: 'Divisão Diamante',
    shortName: 'Diamante',
    minXp: 2100,
    maxXp: 3199,
    frameDescription: 'Moldura azul-safira prismática',
    outerBorderGradient: 'from-[#1d4ed8] via-[#bfdbfe] to-[#4f46e5]',
    innerSurfaceGradient: 'from-[#0e183a] via-[#091128] to-[#060a1a]',
    headerGradient: 'from-[#1e40af] via-[#3b82f6] to-[#3730a3]',
    centralBandGradient: 'from-[#080f26] via-[#16234f] to-[#070b1c]',
    glowShadow: 'shadow-[0_22px_65px_-14px_rgba(59,130,246,0.56)]',
    accentText: 'text-sky-300',
    badgeText: 'text-blue-50',
    progressBarColor: 'from-indigo-500 via-blue-400 to-sky-200',
    crestPrimary: '#60a5fa',
    crestSecondary: '#1e3a8a',
    crestHighlight: '#eff6ff',
  },
  {
    id: 'MESTRE_LDS',
    name: 'Divisão Mestre LDS',
    shortName: 'Mestre LDS',
    minXp: 3200,
    maxXp: null,
    frameDescription: 'Moldura roxo-real & ouro cósmico',
    outerBorderGradient: 'from-[#7e22ce] via-[#fde68a] to-[#581c87]',
    innerSurfaceGradient: 'from-[#1f0e33] via-[#130921] to-[#0a0513]',
    headerGradient: 'from-[#6b21a8] via-[#a855f7] to-[#b45309]',
    centralBandGradient: 'from-[#140823] via-[#2b124a] to-[#1a0d18]',
    glowShadow: 'shadow-[0_24px_70px_-14px_rgba(168,85,247,0.62)]',
    accentText: 'text-amber-300',
    badgeText: 'text-purple-50',
    progressBarColor: 'from-purple-500 via-fuchsia-400 to-amber-300',
    crestPrimary: '#fbbf24',
    crestSecondary: '#6b21a8',
    crestHighlight: '#fef3c7',
  },
];

export const XP_PER_CERTIFICATE = 150;
export const XP_PER_CONFIRMED_ATTENDANCE = 50;
export const XP_PER_PROFESSOR_CONCLUDED_EVENT = 150;
export const XP_PER_FEEDBACK = 25;
export const XP_PER_LEVEL = 120;

export function normalizeCategoryValue(raw?: string | null): CategoriaEvento | null {
  if (!raw) return null;
  const norm = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (norm === 'ensino') return 'Ensino';
  if (norm === 'pesquisa') return 'Pesquisa';
  if (norm === 'extensao') return 'Extensão';
  if (norm === 'workshop' || norm === 'workshops' || norm === 'minicurso') return 'Workshop';
  return null;
}

export function inferEventCategory(
  input?:
    | {
        categoria?: string | null;
        titulo?: string | null;
        atividadeTitulo?: string | null;
        descricao?: string | null;
      }
    | string
    | null
): CategoriaEvento {
  if (typeof input === 'string') {
    const direct = normalizeCategoryValue(input);
    if (direct) return direct;
  } else if (input?.categoria) {
    const direct = normalizeCategoryValue(input.categoria);
    if (direct) return direct;
  }

  const combined =
    typeof input === 'string'
      ? input
      : [input?.titulo, input?.atividadeTitulo, input?.descricao].filter(Boolean).join(' ');

  const norm = combined
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (
    norm.includes('workshop') ||
    norm.includes('minicurso') ||
    norm.includes('oficina') ||
    norm.includes('hands-on') ||
    norm.includes('pratico')
  ) {
    return 'Workshop';
  }
  if (
    norm.includes('pesquisa') ||
    norm.includes('cientif') ||
    norm.includes('simposio') ||
    norm.includes('artigo') ||
    norm.includes('mostra') ||
    norm.includes('poster')
  ) {
    return 'Pesquisa';
  }
  if (
    norm.includes('extens') ||
    norm.includes('lideranc') ||
    norm.includes('eagle') ||
    norm.includes('comunidade') ||
    norm.includes('inovacao') ||
    norm.includes('social')
  ) {
    return 'Extensão';
  }
  return 'Ensino';
}

export function inferPassportAxis(input?: {
  categoria?: string | null;
  tipo_evento?: string | null;
  titulo?: string | null;
  atividadeTitulo?: string | null;
  descricao?: string | null;
}): PassportAxisId {
  const combined = [
    input?.tipo_evento,
    input?.titulo,
    input?.atividadeTitulo,
    input?.descricao,
  ]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (
    combined.includes('gincana') ||
    combined.includes('competi') ||
    combined.includes('hackathon') ||
    combined.includes('maratona') ||
    combined.includes('torneio') ||
    combined.includes('inovac') ||
    combined.includes('ideathon')
  ) {
    return 'Inovacao';
  }

  if (
    combined.includes('simposio') ||
    combined.includes('mesa redonda') ||
    combined.includes('mesa-redonda') ||
    combined.includes('feira') ||
    combined.includes('exposi') ||
    combined.includes('mostra') ||
    combined.includes('congresso') ||
    combined.includes('semana da comput') ||
    combined.includes('encontro') ||
    combined.includes('e.a.g.l.e')
  ) {
    return 'Simposios';
  }

  const cat = inferEventCategory(input);
  if (cat === 'Workshop') return 'Workshop';
  if (cat === 'Pesquisa') return 'Pesquisa';
  if (cat === 'Extensão') return 'Extensao';
  return 'Ensino';
}

export function getDivisionForXp(xp: number): DivisionDefinition {
  for (let i = DIVISIONS.length - 1; i >= 0; i--) {
    if (xp >= DIVISIONS[i].minXp) {
      return DIVISIONS[i];
    }
  }
  return DIVISIONS[0];
}

function getNextDivision(current: DivisionDefinition): DivisionDefinition | null {
  const idx = DIVISIONS.findIndex((d) => d.id === current.id);
  if (idx >= 0 && idx < DIVISIONS.length - 1) {
    return DIVISIONS[idx + 1];
  }
  return null;
}

function doesCertificateBelongToUser(
  cert: Certificado,
  user: Pick<Usuario, 'id_usuario' | 'nome'> & { matricula?: string | null }
): boolean {
  if ((cert.status_aprovacao || 'APROVADO') !== 'APROVADO') return false;
  if (cert.id_usuario && cert.id_usuario === user.id_usuario) return true;
  if (
    !cert.id_usuario &&
    cert.participante_matricula &&
    user.matricula &&
    cert.participante_matricula.trim().toLowerCase() === user.matricula.trim().toLowerCase()
  ) {
    return true;
  }
  if (
    !cert.id_usuario &&
    cert.participante_nome &&
    user.nome &&
    cert.participante_nome.trim().toLowerCase() === user.nome.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

function doesCertificateBelongToEvent(cert: Certificado, evento: Evento): boolean {
  if ((cert.status_aprovacao || 'APROVADO') !== 'APROVADO') return false;
  if (cert.id_evento && cert.id_evento === evento.id_evento) return true;
  if (
    !cert.id_evento &&
    cert.evento_titulo &&
    evento.titulo &&
    cert.evento_titulo.trim().toLowerCase() === evento.titulo.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

function computeRawStatsForUser(
  user: Pick<Usuario, 'id_usuario' | 'nome' | 'perfil'> & { matricula?: string | null },
  certificados: Certificado[],
  inscricoes: Inscricao[],
  eventos: Evento[],
  feedbacks: EventoFeedback[] = []
) {
  const approvedCerts = certificados.filter(
    (c) => (c.status_aprovacao || 'APROVADO') === 'APROVADO'
  );
  const userCerts = approvedCerts.filter((c) => doesCertificateBelongToUser(c, user));
  const confirmedAttendances = inscricoes.filter(
    (i) => i.id_usuario === user.id_usuario && i.status === 'CONFIRMADA' && i.presente === true
  );
  const userFeedbacks = feedbacks.filter((f) => f.id_usuario === user.id_usuario);

  // Professors earn XP when they emit certificates for an event they proposed (concluding the event)
  const ownedEvents =
    user.perfil === 'PROFESSOR'
      ? eventos.filter((e) => e.id_organizador === user.id_usuario)
      : [];
  const concludedProposedEvents = ownedEvents.filter((ev) =>
    approvedCerts.some((c) => doesCertificateBelongToEvent(c, ev))
  );
  const professorEmittedCerts =
    user.perfil === 'PROFESSOR'
      ? approvedCerts.filter(
          (c) =>
            ownedEvents.some((ev) => doesCertificateBelongToEvent(c, ev)) ||
            (!c.id_evento &&
              c.organizador_nome &&
              user.nome &&
              c.organizador_nome.trim().toLowerCase() === user.nome.trim().toLowerCase())
        )
      : [];

  const distinctCertIds = new Set<number>();
  userCerts.forEach((c) => distinctCertIds.add(c.id_certificado));
  professorEmittedCerts.forEach((c) => distinctCertIds.add(c.id_certificado));

  const certificadosLiberados = distinctCertIds.size;
  const xpFromCertificates =
    userCerts.length * XP_PER_CERTIFICATE +
    concludedProposedEvents.length * XP_PER_PROFESSOR_CONCLUDED_EVENT;
  const xpFromAttendance = confirmedAttendances.length * XP_PER_CONFIRMED_ATTENDANCE;
  const xpFromFeedback = userFeedbacks.length * XP_PER_FEEDBACK;
  const xpTotal = xpFromCertificates + xpFromAttendance + xpFromFeedback;

  // Deduplicate completed events from participant certificates, confirmed attendance, and professor concluded events
  const completedKeys = new Set<string>();
  userCerts.forEach((c) => {
    if (c.id_evento) {
      completedKeys.add(`id:${c.id_evento}`);
    } else if (c.evento_titulo) {
      completedKeys.add(`title:${c.evento_titulo.trim().toLowerCase()}`);
    } else {
      completedKeys.add(`cert:${c.id_certificado}`);
    }
  });
  confirmedAttendances.forEach((i) => {
    if (i.evento_id) {
      completedKeys.add(`id:${i.evento_id}`);
    } else if (i.evento_titulo) {
      completedKeys.add(`title:${i.evento_titulo.trim().toLowerCase()}`);
    } else {
      completedKeys.add(`insc:${i.id_inscricao}`);
    }
  });
  concludedProposedEvents.forEach((ev) => {
    completedKeys.add(`id:${ev.id_evento}`);
  });

  const eventosConcluidos = completedKeys.size;

  const certHours = userCerts.reduce((acc, c) => acc + (c.carga_horaria || 20), 0);
  const participantEventKeys = new Set<string>();
  userCerts.forEach((c) => {
    if (c.id_evento) participantEventKeys.add(`id:${c.id_evento}`);
    else if (c.evento_titulo) participantEventKeys.add(`title:${c.evento_titulo.trim().toLowerCase()}`);
  });
  const professorOnlyConcludedCount = concludedProposedEvents.filter(
    (ev) =>
      !participantEventKeys.has(`id:${ev.id_evento}`) &&
      !participantEventKeys.has(`title:${ev.titulo.trim().toLowerCase()}`)
  ).length;
  const attendanceOnlyBonusHours =
    confirmedAttendances.length > userCerts.length
      ? (confirmedAttendances.length - userCerts.length) * 4
      : 0;
  const horasComplementares =
    certHours + attendanceOnlyBonusHours + professorOnlyConcludedCount * 20;

  // Track breakdown across Ensino, Pesquisa, Extensão, Workshop
  const hoursByCategory: Record<CategoriaEvento, number> = {
    Ensino: 0,
    Pesquisa: 0,
    Extensão: 0,
    Workshop: 0,
  };
  const countByCategory: Record<CategoriaEvento, number> = {
    Ensino: 0,
    Pesquisa: 0,
    Extensão: 0,
    Workshop: 0,
  };
  const stampEvidence: Partial<
    Record<PassportAxisId, { eventTitle: string; stampedAt: string; horas: number }>
  > = {};

  const resolveEventForCert = (c: Certificado) =>
    eventos.find(
      (ev) =>
        (c.id_evento && ev.id_evento === c.id_evento) ||
        (c.evento_titulo &&
          ev.titulo.trim().toLowerCase() === c.evento_titulo.trim().toLowerCase())
    );

  userCerts.forEach((c) => {
    const matchedEv = resolveEventForCert(c);
    const cat = inferEventCategory({
      categoria: matchedEv?.categoria,
      titulo: c.evento_titulo || matchedEv?.titulo,
      atividadeTitulo: c.atividade_titulo,
      descricao: matchedEv?.descricao,
    });
    const axis = inferPassportAxis({
      categoria: matchedEv?.categoria,
      tipo_evento: matchedEv?.tipo_evento,
      titulo: c.evento_titulo || matchedEv?.titulo,
      atividadeTitulo: c.atividade_titulo,
      descricao: matchedEv?.descricao,
    });
    const h = c.carga_horaria || matchedEv?.carga_horaria || 20;
    hoursByCategory[cat] += h;
    countByCategory[cat] += 1;
    if (!stampEvidence[axis]) {
      stampEvidence[axis] = {
        eventTitle: c.evento_titulo || matchedEv?.titulo || 'Evento Certificado IFCE',
        stampedAt: c.data_evento || new Date(c.data_emissao).toLocaleDateString('pt-BR'),
        horas: h,
      };
    }
  });

  // Uncertified confirmed attendances contribute 4h and also stamp the passport
  let remainingAttendanceBonusSlots = Math.max(0, confirmedAttendances.length - userCerts.length);
  confirmedAttendances.forEach((insc) => {
    const matchedEv = eventos.find(
      (ev) =>
        (insc.evento_id && ev.id_evento === insc.evento_id) ||
        (insc.evento_titulo &&
          ev.titulo.trim().toLowerCase() === insc.evento_titulo.trim().toLowerCase())
    );
    const cat = inferEventCategory({
      categoria: matchedEv?.categoria,
      titulo: insc.evento_titulo || matchedEv?.titulo,
      atividadeTitulo: insc.atividade_titulo,
      descricao: matchedEv?.descricao,
    });
    const axis = inferPassportAxis({
      categoria: matchedEv?.categoria,
      tipo_evento: matchedEv?.tipo_evento,
      titulo: insc.evento_titulo || matchedEv?.titulo,
      atividadeTitulo: insc.atividade_titulo,
      descricao: matchedEv?.descricao,
    });

    const alreadyCertified =
      (insc.evento_id && participantEventKeys.has(`id:${insc.evento_id}`)) ||
      (insc.evento_titulo &&
        participantEventKeys.has(`title:${insc.evento_titulo.trim().toLowerCase()}`));

    if (!alreadyCertified) {
      if (remainingAttendanceBonusSlots > 0) {
        hoursByCategory[cat] += 4;
        remainingAttendanceBonusSlots -= 1;
      }
      countByCategory[cat] += 1;
    }

    if (!stampEvidence[axis]) {
      stampEvidence[axis] = {
        eventTitle: insc.evento_titulo || matchedEv?.titulo || 'Participação Confirmada',
        stampedAt:
          insc.frequencia_registrada_em
            ? new Date(insc.frequencia_registrada_em).toLocaleDateString('pt-BR')
            : insc.evento_data || 'Presente',
        horas: matchedEv?.carga_horaria || 4,
      };
    }
  });

  concludedProposedEvents.forEach((ev) => {
    const alreadyCounted =
      participantEventKeys.has(`id:${ev.id_evento}`) ||
      participantEventKeys.has(`title:${ev.titulo.trim().toLowerCase()}`);
    if (alreadyCounted) return;
    const cat = inferEventCategory(ev);
    const axis = inferPassportAxis(ev);
    const h = ev.carga_horaria || 20;
    hoursByCategory[cat] += h;
    countByCategory[cat] += 1;
    if (!stampEvidence[axis]) {
      stampEvidence[axis] = {
        eventTitle: ev.titulo,
        stampedAt: ev.data_formatada || 'Organização concluída',
        horas: h,
      };
    }
  });

  const categoryHours: CategoryProgressItem[] = ACADEMIC_CATEGORIES.map((cat) => {
    const targetHours = CATEGORY_TARGETS[cat];
    const completedHours = hoursByCategory[cat];
    const missingHours = Math.max(0, targetHours - completedHours);
    const percent = Math.min(100, Math.round((completedHours / targetHours) * 100));
    return {
      categoria: cat,
      label: CATEGORY_META[cat].label,
      completedHours,
      targetHours,
      missingHours,
      percent,
      eventsCount: countByCategory[cat],
    };
  });

  const stamps: PassportStamp[] = PASSPORT_AXES.map((axis) => {
    const ev = stampEvidence[axis];
    const meta = PASSPORT_AXIS_META[axis];
    return {
      axis,
      categoria: meta.categoria,
      label: meta.label,
      title: meta.stampTitle,
      subtitle: meta.stampSubtitle,
      stamped: Boolean(ev),
      eventTitle: ev?.eventTitle,
      stampedAt: ev?.stampedAt,
      horas: ev?.horas || 0,
    };
  });

  const completedPassportCount = stamps.filter((s) => s.stamped).length;
  const passport: AcademicPassportSummary = {
    stamps,
    completedCount: completedPassportCount,
    totalCount: PASSPORT_AXES.length,
    isJourneyComplete: completedPassportCount === PASSPORT_AXES.length,
    totalHoras: horasComplementares,
  };

  // Academic badges across 3 tracks
  const distinctCategoriesEngaged = ACADEMIC_CATEGORIES.filter(
    (c) => countByCategory[c] > 0
  ).length;
  const feedbackWithCommentsCount = userFeedbacks.filter(
    (f) => f.comentario && f.comentario.trim().length > 0
  ).length;
  const researchEventsCount = countByCategory.Pesquisa;
  const researchHoursCount = hoursByCategory.Pesquisa;

  const badges: AcademicBadge[] = [
    {
      id: 'iniciacao_cientifica',
      track: 'Eixo Científico',
      title: 'Iniciação Científica',
      description: 'Participou com êxito de um evento do eixo Pesquisa.',
      criterion: '1 evento de Pesquisa concluído',
      unlocked: researchEventsCount >= 1,
      current: Math.min(1, researchEventsCount),
      target: 1,
      iconKey: 'flask',
    },
    {
      id: 'pesquisador_ativo',
      track: 'Eixo Científico',
      title: 'Pesquisador Ativo',
      description: 'Consolidou carga horária expressiva em pesquisa científica.',
      criterion: '20h no eixo Pesquisa',
      unlocked: researchHoursCount >= 20,
      current: Math.min(20, researchHoursCount),
      target: 20,
      iconKey: 'microscope',
    },
    {
      id: 'mestre_simposio',
      track: 'Eixo Científico',
      title: 'Mestre do Simpósio',
      description: 'Colecionou múltiplos certificados homologados no IFCE.',
      criterion: '3 certificados aprovados',
      unlocked: certificadosLiberados >= 3,
      current: Math.min(3, certificadosLiberados),
      target: 3,
      iconKey: 'award',
    },
    {
      id: 'explorador_ifce',
      track: 'Engajamento',
      title: 'Explorador IFCE',
      description: 'Explorou múltiplas áreas da jornada acadêmica institucional.',
      criterion: '2 categorias distintas concluídas',
      unlocked: distinctCategoriesEngaged >= 2,
      current: Math.min(2, distinctCategoriesEngaged),
      target: 2,
      iconKey: 'compass',
    },
    {
      id: 'maratonista_eventos',
      track: 'Engajamento',
      title: 'Maratonista de Eventos',
      description: 'Presença constante e alto índice de conclusão em eventos.',
      criterion: '3 eventos concluídos',
      unlocked: eventosConcluidos >= 3,
      current: Math.min(3, eventosConcluidos),
      target: 3,
      iconKey: 'flame',
    },
    {
      id: 'colecionador_saberes',
      track: 'Engajamento',
      title: 'Colecionador de Saberes',
      description: 'Atingiu marco avançado de horas complementares verificadas.',
      criterion: '60h complementares totais',
      unlocked: horasComplementares >= 60,
      current: Math.min(60, horasComplementares),
      target: 60,
      iconKey: 'book',
    },
    {
      id: 'pontualidade_exemplar',
      track: 'Pontualidade & Feedback',
      title: 'Pontualidade Exemplar',
      description: 'Teve frequência validada ou check-in confirmado em eventos.',
      criterion: '1+ presença ou check-in confirmado',
      unlocked: confirmedAttendances.length >= 1 || userFeedbacks.length >= 1,
      current: Math.min(1, confirmedAttendances.length + userFeedbacks.length),
      target: 1,
      iconKey: 'clock',
    },
    {
      id: 'voz_ativa',
      track: 'Pontualidade & Feedback',
      title: 'Voz Ativa',
      description: 'Contribuiu com avaliação oficial pós-evento (+25 XP bônus).',
      criterion: '1 avaliação enviada',
      unlocked: userFeedbacks.length >= 1,
      current: Math.min(1, userFeedbacks.length),
      target: 1,
      iconKey: 'star',
    },
    {
      id: 'critico_construtivo',
      track: 'Pontualidade & Feedback',
      title: 'Crítico Construtivo',
      description: 'Ajudou a aprimorar a qualidade acadêmica com feedback detalhado.',
      criterion: '3 avaliações com comentário',
      unlocked: feedbackWithCommentsCount >= 3,
      current: Math.min(3, feedbackWithCommentsCount),
      target: 3,
      iconKey: 'message',
    },
  ];

  // Consecutive attendance/certification streak across chronological user inscriptions
  const userInscriptions = inscricoes
    .filter((i) => i.id_usuario === user.id_usuario && i.status === 'CONFIRMADA')
    .sort((a, b) => a.id_inscricao - b.id_inscricao);

  let streak = 0;
  for (let idx = userInscriptions.length - 1; idx >= 0; idx--) {
    const insc = userInscriptions[idx];
    if (insc.presente === true) {
      streak += 1;
    } else if (insc.presente === false) {
      break;
    }
  }
  if (streak === 0 && eventosConcluidos > 0) {
    streak = eventosConcluidos;
  }

  const badgeFamilies = buildBadgeFamilies({
    certificadosLiberados,
    eventosConcluidos,
    attendanceAndStreak: Math.max(confirmedAttendances.length, streak),
    horasComplementares,
    xpTotal,
    scienceAndExtensionCount: countByCategory.Pesquisa + countByCategory['Extensão'],
    feedbackCount: userFeedbacks.length,
  });

  return {
    xpTotal,
    xpFromCertificates,
    xpFromAttendance,
    xpFromFeedback,
    feedbackCount: userFeedbacks.length,
    eventosConcluidos,
    certificadosLiberados,
    horasComplementares,
    streak,
    categoryHours,
    badges,
    badgeFamilies,
    passport,
  };
}

export const ROMAN_RANKS: Array<'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII' | 'VIII'> = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
];

function buildBadgeFamilies(metrics: {
  certificadosLiberados: number;
  eventosConcluidos: number;
  attendanceAndStreak: number;
  horasComplementares: number;
  xpTotal: number;
  scienceAndExtensionCount: number;
  feedbackCount: number;
}): BadgeFamily[] {
  const configs: Array<{
    id: BadgeFamilyId;
    name: string;
    title: string;
    description: string;
    unitLabel: string;
    shape: BadgeShape;
    emblemType: BadgeEmblemType;
    currentValue: number;
    thresholds: number[];
    formatReq: (t: number) => string;
  }> = [
    {
      id: 'cirurgico',
      name: 'CIRÚRGICO',
      title: 'Cirúrgico',
      description: 'Precisão e conclusão oficial através de certificados homologados.',
      unitLabel: 'certificados',
      shape: 'hexagon',
      emblemType: 'quill',
      currentValue: metrics.certificadosLiberados,
      thresholds: [1, 2, 3, 5, 7, 10, 14, 20],
      formatReq: (t) => `${t} ${t === 1 ? 'certificado' : 'certificados'}`,
    },
    {
      id: 'destruidor',
      name: 'MARATONISTA',
      title: 'Maratonista',
      description: 'Concluiu múltiplos eventos científicos e jornadas acadêmicas no IFCE.',
      unitLabel: 'eventos',
      shape: 'hexagon',
      emblemType: 'torch',
      currentValue: metrics.eventosConcluidos,
      thresholds: [1, 2, 3, 5, 8, 12, 16, 24],
      formatReq: (t) => `${t} ${t === 1 ? 'evento' : 'eventos'}`,
    },
    {
      id: 'disciplinado',
      name: 'DISCIPLINADO',
      title: 'Disciplinado',
      description: 'Constância exemplar em presenças validadas e sequência ativa.',
      unitLabel: 'presenças',
      shape: 'square',
      emblemType: 'helmet_cap',
      currentValue: metrics.attendanceAndStreak,
      thresholds: [1, 2, 3, 5, 8, 11, 15, 20],
      formatReq: (t) => `${t} ${t === 1 ? 'presença' : 'presenças'}`,
    },
    {
      id: 'enciclopedico',
      name: 'ENCICLOPÉDICO',
      title: 'Enciclopédico',
      description: 'Acúmulo progressivo de horas complementares certificadas.',
      unitLabel: 'horas',
      shape: 'circle',
      emblemType: 'book',
      currentValue: metrics.horasComplementares,
      thresholds: [4, 12, 24, 40, 60, 90, 120, 160],
      formatReq: (t) => `${t}h acumuladas`,
    },
    {
      id: 'implacavel',
      name: 'IMPLACÁVEL',
      title: 'Implacável',
      description: 'Ascensão contínua de experiência (XP) na jornada institucional.',
      unitLabel: 'XP',
      shape: 'circle',
      emblemType: 'spartan',
      currentValue: metrics.xpTotal,
      thresholds: [150, 350, 700, 1300, 2100, 3200, 4500, 6000],
      formatReq: (t) => `${t.toLocaleString('pt-BR')} XP`,
    },
    {
      id: 'pesquisador',
      name: 'PESQUISADOR',
      title: 'Pesquisador',
      description: 'Atuação destacada nos eixos de Pesquisa científica e Extensão.',
      unitLabel: 'participações',
      shape: 'hexagon',
      emblemType: 'atom',
      currentValue: metrics.scienceAndExtensionCount,
      thresholds: [1, 2, 3, 5, 7, 9, 12, 16],
      formatReq: (t) => `${t} ${t === 1 ? 'evento' : 'eventos'} P&E`,
    },
    {
      id: 'voz_ativa',
      name: 'VOZ ATIVA',
      title: 'Voz Ativa',
      description: 'Participação ativa com check-ins e avaliações pós-evento.',
      unitLabel: 'avaliações',
      shape: 'square',
      emblemType: 'star_seal',
      currentValue: metrics.feedbackCount,
      thresholds: [1, 2, 3, 5, 7, 10, 13, 18],
      formatReq: (t) => `${t} ${t === 1 ? 'avaliação' : 'avaliações'}`,
    },
  ];

  return configs.map((cfg) => {
    const ranks: BadgeRankTier[] = cfg.thresholds.map((threshold, idx) => ({
      rank: idx + 1,
      roman: ROMAN_RANKS[idx],
      threshold,
      unlocked: cfg.currentValue >= threshold,
      requirementLabel: cfg.formatReq(threshold),
    }));

    const unlockedRank = ranks.reduce((max, tier) => (tier.unlocked ? tier.rank : max), 0);
    const nextTier = ranks.find((r) => !r.unlocked) || null;
    const prevThreshold = unlockedRank > 0 ? ranks[unlockedRank - 1].threshold : 0;
    const nextTarget = nextTier ? nextTier.threshold : null;
    const progressToNextPercent = nextTarget
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((cfg.currentValue - prevThreshold) / Math.max(1, nextTarget - prevThreshold)) * 100
            )
          )
        )
      : 100;

    return {
      id: cfg.id,
      name: cfg.name,
      title: cfg.title,
      description: cfg.description,
      unitLabel: cfg.unitLabel,
      shape: cfg.shape,
      emblemType: cfg.emblemType,
      currentValue: cfg.currentValue,
      unlockedRank,
      nextTarget,
      progressToNextPercent,
      ranks,
    };
  });
}

export function resolveCardBadgeSlots(
  cardBadges: string[] | null | undefined,
  badgeFamilies: BadgeFamily[]
): { slots: CardBadgeSlot[]; hasCustomCardBadges: boolean } {
  const MAX_SLOTS = 5;
  const familyMap = new Map<string, BadgeFamily>(badgeFamilies.map((f) => [f.id, f]));

  const validPinnedIds: BadgeFamilyId[] = [];
  if (Array.isArray(cardBadges)) {
    for (const rawId of cardBadges) {
      if (typeof rawId !== 'string') continue;
      const fam = familyMap.get(rawId);
      if (fam && !validPinnedIds.includes(fam.id)) {
        validPinnedIds.push(fam.id);
        if (validPinnedIds.length >= MAX_SLOTS) break;
      }
    }
  }

  const hasCustomCardBadges = validPinnedIds.length > 0;
  const slots: CardBadgeSlot[] = [];

  if (hasCustomCardBadges) {
    // 1. Place explicitly chosen badge families first (only upgrade in-place or change on manual swap)
    for (const pinnedId of validPinnedIds) {
      const fam = familyMap.get(pinnedId)!;
      slots.push({
        slotIndex: slots.length,
        family: fam,
        displayRank: fam.unlockedRank,
        isPinned: true,
      });
    }

    // 2. If user pinned fewer than 5 slots, auto-fill remaining open slots with latest unlocked unpinned badges
    if (slots.length < MAX_SLOTS) {
      const unpinnedUnlocked = badgeFamilies
        .filter((f) => !validPinnedIds.includes(f.id) && f.unlockedRank > 0)
        .sort((a, b) => {
          if (b.unlockedRank !== a.unlockedRank) return b.unlockedRank - a.unlockedRank;
          return b.progressToNextPercent - a.progressToNextPercent;
        });

      for (const fam of unpinnedUnlocked) {
        if (slots.length >= MAX_SLOTS) break;
        slots.push({
          slotIndex: slots.length,
          family: fam,
          displayRank: fam.unlockedRank,
          isPinned: false,
        });
      }
    }
  } else {
    // Automatic mode: always display up to 5 most updated unlocked badges (highest rank / closest progress)
    const unlockedSorted = badgeFamilies
      .filter((f) => f.unlockedRank > 0)
      .sort((a, b) => {
        if (b.unlockedRank !== a.unlockedRank) return b.unlockedRank - a.unlockedRank;
        return b.progressToNextPercent - a.progressToNextPercent;
      })
      .slice(0, MAX_SLOTS);

    for (const fam of unlockedSorted) {
      slots.push({
        slotIndex: slots.length,
        family: fam,
        displayRank: fam.unlockedRank,
        isPinned: false,
      });
    }
  }

  while (slots.length < MAX_SLOTS) {
    slots.push({
      slotIndex: slots.length,
      family: null,
      displayRank: 0,
      isPinned: false,
    });
  }

  return { slots, hasCustomCardBadges };
}

function buildInsignias(
  user: Pick<Usuario, 'perfil'>,
  xpTotal: number,
  certificadosLiberados: number,
  eventosConcluidos: number,
  horasComplementares: number
): [InsigniaItem, InsigniaItem] {
  let primary: InsigniaItem;
  if (xpTotal >= 3200) {
    primary = {
      title: 'Mestre Científico',
      subtitle: 'Elite Projeto-LDS',
      tier: 'violet',
    };
  } else if (xpTotal >= 2100) {
    primary = {
      title: 'Pesquisador Diamante',
      subtitle: 'Alta Excelência',
      tier: 'sky',
    };
  } else if (xpTotal >= 1300) {
    primary = {
      title: 'Acadêmico Platina',
      subtitle: 'Eixo Consolidado',
      tier: 'sky',
    };
  } else if (xpTotal >= 700) {
    primary = {
      title: 'Explorador Ouro',
      subtitle: 'Domínio Científico',
      tier: 'amber',
    };
  } else if (xpTotal >= 300) {
    primary = {
      title: 'Explorador Acadêmico II',
      subtitle: 'Avanço em Extensão',
      tier: 'emerald',
    };
  } else {
    primary = {
      title: 'Explorador Acadêmico I',
      subtitle: 'Início no IFCE',
      tier: 'emerald',
    };
  }

  let secondary: InsigniaItem;
  if (user.perfil === 'PROFESSOR') {
    secondary = {
      title: 'Docente Organizador',
      subtitle: 'Coordenação IFCE',
      tier: 'amber',
    };
  } else if (user.perfil === 'ADMINISTRADOR') {
    secondary = {
      title: 'Guardião Institucional',
      subtitle: 'Gestão Iventus',
      tier: 'violet',
    };
  } else if (certificadosLiberados >= 5) {
    secondary = {
      title: 'Colecionador de Saberes',
      subtitle: `${certificadosLiberados} Certificados`,
      tier: 'amber',
    };
  } else if (eventosConcluidos >= 2 || horasComplementares >= 40) {
    secondary = {
      title: 'Participante Assíduo',
      subtitle: `${horasComplementares}h Acumuladas`,
      tier: 'emerald',
    };
  } else if (certificadosLiberados >= 1 || eventosConcluidos >= 1) {
    secondary = {
      title: 'Primeira Conquista',
      subtitle: 'Presença Validada',
      tier: 'amber',
    };
  } else {
    secondary = {
      title: 'Participante Assíduo',
      subtitle: 'Pronto para Eventos',
      tier: 'sky',
    };
  }

  return [primary, secondary];
}

export function calculateUserGamification(
  user: Pick<Usuario, 'id_usuario' | 'nome' | 'perfil'> & { card_badges?: string[] | null },
  certificados: Certificado[],
  inscricoes: Inscricao[],
  eventos: Evento[],
  feedbacks: EventoFeedback[] = []
): GamificationSummary {
  const stats = computeRawStatsForUser(user, certificados, inscricoes, eventos, feedbacks);
  const division = getDivisionForXp(stats.xpTotal);
  const nextDivision = getNextDivision(division);
  const level = Math.floor(stats.xpTotal / XP_PER_LEVEL) + 1;
  const xpInLevel = stats.xpTotal % XP_PER_LEVEL;
  const levelProgressPercent = Math.round((xpInLevel / XP_PER_LEVEL) * 100);

  let progressPercent = 100;
  let xpToNextDivision = 0;
  if (nextDivision) {
    const span = nextDivision.minXp - division.minXp;
    const gained = stats.xpTotal - division.minXp;
    progressPercent = Math.max(0, Math.min(100, Math.round((gained / span) * 100)));
    xpToNextDivision = Math.max(0, nextDivision.minXp - stats.xpTotal);
  }

  const insignias = buildInsignias(
    user,
    stats.xpTotal,
    stats.certificadosLiberados,
    stats.eventosConcluidos,
    stats.horasComplementares
  );

  const { slots: cardBadgeSlots, hasCustomCardBadges } = resolveCardBadgeSlots(
    user.card_badges,
    stats.badgeFamilies
  );

  return {
    ...stats,
    level,
    xpInLevel,
    xpPerLevel: XP_PER_LEVEL,
    levelProgressPercent,
    division,
    nextDivision,
    progressPercent,
    xpToNextDivision,
    insignias,
    cardBadgeSlots,
    hasCustomCardBadges,
  };
}
