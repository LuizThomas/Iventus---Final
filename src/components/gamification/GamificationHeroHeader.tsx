import React from 'react';
import {
  Crown,
  Gem,
  Shield,
  Sparkles,
  Star,
  Trophy,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { Usuario } from '../../types';
import { DivisionId, GamificationSummary } from '../../utils/gamification';

interface GamificationHeroHeaderProps {
  user: Usuario;
  gamification: GamificationSummary;
}

const getPatentePillStyle = (divisionId: DivisionId) => {
  switch (divisionId) {
    case 'MESTRE_LDS':
      return 'bg-gradient-to-r from-purple-700 via-fuchsia-600 to-amber-500 text-white border-amber-300/60 shadow-purple-500/25';
    case 'DIAMANTE':
      return 'bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-500 text-white border-sky-300/60 shadow-blue-500/25';
    case 'PLATINA':
      return 'bg-gradient-to-r from-cyan-600 via-teal-500 to-sky-500 text-white border-cyan-200/60 shadow-cyan-500/25';
    case 'OURO':
      return 'bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-500 text-slate-950 border-yellow-200/80 shadow-amber-500/25';
    case 'PRATA':
      return 'bg-gradient-to-r from-slate-500 via-slate-300 to-slate-400 text-slate-950 border-white/70 shadow-slate-400/25';
    default:
      return 'bg-gradient-to-r from-amber-800 via-orange-600 to-amber-700 text-white border-orange-300/50 shadow-amber-700/25';
  }
};

const PatenteIcon: React.FC<{ divisionId: DivisionId; className?: string }> = ({
  divisionId,
  className = 'w-3.5 h-3.5',
}) => {
  switch (divisionId) {
    case 'MESTRE_LDS':
      return <Crown className={className} />;
    case 'DIAMANTE':
      return <Gem className={className} />;
    case 'PLATINA':
      return <Sparkles className={className} />;
    case 'OURO':
      return <Trophy className={className} />;
    case 'PRATA':
      return <Star className={className} />;
    default:
      return <Shield className={className} />;
  }
};

export const GamificationHeroHeader: React.FC<GamificationHeroHeaderProps> = ({
  user,
  gamification,
}) => {
  const { division } = gamification;

  const initials = (user.nome || 'IF')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <section
      aria-label="Resumo de Patente e Nível"
      className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-3xl border border-slate-300/90 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.05] dark:shadow-black/30 p-4 sm:p-6 transition-all duration-300 ease-out"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Bloco 1 (Esquerda): Identidade e Patente */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] backdrop-blur-md border border-slate-300/80 dark:border-white/10 iv-zenith-card p-4 sm:p-5 flex flex-col items-center justify-center text-center transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg">
          <div
            className={`w-20 h-20 rounded-full p-[3px] bg-gradient-to-br ${division.outerBorderGradient} shadow-lg`}
          >
            <div className="w-full h-full rounded-full bg-slate-900 overflow-hidden flex items-center justify-center">
              {user.foto_perfil ? (
                <img
                  src={user.foto_perfil}
                  alt={user.nome}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : initials ? (
                <span className="font-display text-xl font-extrabold text-white tracking-tight">
                  {initials}
                </span>
              ) : (
                <UserIcon className="w-9 h-9 text-slate-300" />
              )}
            </div>
          </div>

          <h2 className="mt-3 font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight line-clamp-1 max-w-full">
            {user.nome || 'Participante IFCE'}
          </h2>

          <div
            className={`mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold tracking-wider uppercase shadow-sm ${getPatentePillStyle(
              division.id
            )}`}
          >
            <PatenteIcon divisionId={division.id} className="w-3.5 h-3.5 shrink-0" />
            <span>{division.shortName}</span>
          </div>
        </div>

        {/* Bloco 2 (Direita): Card de Nível e Progresso de XP */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-50 dark:bg-white/[0.04] backdrop-blur-md border border-slate-300/80 dark:border-white/10 iv-zenith-card p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-400">
                Nível
              </p>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="font-display text-4xl sm:text-5xl font-black tabular-nums tracking-tight text-slate-900 dark:text-white leading-none">
                  {gamification.level}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {gamification.xpTotal.toLocaleString('pt-BR')} XP total
                </span>
              </div>
            </div>

            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
              <Zap className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Progresso do Nível {gamification.level}
              </span>
              <span className="font-mono font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                {gamification.xpInLevel} / {gamification.xpPerLevel} XP
              </span>
            </div>

            <div className="w-full h-3.5 rounded-full bg-slate-200 dark:bg-slate-950/90 overflow-hidden p-0.5 border border-slate-300 dark:border-white/10 shadow-inner">
              <div
                className={`relative h-full rounded-full bg-gradient-to-r ${division.progressBarColor} transition-all duration-700 ease-out shadow-[0_0_14px_rgba(16,185,129,0.45)]`}
                style={{ width: `${Math.max(6, gamification.levelProgressPercent)}%` }}
              >
                <span
                  aria-hidden="true"
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-[0_0_10px_2px_rgba(255,255,255,0.95)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                <span className="truncate font-medium">
                  Próximo nível: Nível {gamification.level + 1}
                </span>
                <span className="font-mono font-bold tabular-nums text-emerald-800 dark:text-emerald-400 shrink-0">
                  Faltam {gamification.xpToNextLevel.toLocaleString('pt-BR')} XP
                </span>
              </p>

              <p className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-white/10">
                <span className="truncate">
                  {gamification.nextDivision
                    ? `Próxima patente: ${gamification.nextDivision.name} (${gamification.nextDivision.minXp.toLocaleString('pt-BR')} XP)`
                    : 'Patente máxima alcançada'}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                  {gamification.nextDivision
                    ? `Faltam ${gamification.xpToNextDivision.toLocaleString('pt-BR')} XP`
                    : 'Mestre LDS'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
