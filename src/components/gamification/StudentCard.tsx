import React, { useRef, useState } from 'react';
import {
  Award,
  CalendarCheck2,
  Clock,
  Crown,
  Flame,
  Gem,
  Medal,
  Shield,
  Sparkles,
  Star,
  Trophy,
  User as UserIcon,
  Zap,
  Lock,
  SlidersHorizontal,
} from 'lucide-react';
import { Usuario } from '../../types';
import {
  DIVISIONS,
  DivisionDefinition,
  DivisionId,
  GamificationSummary,
  InsigniaItem,
  ROMAN_RANKS,
} from '../../utils/gamification';
import { RankBadgeEmblem } from './BadgeEmblems';
import { CardBadgePickerModal } from './CardBadgePickerModal';

interface StudentCardProps {
  user: Usuario;
  gamification: GamificationSummary;
  compact?: boolean;
  showProgressFooter?: boolean;
  onUpdateCardBadges?: (badgeIds: string[] | null) => Promise<void>;
}

const DivisionCrestSvg: React.FC<{ division: DivisionDefinition }> = ({ division }) => {
  const { id, crestPrimary, crestSecondary, crestHighlight } = division;

  return (
    <svg
      viewBox="0 0 120 130"
      className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)] select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`crest-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={crestHighlight} />
          <stop offset="50%" stopColor={crestPrimary} />
          <stop offset="100%" stopColor={crestSecondary} />
        </linearGradient>
        <linearGradient id={`crest-inner-${id}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={crestSecondary} stopOpacity="0.95" />
          <stop offset="100%" stopColor={crestPrimary} stopOpacity="0.85" />
        </linearGradient>
      </defs>

      {/* Outer heraldic wings / laurel rays */}
      <path
        d="M16 48 C12 30, 26 18, 42 22 L38 34 C28 32, 24 40, 26 52 Z"
        fill={`url(#crest-grad-${id})`}
        opacity="0.9"
      />
      <path
        d="M104 48 C108 30, 94 18, 78 22 L82 34 C92 32, 96 40, 94 52 Z"
        fill={`url(#crest-grad-${id})`}
        opacity="0.9"
      />

      {/* Crown or top apex */}
      {id === 'MESTRE_LDS' || id === 'OURO' || id === 'DIAMANTE' ? (
        <path
          d="M42 24 L48 10 L60 19 L72 10 L78 24 Z"
          fill={`url(#crest-grad-${id})`}
          stroke={crestHighlight}
          strokeWidth="1.5"
        />
      ) : (
        <polygon
          points="60,8 66,22 54,22"
          fill={`url(#crest-grad-${id})`}
          stroke={crestHighlight}
          strokeWidth="1.2"
        />
      )}

      {/* Main Shield Body */}
      <path
        d="M28 28 L60 20 L92 28 L92 66 C92 92, 60 116, 60 116 C60 116, 28 92, 28 66 Z"
        fill={`url(#crest-grad-${id})`}
        stroke={crestHighlight}
        strokeWidth="2.4"
      />

      {/* Inner Recessed Shield */}
      <path
        d="M35 34 L60 27 L85 34 L85 64 C85 85, 60 106, 60 106 C60 106, 35 85, 35 64 Z"
        fill={`url(#crest-inner-${id})`}
        stroke="#0f172a"
        strokeWidth="1.5"
      />

      {/* Central Geometric Emblem per Division */}
      {id === 'MESTRE_LDS' ? (
        <g>
          <polygon
            points="60,40 73,58 60,82 47,58"
            fill={crestHighlight}
            stroke={crestSecondary}
            strokeWidth="1.5"
          />
          <circle cx="60" cy="59" r="5" fill={crestSecondary} />
        </g>
      ) : id === 'DIAMANTE' ? (
        <g>
          <polygon
            points="60,40 76,54 60,84 44,54"
            fill={crestHighlight}
            opacity="0.95"
          />
          <polygon points="60,40 69,54 60,84 51,54" fill={crestPrimary} />
        </g>
      ) : id === 'PLATINA' ? (
        <g>
          <polygon
            points="60,39 74,52 69,76 51,76 46,52"
            fill={crestHighlight}
            opacity="0.92"
          />
          <circle cx="60" cy="59" r="6" fill={crestSecondary} />
        </g>
      ) : (
        <polygon
          points="60,40 65,53 79,53 68,61 72,74 60,66 48,74 52,61 41,53 55,53"
          fill={crestHighlight}
        />
      )}

      {/* Bottom Ribbon Accent */}
      <path
        d="M40 94 L60 104 L80 94 L76 105 L60 114 L44 105 Z"
        fill={crestHighlight}
        opacity="0.9"
      />
    </svg>
  );
};

const DivisionBandIcon: React.FC<{ divisionId: DivisionId; className?: string }> = ({
  divisionId,
  className = 'w-4 h-4',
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

const getInsigniaStyle = (tier: InsigniaItem['tier']) => {
  switch (tier) {
    case 'amber':
      return {
        box: 'bg-amber-950/60 border-amber-400/40 text-amber-100',
        iconWrap: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
      };
    case 'sky':
      return {
        box: 'bg-sky-950/60 border-sky-400/40 text-sky-100',
        iconWrap: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
      };
    case 'violet':
      return {
        box: 'bg-purple-950/60 border-purple-400/45 text-purple-100',
        iconWrap: 'bg-purple-500/25 text-amber-300 border-purple-400/45',
      };
    default:
      return {
        box: 'bg-emerald-950/60 border-emerald-400/40 text-emerald-100',
        iconWrap: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
      };
  }
};

export const StudentCard: React.FC<StudentCardProps> = ({
  user,
  gamification,
  compact = false,
  showProgressFooter = true,
  onUpdateCardBadges,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  const [showDivisionsGuide, setShowDivisionsGuide] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const { division } = gamification;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 14;
    const rotateX = (0.5 - y) * 14;
    setTilt({
      rotateX,
      rotateY,
      glareX: Math.round(x * 100),
      glareY: Math.round(y * 100),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  };

  const initials = (user.nome || 'IF')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-2.5">
      {/* 3D Perspective Container */}
      <div className="[perspective:1100px]">
        <div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{
            transform: `rotateX(${tilt.rotateX.toFixed(2)}deg) rotateY(${tilt.rotateY.toFixed(2)}deg) scale(${tilt.active ? 1.014 : 1})`,
          }}
          className={`relative rounded-[20px] p-[2.5px] bg-gradient-to-br ${division.outerBorderGradient} ${division.glowShadow} transition-transform duration-200 ease-out will-change-transform select-none`}
        >
          {/* Specular Foil Glare Overlay */}
          <div
            aria-hidden="true"
            style={{
              opacity: tilt.active ? 0.22 : 0.08,
              background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.9), transparent 55%)`,
            }}
            className="pointer-events-none absolute inset-0 rounded-[20px] transition-opacity duration-300 z-20"
          />

          {/* Inner Dark Metallic Card Face */}
          <div
            className={`relative rounded-[17.5px] bg-gradient-to-b ${division.innerSurfaceGradient} text-white overflow-hidden border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] iv-holo-sheen`}
          >
            {/* Subtle Metallic Grid Pattern */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.06]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.7) 1px, transparent 0)',
                backgroundSize: '18px 18px',
              }}
            />

            {/* 1. CABEÇALHO DA CARTA */}
            <div
              className={`relative px-3.5 py-2 bg-gradient-to-r ${division.headerGradient} border-b border-white/25 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]`}
            >
              <div className="min-w-0">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-white/85 leading-none">
                  {user.perfil === 'PROFESSOR'
                    ? 'Carta do Docente · IFCE'
                    : user.perfil === 'ADMINISTRADOR'
                    ? 'Carta da Coordenação · IFCE'
                    : 'Carta do Participante · IFCE'}
                </p>
                <h3 className="font-display text-sm sm:text-base font-extrabold text-white tracking-tight truncate mt-0.5 drop-shadow-xs">
                  {user.nome || 'Estudante IFCE'}
                </h3>
              </div>
              <div className="px-2 py-0.5 rounded-md bg-slate-950/55 backdrop-blur-xs border border-white/30 font-mono text-[11px] font-extrabold tabular-nums shrink-0 shadow-xs">
                Nv. {gamification.level}
              </div>
            </div>

            {/* 2. BLOCO SUPERIOR: Avatar + 2 Insígnias */}
            <div className="relative flex items-center gap-3 p-3">
              <div className="shrink-0">
                <div
                  className={`relative ${
                    compact ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-16 h-16 sm:w-18 sm:h-18'
                  } rounded-xl p-[2px] bg-gradient-to-br ${division.outerBorderGradient} shadow-md`}
                >
                  <div className="w-full h-full rounded-[10px] bg-slate-900 overflow-hidden flex items-center justify-center">
                    {user.foto_perfil ? (
                      <img
                        src={user.foto_perfil}
                        alt={user.nome}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : initials ? (
                      <span className="text-lg sm:text-xl font-extrabold text-white/90 tracking-tight">
                        {initials}
                      </span>
                    ) : (
                      <UserIcon className="w-8 h-8 text-slate-400" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-1.5 min-w-0">
                {gamification.insignias.map((insignia, idx) => {
                  const style = getInsigniaStyle(insignia.tier);
                  return (
                    <div
                      key={`${insignia.title}-${idx}`}
                      className={`px-2.5 py-1.5 rounded-lg border backdrop-blur-sm flex items-center gap-2 ${style.box}`}
                    >
                      <div
                        className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${style.iconWrap}`}
                      >
                        {idx === 0 ? (
                          <Medal className="w-3.5 h-3.5" />
                        ) : (
                          <Award className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold leading-tight truncate">
                          {insignia.title}
                        </p>
                        <p className="text-[9.5px] opacity-80 leading-tight truncate">
                          {insignia.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. FAIXA CENTRAL */}
            <div
              className={`relative px-3.5 py-1.5 bg-gradient-to-r ${division.centralBandGradient} border-y border-white/20 flex items-center justify-between gap-2 shadow-inner`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full bg-gradient-to-r ${division.outerBorderGradient} shrink-0`}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] sm:text-xs font-extrabold tracking-wide uppercase truncate ${division.accentText}`}
                >
                  {division.name}
                </span>
              </div>
              <div
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 ${division.badgeText} shrink-0`}
              >
                <DivisionBandIcon divisionId={division.id} className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold tabular-nums uppercase">
                  {division.shortName}
                </span>
              </div>
            </div>

            {/* 4. BLOCO INFERIOR: Brasão + Grade 2x2 Compacta */}
            <div className="relative grid grid-cols-1 sm:grid-cols-12 gap-3 items-center p-3">
              <div className="sm:col-span-4 flex flex-row sm:flex-col items-center justify-center gap-2 sm:border-r sm:border-white/10 sm:pr-2.5">
                <DivisionCrestSvg division={division} />
                <div className="flex flex-wrap items-center justify-center gap-1">
                  <span className="px-2 py-0.5 rounded-md bg-slate-950/85 border border-white/20 font-mono text-[10px] font-bold tabular-nums text-white whitespace-nowrap">
                    Nv. {gamification.level}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md bg-slate-950/85 border border-white/20 font-mono text-[10px] font-bold tabular-nums ${division.accentText} whitespace-nowrap`}
                  >
                    {division.shortName}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-8 grid grid-cols-2 gap-1.5">
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.07] border border-white/15">
                  <div className="w-6 h-6 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9.5px] text-slate-300/85 leading-none">Experiência</p>
                    <p className="font-mono text-[11px] font-extrabold tabular-nums text-white mt-0.5 truncate">
                      {gamification.xpTotal.toLocaleString('pt-BR')} XP
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.07] border border-white/15">
                  <div className="w-6 h-6 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 flex items-center justify-center shrink-0">
                    <CalendarCheck2 className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9.5px] text-slate-300/85 leading-none">Eventos</p>
                    <p className="font-mono text-[11px] font-extrabold tabular-nums text-white mt-0.5 truncate">
                      {gamification.eventosConcluidos} concluídos
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.07] border border-white/15">
                  <div className="w-6 h-6 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                    <Award className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9.5px] text-slate-300/85 leading-none">Certificados</p>
                    <p className="font-mono text-[11px] font-extrabold tabular-nums text-white mt-0.5 truncate">
                      {gamification.certificadosLiberados} liberados
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.07] border border-white/15">
                  <div className="w-6 h-6 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-300 flex items-center justify-center shrink-0">
                    {gamification.streak > 0 ? (
                      <Flame className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9.5px] text-slate-300/85 leading-none">Horas & Streak</p>
                    <p className="font-mono text-[11px] font-extrabold tabular-nums text-white mt-0.5 truncate">
                      {gamification.horasComplementares}h · {gamification.streak}x
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 4.5. SELOS EM DESTAQUE NA CARTA (5 SLOTS COMPACTOS) */}
            <div className="relative px-3 pb-2.5">
              <div className="rounded-xl bg-black/35 border border-white/15 p-2 backdrop-blur-xs">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-slate-200 truncate">
                    Selos ({gamification.cardBadgeSlots.filter((s) => s.displayRank > 0).length}/5)
                  </p>
                  {onUpdateCardBadges && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPickerOpen(true);
                      }}
                      className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-bold text-white flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>Escolher</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1">
                  {gamification.cardBadgeSlots.map((slot) => {
                    const fam = slot.family;
                    const unlocked = slot.displayRank > 0 && fam !== null;
                    const rankLabel = unlocked
                      ? ROMAN_RANKS[slot.displayRank - 1]
                      : fam
                      ? 'Bloq.'
                      : 'Vazio';

                    return (
                      <button
                        key={slot.slotIndex}
                        type="button"
                        disabled={!onUpdateCardBadges}
                        onClick={() => onUpdateCardBadges && setPickerOpen(true)}
                        title={
                          fam
                            ? `${fam.title} · ${unlocked ? `Rank ${rankLabel}` : 'Ainda não desbloqueado'}`
                            : 'Slot disponível — clique para escolher um selo'
                        }
                        className={`relative rounded-lg border p-1 flex flex-col items-center justify-center transition-all min-h-[54px] ${
                          unlocked
                            ? 'bg-gradient-to-b from-[#16273c]/95 to-[#0b1320]/95 border-sky-400/30 shadow-xs hover:border-white/40'
                            : 'bg-slate-950/65 border-dashed border-white/15 hover:border-white/30'
                        } ${onUpdateCardBadges ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {fam ? (
                          <>
                            <div className="relative">
                              <RankBadgeEmblem
                                shape={fam.shape}
                                emblemType={fam.emblemType}
                                rank={unlocked ? slot.displayRank : 1}
                                unlocked={unlocked}
                                size="xs"
                              />
                              {!unlocked && (
                                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-slate-950 border border-white/20 flex items-center justify-center">
                                  <Lock className="w-2 h-2 text-slate-400" />
                                </span>
                              )}
                            </div>
                            <span className="text-[8px] font-bold text-white/95 truncate max-w-full mt-0.5 leading-none">
                              {fam.title}
                            </span>
                            <span className="text-[7.5px] font-mono text-slate-300/80 leading-none mt-0.5">
                              {unlocked ? `Rk ${rankLabel}` : rankLabel}
                            </span>
                          </>
                        ) : (
                          <div className="w-6 h-6 rounded-full border border-dashed border-white/15 flex items-center justify-center text-slate-500">
                            <Lock className="w-2.5 h-2.5 opacity-60" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 5. RODAPÉ DA CARTA */}
            <div className="relative px-3.5 py-1.5 bg-black/55 border-t border-white/15 text-center">
              <p className="text-[9.5px] font-semibold tracking-wider text-slate-300/90">
                2026 - © IFCE Iventus Collector Cards
              </p>
            </div>
          </div>
        </div>
      </div>

      {onUpdateCardBadges && (
        <CardBadgePickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          badgeFamilies={gamification.badgeFamilies}
          initialSelectedIds={
            user.card_badges && user.card_badges.length > 0
              ? user.card_badges
              : gamification.cardBadgeSlots
                  .map((s) => s.family?.id)
                  .filter((id): id is NonNullable<typeof id> => Boolean(id))
          }
          hasCustomCardBadges={gamification.hasCustomCardBadges}
          onSave={onUpdateCardBadges}
        />
      )}

      {/* Subtle Progress Strip + Division Ladder Toggle below the collectible card */}
      {showProgressFooter && (
        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300/90 dark:border-white/10 iv-zenith-card p-3 shadow-lg shadow-slate-900/[0.04] dark:shadow-black/25 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
              {gamification.nextDivision
                ? `Progresso para ${gamification.nextDivision.name}`
                : 'Patente Máxima Alcançada'}
            </span>
            <span className="font-mono font-bold tabular-nums text-emerald-800 dark:text-emerald-400 shrink-0">
              {gamification.nextDivision
                ? `${gamification.xpTotal.toLocaleString('pt-BR')} / ${gamification.nextDivision.minXp.toLocaleString('pt-BR')} XP · Faltam ${gamification.xpToNextDivision.toLocaleString('pt-BR')} XP`
                : `${gamification.xpTotal.toLocaleString('pt-BR')} XP`}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-950/90 overflow-hidden p-0.5 border border-slate-300 dark:border-white/10">
            <div
              className={`relative h-full rounded-full bg-gradient-to-r ${division.progressBarColor} transition-all duration-700 ease-out shadow-[0_0_12px_rgba(16,185,129,0.35)]`}
              style={{ width: `${Math.max(6, gamification.progressPercent)}%` }}
            >
              <span
                aria-hidden="true"
                className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_2px_rgba(255,255,255,0.9)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-400">
            <span>
              {user.perfil === 'PROFESSOR'
                ? '+150 XP por evento concluído (certificados emitidos)'
                : '+150 XP por certificado · +50 XP por presença'}
            </span>
            <button
              type="button"
              onClick={() => setShowDivisionsGuide((prev) => !prev)}
              className="font-bold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer shrink-0 transition-colors"
            >
              {showDivisionsGuide ? 'Ocultar divisões' : 'Ver 6 divisões'}
            </button>
          </div>

          {showDivisionsGuide && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {DIVISIONS.map((div) => {
                const isCurrent = div.id === division.id;
                return (
                  <div
                    key={div.id}
                    className={`p-2 rounded-xl border text-[11px] transition-colors ${
                      isCurrent
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200 font-bold'
                        : 'border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <p className="truncate font-bold">{div.shortName}</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400 tabular-nums">
                      {div.maxXp !== null
                        ? `${div.minXp.toLocaleString('pt-BR')}–${div.maxXp.toLocaleString('pt-BR')} XP`
                        : `${div.minXp.toLocaleString('pt-BR')}+ XP`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
