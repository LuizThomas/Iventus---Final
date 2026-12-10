import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Award,
  Download,
  Check,
  Calendar,
  MapPin,
  Users,
  AlertCircle,
  Loader2,
  ShieldAlert,
  History,
  X,
  Clock,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import {
  Atividade,
  Certificado,
  Evento,
  EventoAuditLog,
  Frequencia,
  Inscricao,
  PerfilUsuario,
  StatusPresenca,
} from '../../types';
import { gerarCertificadoPDF, gerarCertificadosLotePDF } from '../../utils/pdfGenerator';
import { getEventTheme } from '../../utils/eventThemes';
import {
  canUserManageEvento,
  computeParticipantAttendancePercentage,
  getEventStartLockInfo,
  getInscriptionSessionStatus,
  getRetentionCountdownLabel,
} from '../../utils/eventHelpers';
import { ConfirmModal } from '../common/ConfirmModal';
import confetti from 'canvas-confetti';

export interface EventAttendancePayload {
  evento: Evento;
  inscriptions: Inscricao[];
  frequencias: Frequencia[];
  canManageAttendance: boolean;
}

interface AttendanceViewProps {
  eventos: Evento[];
  atividades?: Atividade[];
  certificados?: Certificado[];
  logs?: EventoAuditLog[];
  currentUserId: number;
  userRole?: PerfilUsuario;
  initialEventId?: number | null;
  onFetchEventInscriptions: (eventoId: number) => Promise<EventAttendancePayload>;
  onFetchEventLogs?: (eventoId: number) => Promise<EventoAuditLog[]>;
  onSetPresenca: (
    id_inscricao: number,
    status_presenca: StatusPresenca,
    id_atividade?: number
  ) => Promise<Frequencia>;
  onEmitirCertificado: (
    alunoNome: string,
    matricula: string,
    eventoTitulo: string,
    idInscricao?: number
  ) => Promise<Certificado>;
}

const LOG_ACTION_LABELS: Record<string, string> = {
  EVENTO_CRIADO: 'Evento criado',
  EVENTO_ATUALIZADO: 'Evento atualizado',
  CO_ORGANIZADORES_ATUALIZADOS: 'Co-organizadores atualizados',
  STATUS_ALTERADO: 'Status alterado',
  PRESENCA_REGISTRADA: 'Presença registrada',
  CERTIFICADO_EMITIDO: 'Certificado emitido',
};

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  eventos,
  atividades = [],
  certificados = [],
  logs = [],
  currentUserId,
  userRole = 'PROFESSOR',
  initialEventId,
  onFetchEventInscriptions,
  onFetchEventLogs,
  onSetPresenca,
  onEmitirCertificado,
}) => {
  // Prioritize events organized or co-organized by the logged-in user first
  const sortedEventos = useMemo(() => {
    const mine = eventos.filter((e) => canUserManageEvento(currentUserId, userRole, e));
    const others = eventos.filter((e) => !canUserManageEvento(currentUserId, userRole, e));
    return [...mine, ...others];
  }, [eventos, currentUserId, userRole]);

  const [selectedEventId, setSelectedEventId] = useState<number | null>(() => {
    if (initialEventId && eventos.some((e) => e.id_evento === initialEventId)) {
      return initialEventId;
    }
    const firstManaged = eventos.find((e) => canUserManageEvento(currentUserId, userRole, e));
    return firstManaged?.id_evento || eventos[0]?.id_evento || null;
  });

  useEffect(() => {
    if (initialEventId && eventos.some((e) => e.id_evento === initialEventId)) {
      setSelectedEventId(initialEventId);
    }
  }, [initialEventId, eventos]);

  useEffect(() => {
    if (sortedEventos.length === 0) {
      setSelectedEventId(null);
      return;
    }
    if (!selectedEventId || !sortedEventos.some((e) => e.id_evento === selectedEventId)) {
      setSelectedEventId(sortedEventos[0].id_evento);
    }
  }, [sortedEventos, selectedEventId]);

  const [eventInscriptions, setEventInscriptions] = useState<Inscricao[]>([]);
  const [eventFrequencias, setEventFrequencias] = useState<Frequencia[]>([]);
  const [canManageAttendance, setCanManageAttendance] = useState<boolean>(true);
  const [selectedEventDetail, setSelectedEventDetail] = useState<Evento | null>(null);
  const [isLoadingRoster, setIsLoadingRoster] = useState<boolean>(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [participantFilter, setParticipantFilter] = useState<'TODOS' | 'ELEGIVEIS' | 'PENDENTES'>('TODOS');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [issuingId, setIssuingId] = useState<number | null>(null);
  const [issuedCertsByInscricao, setIssuedCertsByInscricao] = useState<Record<number, Certificado>>({});
  const [isBatchIssuing, setIsBatchIssuing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [isLogsOpen, setIsLogsOpen] = useState(false);
  const [modalLogs, setModalLogs] = useState<EventoAuditLog[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [confirmBatchEmitOpen, setConfirmBatchEmitOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const loadRoster = useCallback(
    async (eventoId: number) => {
      setIsLoadingRoster(true);
      setRosterError(null);
      setEventInscriptions([]);
      setEventFrequencias([]);

      try {
        const payload = await onFetchEventInscriptions(eventoId);
        setSelectedEventDetail(payload.evento);
        setCanManageAttendance(payload.canManageAttendance);
        setEventInscriptions(payload.inscriptions);
        setEventFrequencias(payload.frequencias || []);
      } catch (err: any) {
        setRosterError(err?.message || 'Não foi possível carregar os inscritos deste evento.');
      } finally {
        setIsLoadingRoster(false);
      }
    },
    [onFetchEventInscriptions]
  );

  useEffect(() => {
    if (selectedEventId) {
      loadRoster(selectedEventId);
    }
  }, [selectedEventId, loadRoster]);

  useEffect(() => {
    if (!isLogsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLogsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLogsOpen]);

  const activeEvento =
    selectedEventDetail || sortedEventos.find((e) => e.id_evento === selectedEventId) || null;

  const eventSessions = useMemo<Atividade[]>(() => {
    if (!activeEvento) return [];
    const list = atividades.filter((a) => a.id_evento === activeEvento.id_evento);
    if (list.length > 0) return list;
    return [
      {
        id_atividade: activeEvento.id_evento * 1000,
        id_evento: activeEvento.id_evento,
        titulo: activeEvento.titulo,
        dia: activeEvento.data_formatada || activeEvento.data_inicio,
        horario: activeEvento.horario_formatado || '08:00 - 18:00',
        tipo: String(activeEvento.tipo_evento || 'Sessão Única'),
        conta_percentual: true,
        data_hora_inicio: activeEvento.data_inicio,
        data_hora_fim: activeEvento.data_fim,
        local: activeEvento.local,
        limite_vagas: activeEvento.limite_vagas || 100,
        created_at: activeEvento.created_at,
      },
    ];
  }, [atividades, activeEvento]);

  useEffect(() => {
    if (eventSessions.length === 0) {
      setSelectedSessionId(null);
      return;
    }
    if (!selectedSessionId || !eventSessions.some((s) => s.id_atividade === selectedSessionId)) {
      setSelectedSessionId(eventSessions[0].id_atividade);
    }
  }, [eventSessions, selectedSessionId]);

  const selectedSession =
    eventSessions.find((s) => s.id_atividade === selectedSessionId) || eventSessions[0] || null;

  const minPercentRequired = activeEvento?.percentual_minimo_presenca ?? 75;
  const emitsCertificates = activeEvento ? activeEvento.emite_certificado !== false : true;
  const eventStartLock = useMemo(
    () =>
      activeEvento
        ? getEventStartLockInfo(activeEvento, nowMs)
        : { isLocked: false, startMs: null, formattedStart: null, reason: null },
    [activeEvento, nowMs]
  );
  const lockMessage =
    eventStartLock.reason ||
    'O registro de presença e a emissão de certificados só são permitidos após o início do evento.';
  const canRegisterNow = canManageAttendance && !eventStartLock.isLocked;

  const participantStatsByInscricao = useMemo(() => {
    const map = new Map<
      number,
      { percentual: number; countableTotal: number; attendedCount: number; justifiedCount: number }
    >();
    for (const insc of eventInscriptions) {
      map.set(
        insc.id_inscricao,
        computeParticipantAttendancePercentage(insc, eventSessions, eventFrequencias)
      );
    }
    return map;
  }, [eventInscriptions, eventSessions, eventFrequencias]);

  // Aggregate counts across all sessions for the top summary bar
  const aggregateStats = useMemo(() => {
    let totalP = 0;
    let totalJ = 0;
    let totalF = 0;
    let totalSlots = 0;

    for (const session of eventSessions) {
      for (const insc of eventInscriptions) {
        totalSlots += 1;
        const st = getInscriptionSessionStatus(insc, eventFrequencias, session.id_atividade);
        if (st === 'P') totalP += 1;
        else if (st === 'J') totalJ += 1;
        else if (st === 'F') totalF += 1;
      }
    }

    const totalMarked = totalP + totalJ + totalF;
    const denominator = Math.max(1, totalSlots);
    return {
      totalP,
      totalJ,
      totalF,
      totalSlots,
      totalMarked,
      pctP: Math.round((totalP / denominator) * 100),
      pctJ: Math.round((totalJ / denominator) * 100),
      pctF: Math.round((totalF / denominator) * 100),
    };
  }, [eventSessions, eventInscriptions, eventFrequencias]);

  const getSessionCounts = useCallback(
    (sessionId: number) => {
      let p = 0;
      let j = 0;
      let f = 0;
      let pending = 0;
      for (const insc of eventInscriptions) {
        const st = getInscriptionSessionStatus(insc, eventFrequencias, sessionId);
        if (st === 'P') p += 1;
        else if (st === 'J') j += 1;
        else if (st === 'F') f += 1;
        else pending += 1;
      }
      return { p, j, f, pending };
    },
    [eventInscriptions, eventFrequencias]
  );

  const selectedSessionCounts = useMemo(() => {
    if (!selectedSession) return { p: 0, j: 0, f: 0, pending: 0 };
    return getSessionCounts(selectedSession.id_atividade);
  }, [selectedSession, getSessionCounts]);

  const eligibleInscriptions = useMemo(() => {
    if (!emitsCertificates) return [];
    return eventInscriptions.filter((insc) => {
      const stats = participantStatsByInscricao.get(insc.id_inscricao);
      return (stats?.percentual ?? 0) >= minPercentRequired;
    });
  }, [eventInscriptions, participantStatsByInscricao, emitsCertificates, minPercentRequired]);

  const filteredInscritos = useMemo(() => {
    return eventInscriptions.filter((insc) => {
      if (participantFilter === 'ELEGIVEIS') {
        const stats = participantStatsByInscricao.get(insc.id_inscricao);
        if ((stats?.percentual ?? 0) < minPercentRequired) return false;
      } else if (participantFilter === 'PENDENTES' && selectedSession) {
        const st = getInscriptionSessionStatus(insc, eventFrequencias, selectedSession.id_atividade);
        if (st !== null) return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          (insc.usuario_nome || '').toLowerCase().includes(q) ||
          (insc.usuario_email || '').toLowerCase().includes(q) ||
          (insc.usuario_matricula || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    eventInscriptions,
    participantFilter,
    participantStatsByInscricao,
    minPercentRequired,
    selectedSession,
    eventFrequencias,
    searchTerm,
  ]);

  const handleMarkSessionStatus = async (
    inscricao: Inscricao,
    status: StatusPresenca,
    sessionId: number
  ) => {
    const key = `${inscricao.id_inscricao}-${sessionId}`;
    if (!canManageAttendance || savingKey === key) return;
    if (eventStartLock.isLocked) {
      setFeedback({ type: 'error', message: lockMessage });
      return;
    }
    setSavingKey(key);
    setFeedback(null);

    try {
      const saved = await onSetPresenca(inscricao.id_inscricao, status, sessionId);
      setEventFrequencias((prev) => {
        const idx = prev.findIndex(
          (f) =>
            f.id_inscricao === inscricao.id_inscricao &&
            (f.id_atividade ?? inscricao.id_atividade) === sessionId
        );
        const normalized: Frequencia = {
          ...saved,
          id_atividade: saved.id_atividade ?? sessionId,
          status_presenca: saved.status_presenca || status,
        };
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = normalized;
          return copy;
        }
        return [...prev, normalized];
      });

      setEventInscriptions((prev) =>
        prev.map((item) =>
          item.id_inscricao === inscricao.id_inscricao
            ? {
                ...item,
                presente: status !== 'F',
                status_presenca: status,
                frequencia_registrada_em: saved.data_registro,
              }
            : item
        )
      );

      const statusText = status === 'P' ? 'Presente (P)' : status === 'J' ? 'Justificada (J)' : 'Falta (F)';
      setFeedback({
        type: 'success',
        message: `${inscricao.usuario_nome || 'Participante'} marcado como ${statusText}.`,
      });
      setTimeout(() => setFeedback(null), 2600);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Erro ao salvar frequência no servidor.',
      });
    } finally {
      setSavingKey(null);
    }
  };

  const findCertificateForInscription = (inscricao: Inscricao): Certificado | null => {
    if (issuedCertsByInscricao[inscricao.id_inscricao]) {
      return issuedCertsByInscricao[inscricao.id_inscricao];
    }
    if (!activeEvento) return null;

    const targetName = (inscricao.usuario_nome || '').trim().toLowerCase();
    const targetEventTitle = activeEvento.titulo.trim().toLowerCase();

    return (
      certificados.find((c) => {
        const sameEvent =
          (c.id_evento && c.id_evento === activeEvento.id_evento) ||
          c.evento_titulo?.trim().toLowerCase() === targetEventTitle;
        if (!sameEvent) return false;

        if (c.id_usuario && inscricao.id_usuario) {
          return c.id_usuario === inscricao.id_usuario;
        }
        return Boolean(targetName) && c.participante_nome?.trim().toLowerCase() === targetName;
      }) || null
    );
  };

  const handleEmitirParaAluno = async (inscricao: Inscricao) => {
    if (!canManageAttendance || !activeEvento || !emitsCertificates || issuingId === inscricao.id_inscricao) {
      return;
    }
    if (eventStartLock.isLocked) {
      setFeedback({ type: 'error', message: lockMessage });
      return;
    }
    const nome = inscricao.usuario_nome || 'Participante IFCE';
    const matricula = inscricao.usuario_matricula || '';

    setIssuingId(inscricao.id_inscricao);
    setFeedback(null);
    try {
      const cert = await onEmitirCertificado(
        nome,
        matricula,
        activeEvento.titulo,
        inscricao.id_inscricao
      );
      setIssuedCertsByInscricao((prev) => ({ ...prev, [inscricao.id_inscricao]: cert }));
      gerarCertificadoPDF(cert);
      setFeedback({
        type: 'success',
        message: `Certificado emitido para ${nome} (${cert.codigo_validacao}).`,
      });
      confetti({ particleCount: 40, spread: 50 });
      setTimeout(() => setFeedback(null), 3800);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Erro ao emitir certificado.',
      });
    } finally {
      setIssuingId(null);
    }
  };

  const handleDownloadExistingCert = (cert: Certificado) => {
    try {
      gerarCertificadoPDF(cert);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Não foi possível gerar o PDF deste certificado.',
      });
    }
  };

  const handleBatchEmitirCertificados = async () => {
    if (!canManageAttendance || !activeEvento || !emitsCertificates || isBatchIssuing) return;
    if (eventStartLock.isLocked) {
      setConfirmBatchEmitOpen(false);
      setFeedback({ type: 'error', message: lockMessage });
      return;
    }
    if (eligibleInscriptions.length === 0) {
      setConfirmBatchEmitOpen(false);
      setFeedback({
        type: 'error',
        message: `Nenhum participante atingiu o mínimo de ${minPercentRequired}% de frequência.`,
      });
      return;
    }

    setIsBatchIssuing(true);
    setFeedback(null);
    try {
      const issuedCerts: Certificado[] = [];
      for (const item of eligibleInscriptions) {
        const cert = await onEmitirCertificado(
          item.usuario_nome || 'Participante',
          item.usuario_matricula || '',
          activeEvento.titulo,
          item.id_inscricao
        );
        issuedCerts.push(cert);
        setIssuedCertsByInscricao((prev) => ({ ...prev, [item.id_inscricao]: cert }));
      }
      if (issuedCerts.length > 0) {
        gerarCertificadosLotePDF(issuedCerts, activeEvento.titulo);
      }
      setFeedback({
        type: 'success',
        message: `${issuedCerts.length} certificado(s) emitido(s) em lote para "${activeEvento.titulo}".`,
      });
      confetti({ particleCount: 70, spread: 80 });
      setTimeout(() => setFeedback(null), 4500);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Erro ao emitir certificados em lote.',
      });
    } finally {
      setIsBatchIssuing(false);
      setConfirmBatchEmitOpen(false);
    }
  };

  const handleOpenLogsModal = async () => {
    if (!activeEvento) return;
    setIsLogsOpen(true);
    const localFallback = logs.filter((l) => l.id_evento === activeEvento.id_evento);
    setModalLogs(localFallback);
    if (onFetchEventLogs) {
      setIsLoadingLogs(true);
      try {
        const fetched = await onFetchEventLogs(activeEvento.id_evento);
        setModalLogs(fetched);
      } catch {
        // Keep local fallback
      } finally {
        setIsLoadingLogs(false);
      }
    }
  };

  const theme = activeEvento ? getEventTheme(activeEvento) : null;
  const EventIcon = theme?.icon || Calendar;
  const retentionLabel = activeEvento ? getRetentionCountdownLabel(activeEvento) : null;

  return (
    <div className="space-y-4 sm:space-y-5 iv-fade-up">
      {/* Top Event Header + Search + Actions */}
      <div className="bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Left Event Identity (Matching Reference Screenshot) */}
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                theme?.iconBoxClass ||
                'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
              }`}
            >
              <EventIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 tracking-tight leading-snug">
                {activeEvento ? activeEvento.titulo : 'Controle de Frequência'}
              </h1>
              {activeEvento ? (
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>
                    Eixo {activeEvento.categoria || 'Acadêmico'} ·{' '}
                    {activeEvento.organizador_nome || 'Coordenação IFCE'}
                  </span>
                  {activeEvento.co_organizadores_nomes &&
                    activeEvento.co_organizadores_nomes.length > 0 && (
                      <span>
                        · +{activeEvento.co_organizadores_nomes.length} co-org.
                      </span>
                    )}
                  <span>·</span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-800 dark:text-emerald-400">
                    {emitsCertificates
                      ? `Certificado ≥ ${minPercentRequired}%`
                      : 'Sem emissão de certificado'}
                  </span>
                  {retentionLabel && (
                    <>
                      <span>·</span>
                      <span className="font-mono tabular-nums text-amber-800 dark:text-amber-400 font-semibold">
                        {retentionLabel}
                      </span>
                    </>
                  )}
                </p>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Nenhum evento disponível no momento.
                </p>
              )}
            </div>
          </div>

          {/* Right Controls: Event Selector + Search Bar + Logs + Batch Certificate */}
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0 w-full xl:w-auto">
            <div className="relative w-full sm:w-60">
              <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar aluno ou matrícula..."
                aria-label="Buscar participante por nome, matrícula ou e-mail"
                className="w-full pl-9 pr-3 py-2 bg-slate-100/80 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 rounded-xl border border-slate-300 dark:border-white/10 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all min-h-[40px]"
              />
            </div>

            {activeEvento && (
              <button
                type="button"
                onClick={handleOpenLogsModal}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px] whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Logs</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setConfirmBatchEmitOpen(true)}
              disabled={
                !canRegisterNow ||
                !emitsCertificates ||
                eligibleInscriptions.length === 0 ||
                isBatchIssuing
              }
              title={
                eventStartLock.isLocked
                  ? lockMessage
                  : !canManageAttendance
                  ? 'Apenas organizadores autorizados podem emitir certificados'
                  : 'Emitir certificados em lote para participantes aptos'
              }
              className="px-4 py-2 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/20 active:scale-[0.98] min-h-[40px] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 whitespace-nowrap"
            >
              {isBatchIssuing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : emitsCertificates ? (
                <Download className="w-3.5 h-3.5" />
              ) : (
                <Ban className="w-3.5 h-3.5" />
              )}
              <span>
                {emitsCertificates ? (
                  <>
                    Emitir em Lote (
                    <span className="font-mono tabular-nums">{eligibleInscriptions.length}</span>)
                  </>
                ) : (
                  'Sem certificado'
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Event Selector + Venue Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center pt-3 border-t border-slate-200 dark:border-white/10">
          <div className="lg:col-span-6">
            <select
              aria-label="Selecionar evento para controle de frequência"
              value={selectedEventId ? String(selectedEventId) : ''}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                if (nextId) {
                  setSelectedEventId(nextId);
                  setSelectedSessionId(null);
                }
              }}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-600 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 outline-none transition-all cursor-pointer min-h-[42px]"
            >
              {sortedEventos.length === 0 && <option value="">Nenhum evento disponível</option>}
              {sortedEventos.map((ev) => {
                const isCreator = ev.id_organizador === currentUserId;
                const isCoOrg =
                  !isCreator &&
                  Array.isArray(ev.co_organizadores_ids) &&
                  ev.co_organizadores_ids.includes(currentUserId);
                const roleTag = isCreator
                  ? '(Seu evento)'
                  : isCoOrg
                  ? '(Co-organizador)'
                  : '(Outro organizador)';
                return (
                  <option key={ev.id_evento} value={String(ev.id_evento)}>
                    {ev.titulo} {roleTag} — {ev.status}
                  </option>
                );
              })}
            </select>
          </div>

          {activeEvento && (
            <div className="lg:col-span-6 flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300 dark:border-white/10 text-xs text-slate-700 dark:text-slate-300 min-h-[42px]">
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums font-medium">
                <Calendar className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                {activeEvento.data_formatada || activeEvento.data_inicio}
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5 font-medium truncate">
                <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{activeEvento.local}</span>
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {eventInscriptions.length} inscritos
              </span>
            </div>
          )}
        </div>

        {/* Aggregate P / J / F Bar */}
        {activeEvento && (
          <div className="space-y-1.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-500" />
                  {aggregateStats.totalP}P Presentes
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400" />
                  {aggregateStats.totalJ}J Justificadas
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-red-700 dark:text-red-400">
                  <span className="w-2 h-2 rounded-full bg-red-600 dark:bg-red-500" />
                  {aggregateStats.totalF}F Faltas
                </span>
              </div>
              <span className="text-slate-600 dark:text-slate-400 font-semibold">
                {eventSessions.length} sessão(ões) · {eligibleInscriptions.length} apto(s) ≥ {minPercentRequired}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
              {aggregateStats.totalP > 0 && (
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${aggregateStats.pctP}%` }}
                />
              )}
              {aggregateStats.totalJ > 0 && (
                <div
                  className="h-full bg-amber-400 transition-all duration-500"
                  style={{ width: `${aggregateStats.pctJ}%` }}
                />
              )}
              {aggregateStats.totalF > 0 && (
                <div
                  className="h-full bg-red-500 transition-all duration-500"
                  style={{ width: `${aggregateStats.pctF}%` }}
                />
              )}
            </div>
          </div>
        )}

        {activeEvento && !canManageAttendance && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              Modo somente visualização: apenas o organizador criador, co-organizadores autorizados ou administradores podem registrar frequências e emitir certificados.
            </span>
          </div>
        )}

        {activeEvento && eventStartLock.isLocked && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/55 border border-amber-300 dark:border-amber-700/80 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Registro de presença e certificados bloqueados antes do início</p>
              <p className="text-amber-900 dark:text-amber-200">{eventStartLock.reason}</p>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
              : 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Main Split Matrix: Sessions (Left) + Selected Session Participants (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Left Column: Sessões (N) */}
        <div className="lg:col-span-4 bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
              Sessões (<span className="font-mono tabular-nums">{eventSessions.length}</span>)
            </h2>
            <span className="text-[11px] text-slate-600 dark:text-slate-400">
              Selecione uma atividade
            </span>
          </div>

          <div className="space-y-2.5 max-h-[340px] lg:max-h-[540px] overflow-y-auto pr-0.5">
            {eventSessions.map((session) => {
              const isSelected = selectedSession?.id_atividade === session.id_atividade;
              const counts = getSessionCounts(session.id_atividade);
              const countsPct = session.conta_percentual !== false;

              return (
                <button
                  key={session.id_atividade}
                  type="button"
                  onClick={() => setSelectedSessionId(session.id_atividade)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all duration-200 cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-600 dark:border-emerald-400/60 shadow-sm'
                      : 'bg-slate-100/75 dark:bg-slate-800/45 border-slate-300 dark:border-white/10 hover:border-emerald-500/70 dark:hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-amber-800 dark:text-amber-400 truncate">
                      {session.dia || activeEvento?.data_formatada || 'Cronograma'}
                      {session.tipo ? ` · ${session.tipo}` : ''}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        countsPct
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-800'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {countsPct ? 'Conta %' : 'Livre'}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                    {session.titulo}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 pt-0.5">
                    <span>
                      {counts.p}P · {counts.j}J · {counts.f}F
                    </span>
                    {session.horario && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Clock className="w-3 h-3 shrink-0" />
                        {session.horario}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Selected Session Roster */}
        <div className="lg:col-span-8 bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 overflow-hidden">
          {selectedSession && (
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-white/10 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-amber-800 dark:text-amber-400">
                    {selectedSession.dia || activeEvento?.data_formatada || 'Cronograma Oficial'}
                    {selectedSession.tipo ? ` · ${selectedSession.tipo}` : ''}
                    {selectedSession.horario ? ` · ${selectedSession.horario}` : ''}
                  </p>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5 leading-snug">
                    {selectedSession.titulo}
                  </h2>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono tabular-nums font-bold text-slate-700 dark:text-slate-300">
                    {selectedSessionCounts.p}P · {selectedSessionCounts.j}J · {selectedSessionCounts.f}F
                  </span>
                </div>
              </div>

              {/* Session-specific P/J/F progress bar */}
              {eventInscriptions.length > 0 && (
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                  {selectedSessionCounts.p > 0 && (
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{
                        width: `${Math.round((selectedSessionCounts.p / eventInscriptions.length) * 100)}%`,
                      }}
                    />
                  )}
                  {selectedSessionCounts.j > 0 && (
                    <div
                      className="h-full bg-amber-400 transition-all duration-300"
                      style={{
                        width: `${Math.round((selectedSessionCounts.j / eventInscriptions.length) * 100)}%`,
                      }}
                    />
                  )}
                  {selectedSessionCounts.f > 0 && (
                    <div
                      className="h-full bg-red-500 transition-all duration-300"
                      style={{
                        width: `${Math.round((selectedSessionCounts.f / eventInscriptions.length) * 100)}%`,
                      }}
                    />
                  )}
                </div>
              )}

              {/* Quick Filter Tabs */}
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/5 rounded-xl text-xs font-semibold">
                  {(
                    [
                      { id: 'TODOS', label: `Todos (${eventInscriptions.length})` },
                      { id: 'ELEGIVEIS', label: `Elegíveis ≥ ${minPercentRequired}% (${eligibleInscriptions.length})` },
                      { id: 'PENDENTES', label: `Pendentes (${selectedSessionCounts.pending})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setParticipantFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap min-h-[32px] ${
                        participantFilter === f.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-bold'
                          : 'text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {rosterError && (
            <div className="p-6 text-center text-xs text-red-600 dark:text-red-400 flex flex-col items-center gap-2">
              <AlertCircle className="w-6 h-6" />
              <p>{rosterError}</p>
            </div>
          )}

          {isLoadingRoster && (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-14 rounded-xl iv-skeleton border border-slate-200/50 dark:border-slate-800"
                />
              ))}
            </div>
          )}

          {!isLoadingRoster && !rosterError && filteredInscritos.length === 0 && (
            <div className="p-8 sm:p-12 text-center">
              <Users className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {eventInscriptions.length === 0
                  ? 'Nenhum participante inscrito neste evento'
                  : 'Nenhum participante corresponde ao filtro'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {eventInscriptions.length === 0
                  ? 'Assim que alunos se inscreverem, aparecerão aqui por sessão.'
                  : 'Ajuste a busca ou o filtro selecionado.'}
              </p>
            </div>
          )}

          {!isLoadingRoster && !rosterError && filteredInscritos.length > 0 && selectedSession && (
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {filteredInscritos.map((insc) => {
                const sessionStatus = getInscriptionSessionStatus(
                  insc,
                  eventFrequencias,
                  selectedSession.id_atividade
                );
                const stats = participantStatsByInscricao.get(insc.id_inscricao) || {
                  percentual: 0,
                  countableTotal: 1,
                  attendedCount: 0,
                  justifiedCount: 0,
                };
                const meetsCertThreshold = emitsCertificates && stats.percentual >= minPercentRequired;
                const existingCert = findCertificateForInscription(insc);
                const isIssuing = issuingId === insc.id_inscricao;
                const isSavingThis =
                  savingKey === `${insc.id_inscricao}-${selectedSession.id_atividade}`;

                return (
                  <div
                    key={`matrix-row-${insc.id_inscricao}`}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/90 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {insc.usuario_nome || 'Participante'}
                        </p>
                        {existingCert && (
                          <span className="text-[10px] font-mono font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-800">
                            {existingCert.codigo_validacao}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5">
                        Matrícula {insc.usuario_matricula || '-'} · Acumulado:{' '}
                        <span
                          className={`font-bold ${
                            stats.percentual >= minPercentRequired
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : stats.percentual > 0
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {stats.percentual}%
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 flex-wrap">
                      {/* Square P / F / J buttons */}
                      <div className="flex items-center gap-1.5" role="group" aria-label={`Presença de ${insc.usuario_nome}`}>
                        <button
                          type="button"
                          disabled={!canRegisterNow || isSavingThis}
                          onClick={() =>
                            handleMarkSessionStatus(insc, 'P', selectedSession.id_atividade)
                          }
                          title={eventStartLock.isLocked ? lockMessage : 'Presente (P)'}
                          className={`w-10 h-10 rounded-xl text-xs font-extrabold transition-all border flex items-center justify-center ${
                            !canRegisterNow
                              ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
                              : sessionStatus === 'P'
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer'
                          }`}
                        >
                          P
                        </button>
                        <button
                          type="button"
                          disabled={!canRegisterNow || isSavingThis}
                          onClick={() =>
                            handleMarkSessionStatus(insc, 'F', selectedSession.id_atividade)
                          }
                          title={eventStartLock.isLocked ? lockMessage : 'Falta (F)'}
                          className={`w-10 h-10 rounded-xl text-xs font-extrabold transition-all border flex items-center justify-center ${
                            !canRegisterNow
                              ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
                              : sessionStatus === 'F'
                              ? 'bg-red-600 text-white border-red-700 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-red-500 hover:text-red-700 dark:hover:text-red-300 cursor-pointer'
                          }`}
                        >
                          F
                        </button>
                        <button
                          type="button"
                          disabled={!canRegisterNow || isSavingThis}
                          onClick={() =>
                            handleMarkSessionStatus(insc, 'J', selectedSession.id_atividade)
                          }
                          title={eventStartLock.isLocked ? lockMessage : 'Falta Justificada (J)'}
                          className={`w-10 h-10 rounded-xl text-xs font-extrabold transition-all border flex items-center justify-center ${
                            !canRegisterNow
                              ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
                              : sessionStatus === 'J'
                              ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-amber-500 hover:text-amber-800 dark:hover:text-amber-300 cursor-pointer'
                          }`}
                        >
                          J
                        </button>
                      </div>

                      {/* Certificate Action */}
                      {existingCert ? (
                        <button
                          type="button"
                          onClick={() => handleDownloadExistingCert(existingCert)}
                          className="px-3 h-10 rounded-xl text-xs font-bold bg-[#16a34a] hover:bg-[#15803d] text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                          title="Baixar certificado em PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      ) : emitsCertificates ? (
                        <button
                          type="button"
                          onClick={() => handleEmitirParaAluno(insc)}
                          disabled={!canRegisterNow || !meetsCertThreshold || isIssuing}
                          title={
                            eventStartLock.isLocked
                              ? lockMessage
                              : meetsCertThreshold
                              ? 'Emitir certificado individual'
                              : `Requer mínimo de ${minPercentRequired}% de frequência`
                          }
                          className={`px-3 h-10 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap border transition-colors ${
                            canRegisterNow && meetsCertThreshold
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white border-emerald-300 dark:border-emerald-800 cursor-pointer'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-500 border-slate-300 dark:border-slate-700 cursor-not-allowed opacity-75'
                          }`}
                        >
                          {isIssuing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Award className="w-3.5 h-3.5" />
                          )}
                          <span>{isIssuing ? 'Emitindo...' : 'Emitir'}</span>
                        </button>
                      ) : (
                        <span className="px-2.5 h-10 rounded-xl text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 inline-flex items-center gap-1 border border-slate-300 dark:border-white/5">
                          <Ban className="w-3 h-3" />
                          Sem cert.
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Audit Logs Modal (createPortal at z-[70]) */}
      {isLogsOpen &&
        activeEvento &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3.5 sm:p-6 overflow-y-auto"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsLogsOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="attendance-logs-title"
              className="w-full max-w-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl border border-slate-300 dark:border-white/10 shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col iv-modal-in"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id="attendance-logs-title"
                    className="font-display text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2"
                  >
                    <History className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>Logs de Auditoria</span>
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                    {activeEvento.titulo}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLogsOpen(false)}
                  aria-label="Fechar logs de auditoria"
                  className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer shrink-0 border border-slate-300 dark:border-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-2.5 flex-1">
                {isLoadingLogs ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>Carregando histórico do evento...</span>
                  </div>
                ) : modalLogs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-600 dark:text-slate-400">
                    Nenhum registro de auditoria encontrado para este evento.
                  </div>
                ) : (
                  modalLogs.map((entry) => (
                    <div
                      key={entry.id_log}
                      className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300 dark:border-white/10 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {LOG_ACTION_LABELS[entry.acao] || entry.acao}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {new Date(entry.created_at).toLocaleString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-100">{entry.detalhes}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Autor: <strong className="text-slate-800 dark:text-slate-200">{entry.autor_nome}</strong>
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmModal
        isOpen={confirmBatchEmitOpen && Boolean(activeEvento)}
        variant="primary"
        title="Confirmar emissão de certificados em lote?"
        description={`Serão emitidos ${eligibleInscriptions.length} certificado(s) oficiais com código público de validação e gerado o PDF consolidado para os participantes com frequência >= ${minPercentRequired}%.`}
        highlightLabel={activeEvento ? `${activeEvento.titulo} · ${eligibleInscriptions.length} participante(s) apto(s)` : null}
        confirmLabel={`Emitir ${eligibleInscriptions.length} certificado(s)`}
        cancelLabel="Voltar"
        isLoading={isBatchIssuing}
        onCancel={() => {
          if (!isBatchIssuing) setConfirmBatchEmitOpen(false);
        }}
        onConfirm={handleBatchEmitirCertificados}
      />
    </div>
  );
};
