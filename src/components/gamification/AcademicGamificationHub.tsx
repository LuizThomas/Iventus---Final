import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Download,
  Lock,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Star,
  Target,
  Loader2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  CategoriaEvento,
  Certificado,
  Evento,
  EventoFeedback,
  Inscricao,
  Usuario,
} from '../../types';
import {
  GamificationSummary,
  ROMAN_RANKS,
  XP_PER_FEEDBACK,
  inferEventCategory,
} from '../../utils/gamification';
import { gerarCertificadoPDF } from '../../utils/pdfGenerator';
import { RankBadgeEmblem } from './BadgeEmblems';
import { CardBadgePickerModal } from './CardBadgePickerModal';

type HubTab = 'trilhas' | 'selos' | 'feedback' | 'passaporte';

interface AcademicGamificationHubProps {
  user: Usuario;
  gamification: GamificationSummary;
  eventos: Evento[];
  inscricoes: Inscricao[];
  certificados: Certificado[];
  feedbacks: EventoFeedback[];
  onSubmitFeedback?: (
    eventoId: number,
    payload: { nota: number; comentario?: string; check_in_confirmado?: boolean }
  ) => Promise<void>;
  onUpdateCardBadges?: (badgeIds: string[] | null) => Promise<void>;
  onNavigateEventos?: () => void;
  compactLayout?: boolean;
}

const CATEGORY_BAR_STYLES: Record<
  CategoriaEvento,
  {
    accentText: string;
    pillBg: string;
    barGradient: string;
    stampRing: string;
    stampBg: string;
  }
> = {
  Ensino: {
    accentText: 'text-emerald-700 dark:text-emerald-400',
    pillBg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70',
    barGradient: 'from-emerald-600 via-emerald-500 to-teal-400',
    stampRing: 'border-emerald-500/70 dark:border-emerald-400/60',
    stampBg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
  },
  Pesquisa: {
    accentText: 'text-sky-700 dark:text-sky-400',
    pillBg: 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800/70',
    barGradient: 'from-blue-600 via-sky-500 to-cyan-400',
    stampRing: 'border-sky-500/70 dark:border-sky-400/60',
    stampBg: 'bg-sky-500/10 dark:bg-sky-400/10',
  },
  Extensão: {
    accentText: 'text-amber-700 dark:text-amber-400',
    pillBg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70',
    barGradient: 'from-amber-600 via-orange-500 to-yellow-400',
    stampRing: 'border-amber-500/70 dark:border-amber-400/60',
    stampBg: 'bg-amber-500/10 dark:bg-amber-400/10',
  },
  Workshop: {
    accentText: 'text-violet-700 dark:text-violet-400',
    pillBg: 'bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800/70',
    barGradient: 'from-violet-600 via-purple-500 to-fuchsia-400',
    stampRing: 'border-violet-500/70 dark:border-violet-400/60',
    stampBg: 'bg-violet-500/10 dark:bg-violet-400/10',
  },
};

export const AcademicGamificationHub: React.FC<AcademicGamificationHubProps> = ({
  user,
  gamification,
  eventos,
  inscricoes,
  certificados,
  feedbacks,
  onSubmitFeedback,
  onUpdateCardBadges,
  onNavigateEventos,
  compactLayout = false,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('trilhas');
  const [draftRatings, setDraftRatings] = useState<Record<number, number>>({});
  const [draftComments, setDraftComments] = useState<Record<number, string>>({});
  const [draftCheckIn, setDraftCheckIn] = useState<Record<number, boolean>>({});
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [editingFeedbackId, setEditingFeedbackId] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const unlockedRanksTotal = useMemo(
    () => gamification.badgeFamilies.reduce((acc, f) => acc + f.unlockedRank, 0),
    [gamification.badgeFamilies]
  );
  const totalPossibleRanks = gamification.badgeFamilies.length * 8;
  const activeCardFamilyIds = useMemo(
    () =>
      gamification.cardBadgeSlots
        .map((s) => s.family?.id)
        .filter((id): id is NonNullable<typeof id> => Boolean(id)),
    [gamification.cardBadgeSlots]
  );

  // Build eligible events for Check-in & Feedback (present attendance, approved certificate, or concluded registered event)
  const eligibleFeedbackEvents = useMemo(() => {
    const map = new Map<
      number,
      {
        eventoId: number;
        titulo: string;
        categoria: CategoriaEvento;
        dataLabel: string;
        reasonLabel: string;
      }
    >();

    const userInscs = inscricoes.filter(
      (i) => i.id_usuario === user.id_usuario && i.status === 'CONFIRMADA'
    );

    userInscs.forEach((insc) => {
      if (!insc.evento_id) return;
      const ev = eventos.find((e) => e.id_evento === insc.evento_id);
      if (insc.presente === true) {
        map.set(insc.evento_id, {
          eventoId: insc.evento_id,
          titulo: ev?.titulo || insc.evento_titulo || 'Evento Acadêmico IFCE',
          categoria: inferEventCategory(ev || { titulo: insc.evento_titulo }),
          dataLabel: ev?.data_formatada || insc.evento_data || 'Programação IFCE',
          reasonLabel: 'Presença validada',
        });
      }
    });

    certificados
      .filter(
        (c) =>
          (c.status_aprovacao || 'APROVADO') === 'APROVADO' &&
          ((c.id_usuario && c.id_usuario === user.id_usuario) ||
            (!c.id_usuario &&
              c.participante_nome?.trim().toLowerCase() === user.nome.trim().toLowerCase()))
      )
      .forEach((cert) => {
        const matchedEv = eventos.find(
          (e) =>
            (cert.id_evento && e.id_evento === cert.id_evento) ||
            (cert.evento_titulo &&
              e.titulo.trim().toLowerCase() === cert.evento_titulo.trim().toLowerCase())
        );
        const evId = cert.id_evento || matchedEv?.id_evento;
        if (!evId) return;
        if (!map.has(evId)) {
          map.set(evId, {
            eventoId: evId,
            titulo: matchedEv?.titulo || cert.evento_titulo || 'Evento Certificado',
            categoria: inferEventCategory(matchedEv || { titulo: cert.evento_titulo }),
            dataLabel: matchedEv?.data_formatada || cert.data_evento || 'IFCE',
            reasonLabel: 'Certificado emitido',
          });
        }
      });

    return Array.from(map.values());
  }, [certificados, eventos, inscricoes, user.id_usuario, user.nome]);

  const userFeedbackMap = useMemo(() => {
    const map = new Map<number, EventoFeedback>();
    feedbacks
      .filter((f) => f.id_usuario === user.id_usuario)
      .forEach((f) => map.set(f.id_evento, f));
    return map;
  }, [feedbacks, user.id_usuario]);

  const pendingFeedbackCount = useMemo(
    () => eligibleFeedbackEvents.filter((item) => !userFeedbackMap.has(item.eventoId)).length,
    [eligibleFeedbackEvents, userFeedbackMap]
  );

  const totalTargetHours = useMemo(
    () => gamification.categoryHours.reduce((acc, c) => acc + c.targetHours, 0),
    [gamification.categoryHours]
  );
  const totalCompletedHoursCapped = useMemo(
    () =>
      gamification.categoryHours.reduce(
        (acc, c) => acc + Math.min(c.targetHours, c.completedHours),
        0
      ),
    [gamification.categoryHours]
  );

  const handleFeedbackSubmit = async (eventoId: number) => {
    if (!onSubmitFeedback || submittingId !== null) return;
    const existing = userFeedbackMap.get(eventoId);
    const nota = draftRatings[eventoId] ?? existing?.nota ?? 5;
    const comentario = (draftComments[eventoId] ?? existing?.comentario ?? '').trim();
    const checkIn = draftCheckIn[eventoId] ?? existing?.check_in_confirmado ?? true;

    setLocalError(null);
    setSubmittingId(eventoId);
    try {
      await onSubmitFeedback(eventoId, {
        nota,
        comentario,
        check_in_confirmado: checkIn,
      });
      setEditingFeedbackId(null);
    } catch (err: any) {
      setLocalError(err?.message || 'Não foi possível enviar a avaliação.');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDownloadPassportCertificate = () => {
    if (!gamification.passport.isJourneyComplete) return;
    const codeSuffix = String(user.id_usuario).padStart(4, '0');
    const passportCert: Certificado = {
      id_certificado: 90000 + user.id_usuario,
      id_frequencia: 0,
      id_usuario: user.id_usuario,
      participante_nome: user.nome,
      participante_matricula: user.matricula || undefined,
      evento_titulo: 'Jornada Acadêmica Completa IFCE Iventus (Passaporte 4 Eixos)',
      atividade_titulo: 'Ensino, Pesquisa, Extensão e Workshops',
      organizador_nome: 'Diretoria de Ensino, Pesquisa e Extensão — IFCE',
      carga_horaria: Math.max(20, gamification.passport.totalHoras),
      data_evento: new Date().toLocaleDateString('pt-BR'),
      codigo_validacao: `IFCE-PASS-${new Date().getFullYear()}-${codeSuffix}`,
      data_emissao: new Date().toISOString(),
      status_aprovacao: 'APROVADO',
    };
    gerarCertificadoPDF(passportCert);
    confetti({ particleCount: 70, spread: 75 });
  };

  const tabs: Array<{ id: HubTab; label: string; badge?: string }> = [
    { id: 'trilhas', label: 'Trilhas de Horas', badge: `${gamification.horasComplementares}h` },
    {
      id: 'selos',
      label: 'Galeria de Selos',
      badge: `${unlockedRanksTotal}/${totalPossibleRanks}`,
    },
    {
      id: 'feedback',
      label: 'Check-in & Feedback',
      badge: pendingFeedbackCount > 0 ? `+${pendingFeedbackCount * XP_PER_FEEDBACK} XP` : undefined,
    },
    {
      id: 'passaporte',
      label: 'Passaporte Acadêmico',
      badge: `${gamification.passport.completedCount}/${gamification.passport.totalCount}`,
    },
  ];

  return (
    <section
      aria-label="Arsenal de Gamificação Acadêmica"
      className="bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/35 overflow-hidden transition-all duration-300"
    >
      {/* Top Header & Clean Tab Strip */}
      <div className="px-5 sm:px-6 pt-5 pb-0 border-b border-slate-200/80 dark:border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 dark:bg-emerald-400/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                Trilhas Acadêmicas & Engajamento
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Acompanhe suas horas complementares, selos formativos, feedback premiado e passaporte.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-200 font-mono tabular-nums self-start sm:self-auto whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {totalCompletedHoursCapped}h / {totalTargetHours}h das metas do curso
            </span>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Módulos de gamificação acadêmica"
          className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar -mb-px"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3 sm:px-4 py-3 text-xs font-bold whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-2 shrink-0 ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                {active && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Barras de Progresso Múltiplas para Horas Complementares */}
      {activeTab === 'trilhas' && (
        <div className="p-5 sm:p-6 space-y-5 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {gamification.categoryHours.map((cat) => {
              const style = CATEGORY_BAR_STYLES[cat.categoria];
              const isMet = cat.missingHours === 0;
              return (
                <div
                  key={cat.categoria}
                  className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/45 border border-slate-200/75 dark:border-white/10 space-y-3 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${style.pillBg} ${style.accentText}`}
                      >
                        {cat.label}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                        {cat.eventsCount} {cat.eventsCount === 1 ? 'evento' : 'eventos'}
                      </span>
                    </div>

                    <span
                      className={`text-[11px] font-bold font-mono tabular-nums whitespace-nowrap ${
                        isMet ? 'text-emerald-600 dark:text-emerald-400' : style.accentText
                      }`}
                    >
                      {isMet ? 'Meta atingida ✓' : `Faltam ${cat.missingHours}h`}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1.5">
                      <span className="font-mono font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                        {cat.completedHours}h{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          / {cat.targetHours}h exigidas
                        </span>
                      </span>
                      <span className="font-mono font-bold text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                        {cat.percent}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-slate-200/90 dark:bg-slate-950/70 overflow-hidden p-0.5">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${style.barGradient} transition-all duration-700 ease-out`}
                        style={{ width: `${Math.max(cat.completedHours > 0 ? 4 : 0, cat.percent)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              As horas são contabilizadas em tempo real a partir dos seus certificados aprovados e presenças validadas.
            </span>
            {onNavigateEventos && (
              <button
                type="button"
                onClick={onNavigateEventos}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                Buscar eventos para completar trilhas →
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Galeria de Selos (Ranks I - VIII inspirados na imagem de referência) */}
      {activeTab === 'selos' && (
        <div className="p-4 sm:p-6 space-y-4 animate-fade-in">
          {/* Control Strip: 5 Active Card Slots Summary & Customizer */}
          <div className="rounded-2xl bg-slate-900 dark:bg-[#0b0e14] border border-slate-800 dark:border-white/10 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-slate-100">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">
                Progressão de Selos (Rank I ao VIII) &amp; Destaques da Carta
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {gamification.hasCustomCardBadges
                  ? 'Você definiu seus 5 selos na carta. Cada slot só muda quando o selo evolui de Rank ou quando você trocar.'
                  : 'Modo automático ativo: cada novo selo ou evolução aparece na carta até você escolher seus 5 fixos.'}
              </p>
            </div>
            {onUpdateCardBadges && (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer shrink-0 whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Escolher 5 selos da carta</span>
              </button>
            )}
          </div>

          <div className="space-y-3.5">
            {gamification.badgeFamilies.map((family) => {
              const isOnCard = activeCardFamilyIds.includes(family.id);
              const currentRankRoman =
                family.unlockedRank > 0 ? ROMAN_RANKS[family.unlockedRank - 1] : null;

              const handleQuickCardToggle = async () => {
                if (!onUpdateCardBadges) return;
                if (isOnCard) {
                  setPickerOpen(true);
                  return;
                }
                const currentPinned =
                  user.card_badges && user.card_badges.length > 0
                    ? [...user.card_badges]
                    : [...activeCardFamilyIds];
                if (currentPinned.length < 5) {
                  await onUpdateCardBadges([...currentPinned, family.id]);
                } else {
                  setPickerOpen(true);
                }
              };

              return (
                <div
                  key={family.id}
                  className="rounded-2xl bg-[#11151d] border border-slate-800/95 dark:border-white/10 p-3.5 sm:p-4 text-slate-100 shadow-lg"
                >
                  {/* Row Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <h3 className="font-display text-xs sm:text-[13px] font-extrabold tracking-wider uppercase text-white">
                        {family.name}
                      </h3>
                      <span className="text-[11px] text-slate-400 truncate">
                        ·{' '}
                        {currentRankRoman
                          ? `Rank ${currentRankRoman} (${family.currentValue} ${family.unitLabel})`
                          : `${family.currentValue} ${family.unitLabel}`}
                        {family.nextTarget
                          ? ` · Próx: ${family.nextTarget.toLocaleString('pt-BR')}`
                          : ' · Rank Máximo'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {onUpdateCardBadges && (
                        <button
                          type="button"
                          onClick={handleQuickCardToggle}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition-colors cursor-pointer ${
                            isOnCard
                              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/25'
                              : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          {isOnCard && <Check className="w-3 h-3" />}
                          <span>{isOnCard ? 'Na carta' : 'Colocar na carta'}</span>
                        </button>
                      )}
                      <span className="font-mono text-xs font-bold tabular-nums text-slate-300">
                        {family.unlockedRank} de 8
                      </span>
                    </div>
                  </div>

                  {/* 8-Rank Horizontal Progression Track (matching reference image) */}
                  <div className="overflow-x-auto pb-1">
                    <div className="relative grid grid-cols-8 gap-2 min-w-[580px]">
                      {/* Horizontal Connecting Line across tiles */}
                      <div
                        aria-hidden="true"
                        className="absolute left-[6%] right-[6%] top-[48px] h-[2px] bg-white/10 pointer-events-none"
                      />

                      {family.ranks.map((tier) => {
                        const isHighestCurrent = tier.rank === family.unlockedRank;
                        return (
                          <div
                            key={tier.rank}
                            title={`${family.title} · Rank ${tier.roman} — ${tier.requirementLabel}`}
                            className="relative flex flex-col items-center z-10"
                          >
                            <span
                              className={`text-[10px] font-bold mb-1.5 tracking-tight ${
                                tier.unlocked ? 'text-slate-100' : 'text-slate-500'
                              }`}
                            >
                              Rank {tier.roman}
                            </span>

                            <div
                              className={`relative w-full aspect-square max-w-[74px] rounded-xl border flex items-center justify-center p-1.5 transition-all duration-300 ${
                                tier.unlocked
                                  ? isHighestCurrent
                                    ? 'bg-gradient-to-b from-[#1a3352] to-[#101e31] border-sky-400/55 shadow-[0_6px_18px_rgba(56,189,248,0.2)]'
                                    : 'bg-gradient-to-b from-[#15253a] to-[#0d1726] border-sky-400/25 shadow-sm'
                                  : 'bg-[#171b24] border-white/[0.07]'
                              }`}
                            >
                              <RankBadgeEmblem
                                shape={family.shape}
                                emblemType={family.emblemType}
                                rank={tier.rank}
                                unlocked={tier.unlocked}
                                size="sm"
                              />

                              {!tier.unlocked && (
                                <span
                                  aria-label="Bloqueado"
                                  className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#0c0f15] border border-white/15 flex items-center justify-center"
                                >
                                  <Lock className="w-2.5 h-2.5 text-slate-400" />
                                </span>
                              )}
                            </div>

                            <span
                              className={`text-[9px] font-mono tabular-nums mt-1 text-center truncate max-w-full ${
                                tier.unlocked ? 'text-emerald-300/90 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              {tier.requirementLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Check-in Interativo & Feedback Premiado */}
      {activeTab === 'feedback' && (
        <div className="p-5 sm:p-6 space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/10">
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Avalie eventos concluídos e ganhe <span className="text-emerald-600 dark:text-emerald-400 font-mono">+{XP_PER_FEEDBACK} XP</span> por avaliação
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Sua avaliação confirma o check-in acadêmico, soma XP no seu perfil e desbloqueia selos de feedback.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums self-start sm:self-auto whitespace-nowrap">
              {gamification.feedbackCount} enviada(s) · +{gamification.xpFromFeedback} XP
            </span>
          </div>

          {localError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300">
              {localError}
            </div>
          )}

          {eligibleFeedbackEvents.length === 0 ? (
            <div className="py-8 text-center rounded-xl border border-dashed border-slate-300/90 dark:border-white/15">
              <Star className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Nenhum evento concluído disponível para avaliação ainda
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Assim que tiver presença confirmada ou certificado emitido em um evento, ele aparecerá aqui para você avaliar e ganhar +{XP_PER_FEEDBACK} XP.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-white/10">
              {eligibleFeedbackEvents.map((ev) => {
                const existing = userFeedbackMap.get(ev.eventoId);
                const isEditing = !existing || editingFeedbackId === ev.eventoId;
                const currentRating = draftRatings[ev.eventoId] ?? existing?.nota ?? 5;
                const currentComment = draftComments[ev.eventoId] ?? existing?.comentario ?? '';
                const currentCheckIn =
                  draftCheckIn[ev.eventoId] ?? existing?.check_in_confirmado ?? true;
                const isSubmitting = submittingId === ev.eventoId;

                return (
                  <div key={ev.eventoId} className="py-4 first:pt-1 last:pb-1 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                            {ev.titulo}
                          </h4>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            {ev.categoria}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {ev.dataLabel} · {ev.reasonLabel}
                        </p>
                      </div>

                      {existing && !isEditing && (
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>+{XP_PER_FEEDBACK} XP creditado</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFeedbackId(ev.eventoId);
                              setDraftRatings((prev) => ({ ...prev, [ev.eventoId]: existing.nota }));
                              setDraftComments((prev) => ({
                                ...prev,
                                [ev.eventoId]: existing.comentario || '',
                              }));
                            }}
                            className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                          >
                            Editar
                          </button>
                        </div>
                      )}
                    </div>

                    {existing && !isEditing ? (
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-0.5" aria-label={`Nota ${existing.nota} de 5`}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-4 h-4 ${
                                star <= existing.nota
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        {existing.comentario && (
                          <span className="italic text-slate-500 dark:text-slate-400">
                            “{existing.comentario}”
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/45 border border-slate-200/75 dark:border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                              Sua nota:
                            </span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() =>
                                    setDraftRatings((prev) => ({ ...prev, [ev.eventoId]: star }))
                                  }
                                  aria-label={`Avaliar com ${star} estrela${star > 1 ? 's' : ''}`}
                                  className="p-0.5 hover:scale-110 transition-transform cursor-pointer"
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      star <= currentRating
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-300 dark:text-slate-600'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={currentCheckIn}
                              onChange={(e) =>
                                setDraftCheckIn((prev) => ({
                                  ...prev,
                                  [ev.eventoId]: e.target.checked,
                                }))
                              }
                              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span>Check-in acadêmico confirmado</span>
                          </label>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={currentComment}
                            onChange={(e) =>
                              setDraftComments((prev) => ({
                                ...prev,
                                [ev.eventoId]: e.target.value,
                              }))
                            }
                            placeholder="Comentário rápido sobre palestrantes, organização ou conteúdo (opcional)..."
                            maxLength={500}
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            {existing && (
                              <button
                                type="button"
                                onClick={() => setEditingFeedbackId(null)}
                                className="px-3 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                              >
                                Cancelar
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isSubmitting || !onSubmitFeedback}
                              onClick={() => handleFeedbackSubmit(ev.eventoId)}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
                            >
                              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>
                                {existing
                                  ? 'Atualizar Avaliação'
                                  : `Enviar Avaliação (+${XP_PER_FEEDBACK} XP)`}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Passaporte de Eventos (Semanas Acadêmicas) */}
      {activeTab === 'passaporte' && (
        <div className="p-5 sm:p-6 space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/10">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Passaporte dos 4 Eixos Acadêmicos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Conclua ao menos 1 evento em cada eixo temático para completar seu passaporte e liberar o Certificado de Participação Integral.
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums self-start sm:self-auto whitespace-nowrap">
              {gamification.passport.completedCount}/{gamification.passport.totalCount} Carimbos
            </span>
          </div>

          <div
            className={
              compactLayout
                ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
            }
          >
            {gamification.passport.stamps.map((stamp) => {
              const style = CATEGORY_BAR_STYLES[stamp.categoria];
              return (
                <div
                  key={stamp.categoria}
                  className={`relative p-4 rounded-2xl border-2 transition-all duration-300 flex flex-col justify-between min-h-[158px] ${
                    stamp.stamped
                      ? `${style.stampBg} ${style.stampRing} shadow-sm`
                      : 'border-dashed border-slate-300/90 dark:border-white/15 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-xs font-extrabold uppercase tracking-wide ${stamp.stamped ? style.accentText : 'text-slate-500 dark:text-slate-400'}`}>
                        {stamp.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {stamp.subtitle}
                      </p>
                    </div>

                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 transition-transform duration-300 ${
                        stamp.stamped
                          ? `${style.stampRing} ${style.accentText} -rotate-12 bg-white/80 dark:bg-slate-900/80 shadow-xs`
                          : 'border-dashed border-slate-300 dark:border-slate-700 text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      <Stamp className="w-5 h-5" />
                    </div>
                  </div>

                  {stamp.stamped ? (
                    <div className="pt-3 mt-3 border-t border-slate-200/70 dark:border-white/10 space-y-0.5">
                      <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                        {stamp.eventTitle}
                      </p>
                      <p className="text-[10px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        Carimbado em {stamp.stampedAt} · {stamp.horas}h
                      </p>
                    </div>
                  ) : (
                    <div className="pt-3 mt-3 border-t border-dashed border-slate-200/80 dark:border-white/10">
                      <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Carimbo pendente · Participe de um evento de {stamp.categoria}.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div
            className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              gamification.passport.isJourneyComplete
                ? 'bg-emerald-50/90 dark:bg-emerald-950/45 border-emerald-400/60 dark:border-emerald-600/60'
                : 'bg-slate-50/80 dark:bg-slate-800/45 border-slate-200/80 dark:border-white/10'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  gamification.passport.isJourneyComplete
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {gamification.passport.isJourneyComplete
                    ? 'Passaporte Completo! Certificado de Participação Integral Desbloqueado'
                    : `Complete os ${gamification.passport.totalCount - gamification.passport.completedCount} eixo(s) restante(s) para desbloquear o Certificado Integral`}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Documento oficial com chave de autenticidade IFCE e carga horária consolidada de {gamification.passport.totalHoras}h.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!gamification.passport.isJourneyComplete}
              onClick={handleDownloadPassportCertificate}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shrink-0 whitespace-nowrap ${
                gamification.passport.isJourneyComplete
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md hover:-translate-y-0.5 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Emitir Certificado Integral (PDF)</span>
            </button>
          </div>
        </div>
      )}
      {onUpdateCardBadges && (
        <CardBadgePickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          badgeFamilies={gamification.badgeFamilies}
          initialSelectedIds={
            user.card_badges && user.card_badges.length > 0
              ? user.card_badges
              : activeCardFamilyIds
          }
          hasCustomCardBadges={gamification.hasCustomCardBadges}
          onSave={onUpdateCardBadges}
        />
      )}
    </section>
  );
};
