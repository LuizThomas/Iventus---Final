import React, { useState, useMemo } from 'react';
import {
  Calendar,
  MapPin,
  Heart,
  ChevronRight,
  TicketX,
  Search,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  ClipboardCheck,
  Star,
  Loader2,
  Award,
} from 'lucide-react';
import { Inscricao, Evento, PerfilUsuario, EventoFeedback } from '../../types';
import { EventBanner } from '../../utils/eventImages';
import { getEventTheme } from '../../utils/eventThemes';
import { XP_PER_FEEDBACK } from '../../utils/gamification';
import { canUserManageEvento, getRetentionCountdownLabel } from '../../utils/eventHelpers';

interface MyRegistrationsViewProps {
  inscricoes: Inscricao[];
  eventos: Evento[];
  favoritos: number[];
  onToggleFavorito: (id_evento: number) => void;
  onOpenDetails: (evento: Evento) => void;
  onCancelarInscricao: (id_inscricao: number) => void;
  userRole?: PerfilUsuario;
  currentUserId?: number;
  onOpenAttendanceForEvent?: (eventoId: number) => void;
  feedbacks?: EventoFeedback[];
  onSubmitFeedback?: (
    eventoId: number,
    payload: { nota: number; comentario?: string; check_in_confirmado?: boolean }
  ) => Promise<void>;
}

export const MyRegistrationsView: React.FC<MyRegistrationsViewProps> = ({
  inscricoes,
  eventos,
  favoritos,
  onToggleFavorito,
  onOpenDetails,
  onCancelarInscricao,
  userRole = 'PARTICIPANTE',
  currentUserId,
  onOpenAttendanceForEvent,
  feedbacks = [],
  onSubmitFeedback,
}) => {
  const [viewMode, setViewMode] = useState<'minhas' | 'gestao'>('minhas');
  const [selectedEventId, setSelectedEventId] = useState<string>('TODOS');
  const [searchTerm, setSearchTerm] = useState('');
  const [quickOpenEventId, setQuickOpenEventId] = useState<number | null>(null);
  const [quickRatings, setQuickRatings] = useState<Record<number, number>>({});
  const [quickComments, setQuickComments] = useState<Record<number, string>>({});
  const [submittingEventId, setSubmittingEventId] = useState<number | null>(null);

  const activeInscricoes = useMemo(
    () => inscricoes.filter((i) => i.status === 'CONFIRMADA'),
    [inscricoes]
  );

  // Personal registrations of the logged-in user (same for PARTICIPANTE, PROFESSOR, ADMINISTRADOR)
  const myOwnInscricoes = useMemo(
    () =>
      activeInscricoes.filter((insc) =>
        currentUserId ? insc.id_usuario === currentUserId : false
      ),
    [activeInscricoes, currentUserId]
  );

  // Scoped management view by role without granting unauthorized permissions
  const scopedEventosForFilter = useMemo(() => {
    if (userRole === 'PROFESSOR' && currentUserId !== undefined) {
      return eventos.filter((e) => canUserManageEvento(currentUserId, userRole, e));
    }
    return eventos;
  }, [eventos, userRole, currentUserId]);

  const ownedEventIds = useMemo(() => {
    if (currentUserId === undefined) return new Set<number>();
    return new Set(
      eventos
        .filter((e) => canUserManageEvento(currentUserId, userRole, e))
        .map((e) => e.id_evento)
    );
  }, [eventos, currentUserId, userRole]);

  const roleFilteredInscricoes = useMemo(() => {
    return activeInscricoes.filter((insc) => {
      if (userRole === 'PARTICIPANTE') {
        if (currentUserId && insc.id_usuario !== currentUserId) return false;
      } else if (userRole === 'PROFESSOR') {
        const isOwnedEvent = insc.evento_id ? ownedEventIds.has(insc.evento_id) : false;
        if (!isOwnedEvent) return false;
      }

      if (selectedEventId !== 'TODOS' && String(insc.evento_id) !== selectedEventId) {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          (insc.usuario_nome || '').toLowerCase().includes(q) ||
          (insc.usuario_email || '').toLowerCase().includes(q) ||
          (insc.evento_titulo || '').toLowerCase().includes(q) ||
          (insc.usuario_matricula || '').toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [activeInscricoes, userRole, currentUserId, ownedEventIds, selectedEventId, searchTerm]);

  const renderAttendanceStatus = (presente?: boolean | null) => {
    if (presente === true) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Presente</span>
        </span>
      );
    }
    if (presente === false) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Ausente</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Não registrada</span>
      </span>
    );
  };

  const isStaff = userRole === 'PROFESSOR' || userRole === 'ADMINISTRADOR';
  const showPersonalCards = userRole === 'PARTICIPANTE' || viewMode === 'minhas';

  // =========================================================================
  // PERSONAL REGISTRATIONS VIEW (Identical for Participante, Professor & Admin)
  // =========================================================================
  if (showPersonalCards) {
    return (
      <div className="space-y-5 sm:space-y-6 iv-fade-up">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              Minhas Inscrições
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1">
              Acompanhe suas participações confirmadas nos eventos do IFCE e sua frequência registrada.
            </p>
          </div>

          {isStaff && (
            <div className="flex items-center gap-1 p-1 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-sm self-start lg:self-auto overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setViewMode('minhas')}
                className="px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-slate-800 text-emerald-900 dark:text-emerald-300 shadow-xs border border-emerald-300 dark:border-white/10 transition-all duration-300 ease-out cursor-pointer whitespace-nowrap min-h-[36px]"
              >
                Minhas Inscrições (<span className="font-mono tabular-nums">{myOwnInscricoes.length}</span>)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gestao')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100 transition-all duration-300 ease-out cursor-pointer whitespace-nowrap min-h-[36px]"
              >
                {userRole === 'ADMINISTRADOR' ? 'Todas da Instituição' : 'Inscritos nos Meus Eventos'}
              </button>
            </div>
          )}
        </div>

        {myOwnInscricoes.length === 0 ? (
          <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300 dark:border-white/15 shadow-lg p-8 sm:p-12 text-center">
            <TicketX className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="font-display text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200">
              Nenhuma inscrição ativa
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              Você ainda não se inscreveu em nenhuma atividade científica. Navegue pelo catálogo para garantir sua vaga!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {myOwnInscricoes.map((inscricao, index) => {
              const evento =
                eventos.find((e) => e.id_evento === inscricao.evento_id) ||
                eventos.find((e) => e.titulo === inscricao.evento_titulo);
              const isFav = evento ? favoritos.includes(evento.id_evento) : false;
              const theme = getEventTheme(
                evento || {
                  titulo: inscricao.evento_titulo || '',
                  tipo_evento: null,
                  categoria: null,
                }
              );
              const TypeIcon = theme.icon;
              const workload = evento?.carga_horaria || 20;

              return (
                <div
                  key={`reg-${inscricao.id_inscricao}-${index}`}
                  className={`${theme.cardTintClass} backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card ${theme.cardHoverBorderClass} shadow-xl shadow-slate-900/[0.05] dark:shadow-black/35 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 ease-out flex flex-col overflow-hidden group`}
                >
                  {/* Illuminated Top Accent Strip */}
                  <div className={`h-1.5 w-full bg-gradient-to-r ${theme.topAccentGradient} shrink-0`} />

                  <div className="relative h-44 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-white/10 overflow-hidden">
                    <EventBanner
                      evento={
                        evento || {
                          titulo: inscricao.evento_titulo || '',
                          id_evento: inscricao.evento_id || 0,
                          modalidade: inscricao.evento_modalidade || 'Presencial',
                        }
                      }
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-slate-950/30 pointer-events-none" />

                    <span
                      className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border shadow-sm ${theme.bannerBadgeClass}`}
                    >
                      <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[165px]">{theme.shortLabel}</span>
                    </span>

                    {evento && (
                      <button
                        type="button"
                        onClick={() => onToggleFavorito(evento.id_evento)}
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 dark:bg-slate-900/90 backdrop-blur-xs shadow-sm border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-600 hover:text-red-600 hover:scale-110 transition-all cursor-pointer min-h-[32px] min-w-[32px]"
                        aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isFav ? 'text-red-600 fill-red-600' : 'text-slate-600 dark:text-slate-300'
                          }`}
                        />
                      </button>
                    )}

                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs ${
                          inscricao.evento_modalidade === 'Online'
                            ? 'bg-amber-500/90 text-slate-950'
                            : 'bg-blue-600/90 text-white'
                        }`}
                      >
                        {inscricao.evento_modalidade || 'Presencial'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/80 backdrop-blur-xs text-emerald-300 border border-white/15 text-[10px] font-mono font-bold tabular-nums">
                        <Award className="w-3 h-3 shrink-0" />
                        {workload}h
                      </span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3 sm:space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBoxClass}`}
                        >
                          <TypeIcon className="w-4 h-4" />
                        </span>
                        <h2
                          className={`font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 ${theme.titleHoverClass} transition-colors line-clamp-2 leading-snug`}
                        >
                          {inscricao.evento_titulo}
                        </h2>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                          <span className="truncate font-mono tabular-nums">
                            {inscricao.evento_data || 'Programação IFCE'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                          <span className="truncate">{inscricao.evento_local || 'Campus Cedro - IFCE'}</span>
                        </div>
                        <div className="pt-1 flex items-center justify-between">
                          <span className="text-slate-600 dark:text-slate-400">Frequência:</span>
                          {renderAttendanceStatus(inscricao.presente)}
                        </div>
                        {evento && (
                          <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                            <span>Certificação:</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                              {evento.emite_certificado === false
                                ? 'Sem certificado'
                                : `Mín. ${evento.percentual_minimo_presenca ?? 75}%`}
                            </span>
                          </div>
                        )}
                        {evento && getRetentionCountdownLabel(evento) && (
                          <div className="text-[11px] font-mono tabular-nums text-amber-800 dark:text-amber-400 font-semibold">
                            Arquivo do evento · {getRetentionCountdownLabel(evento)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                      {evento && inscricao.presente === true && onSubmitFeedback && (() => {
                        const existingFb = feedbacks.find(
                          (f) => f.id_evento === evento.id_evento && (!currentUserId || f.id_usuario === currentUserId)
                        );
                        const isQuickOpen = quickOpenEventId === evento.id_evento;
                        const activeStars = quickRatings[evento.id_evento] ?? existingFb?.nota ?? 5;
                        const activeComment = quickComments[evento.id_evento] ?? existingFb?.comentario ?? '';
                        const isBusy = submittingEventId === evento.id_evento;

                        if (existingFb && !isQuickOpen) {
                          return (
                            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-[11px]">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-3.5 h-3.5 ${
                                      s <= existingFb.nota
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-300 dark:text-slate-700'
                                    }`}
                                  />
                                ))}
                                <span className="ml-1 font-bold text-emerald-700 dark:text-emerald-300">
                                  +{XP_PER_FEEDBACK} XP
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setQuickOpenEventId(evento.id_evento)}
                                className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                              >
                                Editar
                              </button>
                            </div>
                          );
                        }

                        if (!isQuickOpen) {
                          return (
                            <button
                              type="button"
                              onClick={() => setQuickOpenEventId(evento.id_evento)}
                              className="w-full py-1.5 px-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200/80 dark:border-amber-700/50 text-amber-800 dark:text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                              <span>Check-in & Avaliar (+{XP_PER_FEEDBACK} XP)</span>
                            </button>
                          );
                        }

                        return (
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-white/10 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() =>
                                      setQuickRatings((prev) => ({ ...prev, [evento.id_evento]: s }))
                                    }
                                    className="cursor-pointer p-0.5"
                                    aria-label={`Avaliar com ${s} estrelas`}
                                  >
                                    <Star
                                      className={`w-4 h-4 ${
                                        s <= activeStars
                                          ? 'text-amber-400 fill-amber-400'
                                          : 'text-slate-300 dark:text-slate-600'
                                      }`}
                                    />
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => setQuickOpenEventId(null)}
                                className="text-[10px] font-semibold text-slate-500 hover:underline cursor-pointer"
                              >
                                Fechar
                              </button>
                            </div>
                            <input
                              type="text"
                              value={activeComment}
                              onChange={(e) =>
                                setQuickComments((prev) => ({
                                  ...prev,
                                  [evento.id_evento]: e.target.value,
                                }))
                              }
                              placeholder="Comentário rápido (opcional)..."
                              maxLength={400}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 text-[11px] text-slate-800 dark:text-slate-100 outline-none"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setSubmittingEventId(evento.id_evento);
                                try {
                                  await onSubmitFeedback(evento.id_evento, {
                                    nota: activeStars,
                                    comentario: activeComment.trim(),
                                    check_in_confirmado: true,
                                  });
                                  setQuickOpenEventId(null);
                                } finally {
                                  setSubmittingEventId(null);
                                }
                              }}
                              className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                              <span>{existingFb ? 'Atualizar' : `Enviar (+${XP_PER_FEEDBACK} XP)`}</span>
                            </button>
                          </div>
                        );
                      })()}

                      <div className="flex items-center justify-between gap-2">
                        {evento && (
                          <button
                            type="button"
                            onClick={() => onOpenDetails(evento)}
                            className="text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 text-xs font-bold flex items-center gap-1 group/btn cursor-pointer py-1"
                          >
                            <span>Ver detalhes</span>
                            <ChevronRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onCancelarInscricao(inscricao.id_inscricao)}
                          className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline py-1 cursor-pointer min-h-[32px] flex items-center"
                        >
                          Cancelar inscrição
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // PROFESSOR & ADMINISTRADOR MANAGEMENT VIEW (Inscrições nos Eventos)
  // =========================================================================
  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            Inscrições
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {userRole === 'ADMINISTRADOR'
              ? 'Visualização consolidada das inscrições confirmadas em todos os eventos da instituição.'
              : 'Acompanhe os participantes inscritos nos eventos que você coordena.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-sm overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setViewMode('minhas')}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100 transition-all duration-300 ease-out cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              Minhas Inscrições (<span className="font-mono tabular-nums">{myOwnInscricoes.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('gestao')}
              className="px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-slate-800 text-emerald-900 dark:text-emerald-300 shadow-xs border border-emerald-300 dark:border-white/10 transition-all duration-300 ease-out cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              {userRole === 'ADMINISTRADOR' ? 'Todas da Instituição' : 'Inscritos nos Meus Eventos'}
            </button>
          </div>

          {userRole === 'PROFESSOR' && onOpenAttendanceForEvent && (
            <button
              type="button"
              onClick={() => {
                const targetId =
                  selectedEventId !== 'TODOS'
                    ? Number(selectedEventId)
                    : scopedEventosForFilter[0]?.id_evento;
                if (targetId) onOpenAttendanceForEvent(targetId);
              }}
              className="px-4 py-2.5 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[42px] whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Ir para Controle de Presença</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.05] dark:shadow-black/25 p-3.5 sm:p-4 flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="w-4 h-4 text-slate-600 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar participante, e-mail ou evento..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 transition-all min-h-[40px]"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer min-h-[40px]"
          >
            <option value="TODOS">
              {userRole === 'PROFESSOR' ? 'Todos os meus eventos' : 'Todos os eventos'}
            </option>
            {scopedEventosForFilter.map((ev) => (
              <option key={ev.id_evento} value={String(ev.id_evento)}>
                {ev.titulo}
              </option>
            ))}
          </select>

          <span className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-300 dark:border-white/10 text-xs font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-300 text-center whitespace-nowrap">
            {roleFilteredInscricoes.length} inscrições
          </span>
        </div>
      </div>

      {/* Empty State */}
      {roleFilteredInscricoes.length === 0 ? (
        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300 dark:border-white/15 shadow-lg p-8 sm:p-12 text-center">
          <Users className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="font-display text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200">
            Nenhuma inscrição encontrada
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Não há inscrições confirmadas para os filtros selecionados.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards (< md) */}
          <div className="md:hidden space-y-3">
            {roleFilteredInscricoes.map((insc) => (
              <div
                key={`m-insc-staff-${insc.id_inscricao}`}
                className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-lg shadow-slate-900/[0.05] dark:shadow-black/25 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {insc.usuario_nome || 'Participante'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                      {insc.usuario_email || insc.usuario_matricula || 'Sem e-mail'}
                    </p>
                  </div>
                  {renderAttendanceStatus(insc.presente)}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs space-y-1">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {insc.evento_titulo}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    Inscrito em {new Date(insc.data_inscricao).toLocaleDateString('pt-BR')}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  {userRole === 'PROFESSOR' &&
                  insc.evento_id &&
                  ownedEventIds.has(insc.evento_id) &&
                  onOpenAttendanceForEvent ? (
                    <button
                      type="button"
                      onClick={() => onOpenAttendanceForEvent(insc.evento_id!)}
                      className="text-xs font-bold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Gerenciar Presença
                    </button>
                  ) : (
                    <span />
                  )}

                  {userRole === 'ADMINISTRADOR' && (
                    <button
                      type="button"
                      onClick={() => onCancelarInscricao(insc.id_inscricao)}
                      className="text-xs font-bold text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      Cancelar inscrição
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.05] dark:shadow-black/30 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-100/90 dark:bg-slate-800/60 border-b border-slate-300 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <tr>
                    <th className="px-5 py-3.5">Participante</th>
                    <th className="px-5 py-3.5">Evento</th>
                    <th className="px-5 py-3.5">Data Inscrição</th>
                    <th className="px-5 py-3.5">Frequência</th>
                    <th className="px-5 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {roleFilteredInscricoes.map((insc) => {
                    const evento = eventos.find((e) => e.id_evento === insc.evento_id);
                    const isOwned = insc.evento_id ? ownedEventIds.has(insc.evento_id) : false;

                    return (
                      <tr
                        key={`dt-insc-staff-${insc.id_inscricao}`}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                            {insc.usuario_nome || 'Participante'}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {insc.usuario_email || 'Sem e-mail'} ·{' '}
                            <span className="font-mono">{insc.usuario_matricula || 'S/M'}</span>
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                            {insc.evento_titulo}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {insc.evento_modalidade || 'Presencial'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {new Date(insc.data_inscricao).toLocaleDateString('pt-BR')}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          {renderAttendanceStatus(insc.presente)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            {userRole === 'PROFESSOR' && isOwned && onOpenAttendanceForEvent && (
                              <button
                                type="button"
                                onClick={() => onOpenAttendanceForEvent(insc.evento_id!)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold cursor-pointer"
                              >
                                Presença
                              </button>
                            )}
                            {evento && (
                              <button
                                type="button"
                                onClick={() => onOpenDetails(evento)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                              >
                                Evento
                              </button>
                            )}
                            {userRole === 'ADMINISTRADOR' && (
                              <button
                                type="button"
                                onClick={() => onCancelarInscricao(insc.id_inscricao)}
                                className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 text-xs font-semibold cursor-pointer"
                              >
                                Cancelar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
