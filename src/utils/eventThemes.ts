import {
  BookOpen,
  Compass,
  Landmark,
  Mic,
  Trophy,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { CategoriaEvento, TipoEvento } from '../types/index.js';

export const EVENT_TYPES: TipoEvento[] = [
  'Palestra',
  'Oficina / Workshop',
  'Gincana / Competição',
  'Minicurso',
  'Simpósio / Mesa Redonda',
  'Feira / Exposição',
];

export interface EventThemeConfig {
  tipo: TipoEvento;
  shortLabel: string;
  subtitle: string;
  icon: LucideIcon;
  topAccentGradient: string;
  cardTintClass: string;
  cardHoverBorderClass: string;
  badgeClass: string;
  bannerBadgeClass: string;
  iconBoxClass: string;
  progressBarGradient: string;
  titleHoverClass: string;
  ctaButtonClass: string;
  canvasColors: {
    bgStart: string;
    bgMid: string;
    bgEnd: string;
    accent: string;
    accentSoft: string;
    glow: string;
  };
}

export const EVENT_THEMES: Record<TipoEvento, EventThemeConfig> = {
  Palestra: {
    tipo: 'Palestra',
    shortLabel: 'Palestra',
    subtitle: 'Talks, conferências e painéis inspiradores',
    icon: Mic,
    topAccentGradient: 'from-sky-400 via-blue-500 to-indigo-500',
    cardTintClass:
      'bg-gradient-to-b from-sky-50/55 via-white/85 to-white/90 dark:from-sky-950/25 dark:via-slate-900/80 dark:to-slate-900/85',
    cardHoverBorderClass:
      'hover:border-sky-400/60 dark:hover:border-sky-400/45 hover:shadow-sky-900/[0.09]',
    badgeClass:
      'bg-sky-50/90 dark:bg-sky-950/75 text-sky-800 dark:text-sky-200 border-sky-200/80 dark:border-sky-700/60',
    bannerBadgeClass:
      'bg-sky-950/75 text-sky-100 border-sky-400/40 backdrop-blur-md',
    iconBoxClass:
      'bg-sky-100/90 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-700/50',
    progressBarGradient: 'from-sky-500 to-blue-600',
    titleHoverClass: 'group-hover:text-sky-700 dark:group-hover:text-sky-300',
    ctaButtonClass:
      'bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 shadow-sky-600/20',
    canvasColors: {
      bgStart: '#082f49',
      bgMid: '#0f172a',
      bgEnd: '#1e1b4b',
      accent: '#38bdf8',
      accentSoft: 'rgba(56, 189, 248, 0.22)',
      glow: 'rgba(59, 130, 246, 0.36)',
    },
  },
  'Oficina / Workshop': {
    tipo: 'Oficina / Workshop',
    shortLabel: 'Oficina / Workshop',
    subtitle: 'Prática mão na massa, prototipagem e código',
    icon: Wrench,
    topAccentGradient: 'from-amber-400 via-orange-500 to-rose-500',
    cardTintClass:
      'bg-gradient-to-b from-amber-50/55 via-white/85 to-white/90 dark:from-amber-950/25 dark:via-slate-900/80 dark:to-slate-900/85',
    cardHoverBorderClass:
      'hover:border-amber-400/60 dark:hover:border-amber-400/45 hover:shadow-amber-900/[0.09]',
    badgeClass:
      'bg-amber-50/90 dark:bg-amber-950/75 text-amber-800 dark:text-amber-200 border-amber-200/80 dark:border-amber-700/60',
    bannerBadgeClass:
      'bg-amber-950/75 text-amber-100 border-amber-400/40 backdrop-blur-md',
    iconBoxClass:
      'bg-amber-100/90 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-700/50',
    progressBarGradient: 'from-amber-500 to-orange-500',
    titleHoverClass: 'group-hover:text-amber-700 dark:group-hover:text-amber-300',
    ctaButtonClass:
      'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-amber-600/20',
    canvasColors: {
      bgStart: '#451a03',
      bgMid: '#1c1917',
      bgEnd: '#431407',
      accent: '#fbbf24',
      accentSoft: 'rgba(251, 191, 36, 0.22)',
      glow: 'rgba(249, 115, 22, 0.35)',
    },
  },
  'Gincana / Competição': {
    tipo: 'Gincana / Competição',
    shortLabel: 'Gincana / Competição',
    subtitle: 'Hackathons, maratonas e desafios em equipe',
    icon: Trophy,
    topAccentGradient: 'from-rose-400 via-pink-500 to-fuchsia-500',
    cardTintClass:
      'bg-gradient-to-b from-rose-50/55 via-white/85 to-white/90 dark:from-rose-950/25 dark:via-slate-900/80 dark:to-slate-900/85',
    cardHoverBorderClass:
      'hover:border-rose-400/60 dark:hover:border-rose-400/45 hover:shadow-rose-900/[0.09]',
    badgeClass:
      'bg-rose-50/90 dark:bg-rose-950/75 text-rose-800 dark:text-rose-200 border-rose-200/80 dark:border-rose-700/60',
    bannerBadgeClass:
      'bg-rose-950/75 text-rose-100 border-rose-400/40 backdrop-blur-md',
    iconBoxClass:
      'bg-rose-100/90 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-700/50',
    progressBarGradient: 'from-rose-500 to-fuchsia-500',
    titleHoverClass: 'group-hover:text-rose-700 dark:group-hover:text-rose-300',
    ctaButtonClass:
      'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 shadow-rose-600/20',
    canvasColors: {
      bgStart: '#4c0519',
      bgMid: '#1e1b4b',
      bgEnd: '#4a044e',
      accent: '#fb7185',
      accentSoft: 'rgba(251, 113, 133, 0.22)',
      glow: 'rgba(236, 72, 153, 0.36)',
    },
  },
  Minicurso: {
    tipo: 'Minicurso',
    shortLabel: 'Minicurso',
    subtitle: 'Formação técnica intensiva e certificada',
    icon: BookOpen,
    topAccentGradient: 'from-emerald-400 via-teal-500 to-cyan-500',
    cardTintClass:
      'bg-gradient-to-b from-emerald-50/55 via-white/85 to-white/90 dark:from-emerald-950/25 dark:via-slate-900/80 dark:to-slate-900/85',
    cardHoverBorderClass:
      'hover:border-emerald-400/60 dark:hover:border-emerald-400/45 hover:shadow-emerald-900/[0.09]',
    badgeClass:
      'bg-emerald-50/90 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-200 border-emerald-200/80 dark:border-emerald-700/60',
    bannerBadgeClass:
      'bg-emerald-950/75 text-emerald-100 border-emerald-400/40 backdrop-blur-md',
    iconBoxClass:
      'bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-700/50',
    progressBarGradient: 'from-emerald-500 to-teal-500',
    titleHoverClass: 'group-hover:text-emerald-700 dark:group-hover:text-emerald-300',
    ctaButtonClass:
      'bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-500 shadow-emerald-600/20',
    canvasColors: {
      bgStart: '#022c22',
      bgMid: '#0f172a',
      bgEnd: '#083344',
      accent: '#34d399',
      accentSoft: 'rgba(52, 211, 153, 0.22)',
      glow: 'rgba(16, 185, 129, 0.38)',
    },
  },
  'Simpósio / Mesa Redonda': {
    tipo: 'Simpósio / Mesa Redonda',
    shortLabel: 'Simpósio / Mesa',
    subtitle: 'Debates científicos, colóquios e semanas acadêmicas',
    icon: Landmark,
    topAccentGradient: 'from-violet-400 via-purple-500 to-indigo-500',
    cardTintClass:
      'bg-gradient-to-b from-violet-50/55 via-white/85 to-white/90 dark:from-violet-950/25 dark:via-slate-900/80 dark:to-slate-900/85',
    cardHoverBorderClass:
      'hover:border-violet-400/60 dark:hover:border-violet-400/45 hover:shadow-violet-900/[0.09]',
    badgeClass:
      'bg-violet-50/90 dark:bg-violet-950/75 text-violet-800 dark:text-violet-200 border-violet-200/80 dark:border-violet-700/60',
    bannerBadgeClass:
      'bg-violet-950/75 text-violet-100 border-violet-400/40 backdrop-blur-md',
    iconBoxClass:
      'bg-violet-100/90 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 border-violet-200/70 dark:border-violet-700/50',
    progressBarGradient: 'from-violet-500 to-indigo-500',
    titleHoverClass: 'group-hover:text-violet-700 dark:group-hover:text-violet-300',
    ctaButtonClass:
      'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-violet-600/20',
    canvasColors: {
      bgStart: '#2e1065',
      bgMid: '#0f172a',
      bgEnd: '#1e1b4b',
      accent: '#a78bfa',
      accentSoft: 'rgba(167, 139, 250, 0.22)',
      glow: 'rgba(139, 92, 246, 0.36)',
    },
  },
  'Feira / Exposição': {
    tipo: 'Feira / Exposição',
    shortLabel: 'Feira / Exposição',
    subtitle: 'Mostras científicas, protótipos e estandes',
    icon: Compass,
    topAccentGradient: 'from-teal-400 via-cyan-500 to-sky-500',
    cardTintClass:
      'bg-gradient-to-b from-teal-50/55 via-white/85 to-white/90 dark:from-teal-950/25 dark:via-slate-900/80 dark:to-slate-900/85',
    cardHoverBorderClass:
      'hover:border-teal-400/60 dark:hover:border-teal-400/45 hover:shadow-teal-900/[0.09]',
    badgeClass:
      'bg-teal-50/90 dark:bg-teal-950/75 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-700/60',
    bannerBadgeClass:
      'bg-teal-950/75 text-teal-100 border-teal-400/40 backdrop-blur-md',
    iconBoxClass:
      'bg-teal-100/90 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 border-teal-200/70 dark:border-teal-700/50',
    progressBarGradient: 'from-teal-500 to-cyan-500',
    titleHoverClass: 'group-hover:text-teal-700 dark:group-hover:text-teal-300',
    ctaButtonClass:
      'bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 shadow-teal-600/20',
    canvasColors: {
      bgStart: '#042f2e',
      bgMid: '#0f172a',
      bgEnd: '#0c4a6e',
      accent: '#2dd4bf',
      accentSoft: 'rgba(45, 212, 191, 0.22)',
      glow: 'rgba(20, 184, 166, 0.36)',
    },
  },
};

function normalizeTypeString(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeEventTypeValue(raw?: unknown): TipoEvento | null {
  if (typeof raw !== 'string') return null;
  const clean = normalizeTypeString(raw);
  if (!clean) return null;

  if (clean.includes('gincana') || clean.includes('competi') || clean.includes('hackathon') || clean.includes('maratona')) {
    return 'Gincana / Competição';
  }
  if (clean.includes('oficina') || clean.includes('workshop')) {
    return 'Oficina / Workshop';
  }
  if (clean.includes('minicurso')) {
    return 'Minicurso';
  }
  if (clean.includes('simposio') || clean.includes('mesa')) {
    return 'Simpósio / Mesa Redonda';
  }
  if (clean.includes('feira') || clean.includes('exposi') || clean.includes('mostra')) {
    return 'Feira / Exposição';
  }
  if (clean.includes('palestra')) {
    return 'Palestra';
  }
  return null;
}

export function inferEventType(evento?: {
  tipo_evento?: string | null;
  titulo?: string | null;
  descricao?: string | null;
  categoria?: string | null;
} | null): TipoEvento {
  const explicit = normalizeEventTypeValue(evento?.tipo_evento);
  if (explicit) return explicit;

  const text = normalizeTypeString(`${evento?.titulo || ''} ${evento?.descricao || ''}`);

  if (
    text.includes('gincana') ||
    text.includes('competi') ||
    text.includes('maratona') ||
    text.includes('hackathon') ||
    text.includes('torneio')
  ) {
    return 'Gincana / Competição';
  }

  if (text.includes('minicurso') || text.includes('curso pratico')) {
    return 'Minicurso';
  }

  if (
    text.includes('oficina') ||
    text.includes('workshop') ||
    text.includes('hands-on') ||
    text.includes('imersivo')
  ) {
    return 'Oficina / Workshop';
  }

  if (
    text.includes('feira') ||
    text.includes('exposi') ||
    text.includes('mostra') ||
    text.includes('prototipo')
  ) {
    return 'Feira / Exposição';
  }

  if (
    text.includes('simposio') ||
    text.includes('mesa redonda') ||
    text.includes('congresso') ||
    text.includes('semana da comput') ||
    text.includes('encontro') ||
    text.includes('e.a.g.l.e')
  ) {
    return 'Simpósio / Mesa Redonda';
  }

  if (text.includes('palestra') || text.includes('talk') || text.includes('seminario')) {
    return 'Palestra';
  }

  switch (evento?.categoria) {
    case 'Workshop':
      return 'Oficina / Workshop';
    case 'Pesquisa':
      return 'Feira / Exposição';
    case 'Extensão':
      return 'Simpósio / Mesa Redonda';
    case 'Ensino':
    default:
      return 'Palestra';
  }
}

export function getEventTheme(evento?: {
  tipo_evento?: string | null;
  titulo?: string | null;
  descricao?: string | null;
  categoria?: string | null;
} | null): EventThemeConfig {
  const tipo = inferEventType(evento);
  return EVENT_THEMES[tipo];
}

export function suggestCategoryForEventType(tipo: TipoEvento): CategoriaEvento {
  switch (tipo) {
    case 'Oficina / Workshop':
    case 'Minicurso':
      return 'Workshop';
    case 'Simpósio / Mesa Redonda':
    case 'Feira / Exposição':
      return 'Pesquisa';
    case 'Gincana / Competição':
      return 'Extensão';
    case 'Palestra':
    default:
      return 'Ensino';
  }
}
