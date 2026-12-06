import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  Award,
  Download,
  Check,
  X,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { Inscricao, Evento, Frequencia, Certificado } from '../../types';
import { gerarCertificadoPDF, gerarCertificadosLotePDF } from '../../utils/pdfGenerator';
import confetti from 'canvas-confetti';

export interface EventAttendancePayload {
  evento: Evento;
  inscriptions: Inscricao[];
  frequencias: Frequencia[];
  canManageAttendance: boolean;
}

interface AttendanceViewProps {
  eventos: Evento[];
  certificados?: Certificado[];
  currentUserId: number;
  initialEventId?: number | null;
  onFetchEventInscriptions: (eventoId: number) => Promise<EventAttendancePayload>;
  onSetPresenca: (id_inscricao: number, presente: boolean) => Promise<Frequencia>;
  onEmitirCertificado: (
    alunoNome: string,
    matricula: string,
    eventoTitulo: string,
    idInscricao?: number
  ) => Promise<Certificado>;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  eventos,
  certificados = [],
  currentUserId,
  initialEventId,
  onFetchEventInscriptions,
  onSetPresenca,
  onEmitirCertificado,
}) => {
  // Prioritize events organized by the logged-in professor first
  const sortedEventos = useMemo(() => {
    const owned = eventos.filter((e) => e.id_organizador === currentUserId);
    const others = eventos.filter((e) => e.id_organizador !== currentUserId);
    return [...owned, ...others];
  }, [eventos, currentUserId]);

  const [selectedEventId, setSelectedEventId] = useState<number | null>(() => {
    if (initialEventId && eventos.some((e) => e.id_evento === initialEventId)) {
      return initialEventId;
    }
    const firstOwned = eventos.find((e) => e.id_organizador === currentUserId);
    return firstOwned?.id_evento || eventos[0]?.id_evento || null;
  });

  // Sync external deep-links (e.g. clicking "Gerenciar Presença" from Dashboard or My Events)
  useEffect(() => {
    if (initialEventId && eventos.some((e) => e.id_evento === initialEventId)) {
      setSelectedEventId(initialEventId);
    }
  }, [initialEventId, eventos]);

  // Ensure selectedEventId stays valid when events list updates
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
  const [attendanceMap, setAttendanceMap] = useState<Record<number, boolean | null>>({});
  const [canManageAttendance, setCanManageAttendance] = useState<boolean>(true);
  const [selectedEventDetail, setSelectedEventDetail] = useState<Evento | null>(null);
  const [isLoadingRoster, setIsLoadingRoster] = useState<boolean>(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<
    'TODOS' | 'PRESENTES' | 'AUSENTES' | 'PENDENTES'
  >('TODOS');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [issuingId, setIssuingId] = useState<number | null>(null);
  const [issuedCertsByInscricao, setIssuedCertsByInscricao] = useState<Record<number, Certificado>>(
    {}
  );
  const [isBatchIssuing, setIsBatchIssuing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadRoster = useCallback(
    async (eventoId: number) => {
      setIsLoadingRoster(true);
      setRosterError(null);
      setEventInscriptions([]); // Clear previous event roster so lists never mix
      setAttendanceMap({});

      try {
        const payload = await onFetchEventInscriptions(eventoId);
        setSelectedEventDetail(payload.evento);
        setCanManageAttendance(payload.canManageAttendance);
        setEventInscriptions(payload.inscriptions);

        const nextMap: Record<number, boolean | null> = {};
        for (const insc of payload.inscriptions) {
          nextMap[insc.id_inscricao] =
            insc.presente === true ? true : insc.presente === false ? false : null;
        }
        for (const freq of payload.frequencias || []) {
          nextMap[freq.id_inscricao] = Boolean(freq.presente);
        }
        setAttendanceMap(nextMap);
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

  const activeEvento =
    selectedEventDetail || sortedEventos.find((e) => e.id_evento === selectedEventId) || null;

  const getAttendanceState = (inscricaoId: number): boolean | null => {
    return attendanceMap[inscricaoId] ?? null;
  };

  const totalCount = eventInscriptions.length;
  const presentCount = eventInscriptions.filter(
    (i) => getAttendanceState(i.id_inscricao) === true
  ).length;
  const absentCount = eventInscriptions.filter(
    (i) => getAttendanceState(i.id_inscricao) === false
  ).length;
  const pendingCount = totalCount - presentCount - absentCount;

  const filteredInscritos = eventInscriptions.filter((i) => {
    const state = getAttendanceState(i.id_inscricao);
    if (attendanceFilter === 'PRESENTES' && state !== true) return false;
    if (attendanceFilter === 'AUSENTES' && state !== false) return false;
    if (attendanceFilter === 'PENDENTES' && state !== null) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        (i.usuario_nome || '').toLowerCase().includes(q) ||
        (i.usuario_email || '').toLowerCase().includes(q) ||
        (i.usuario_matricula || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleMarkAttendance = async (inscricao: Inscricao, presente: boolean) => {
    if (!canManageAttendance || savingId === inscricao.id_inscricao) return;
    setSavingId(inscricao.id_inscricao);
    setFeedback(null);

    try {
      const saved = await onSetPresenca(inscricao.id_inscricao, presente);
      setAttendanceMap((prev) => ({
        ...prev,
        [inscricao.id_inscricao]: Boolean(saved.presente),
      }));
      setEventInscriptions((prev) =>
        prev.map((item) =>
          item.id_inscricao === inscricao.id_inscricao
            ? {
                ...item,
                presente: Boolean(saved.presente),
                frequencia_registrada_em: saved.data_registro,
              }
            : item
        )
      );
      setFeedback({
        type: 'success',
        message: `${inscricao.usuario_nome || 'Participante'} marcado como ${
          presente ? 'Presente' : 'Ausente'
        } em "${activeEvento?.titulo}".`,
      });
      setTimeout(() => setFeedback(null), 3200);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Erro ao salvar frequência no servidor.',
      });
    } finally {
      setSavingId(null);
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
    if (!canManageAttendance || !activeEvento || issuingId === inscricao.id_inscricao) return;
    const nome = inscricao.usuario_nome || 'Participante IFCE';
    const matricula = inscricao.usuario_matricula || 'N/A';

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
        message: `Certificado emitido e PDF gerado para ${nome} (${cert.codigo_validacao}).`,
      });
      confetti({ particleCount: 40, spread: 50 });
      setTimeout(() => setFeedback(null), 4000);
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
    if (!canManageAttendance || !activeEvento || isBatchIssuing) return;
    const eligible = eventInscriptions.filter(
      (i) => getAttendanceState(i.id_inscricao) === true
    );
    if (eligible.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Nenhum participante com presença confirmada neste evento.',
      });
      return;
    }

    setIsBatchIssuing(true);
    setFeedback(null);
    try {
      const issuedCerts: Certificado[] = [];
      for (const item of eligible) {
        const cert = await onEmitirCertificado(
          item.usuario_nome || 'Participante',
          item.usuario_matricula || 'N/A',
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
        message: `${issuedCerts.length} certificado(s) emitido(s) e PDF em lote gerado para "${activeEvento.titulo}"!`,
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
    }
  };

  const renderStatusLabel = (state: boolean | null) => {
    if (state === true) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Presente</span>
        </span>
      );
    }
    if (state === false) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Ausente</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Não registrado</span>
      </span>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      {/* Header + Event Selector */}
      <div className="bg-white/80 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-200/80 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              Inscritos e Controle de Frequência
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Selecione um evento para visualizar exclusivamente seus inscritos, registrar presença e emitir certificados.
            </p>
          </div>

          <button
            type="button"
            onClick={handleBatchEmitirCertificados}
            disabled={!canManageAttendance || presentCount === 0 || isBatchIssuing}
            className="w-full lg:w-auto justify-center px-4 py-2.5 bg-gradient-to-r from-slate-900 to-slate-800 dark:from-[#16a34a] dark:to-emerald-600 hover:from-slate-800 hover:to-slate-700 dark:hover:from-[#15803d] dark:hover:to-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-2 cursor-pointer transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/20 active:scale-[0.98] min-h-[42px] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 whitespace-nowrap"
          >
            {isBatchIssuing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Emitir Certificados em Lote (<span className="font-mono tabular-nums">{presentCount}</span>)</span>
          </button>
        </div>

        {/* Event Selector Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end pt-3 border-t border-slate-100 dark:border-white/10">
          <div className="lg:col-span-6">
            <label
              htmlFor="attendance-event-select"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Selecionar Evento
            </label>
            <select
              id="attendance-event-select"
              value={selectedEventId ? String(selectedEventId) : ''}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                if (nextId) setSelectedEventId(nextId);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm font-semibold text-slate-900 dark:text-slate-100 outline-none transition-all cursor-pointer min-h-[44px]"
            >
              {sortedEventos.length === 0 && <option value="">Nenhum evento disponível</option>}
              {sortedEventos.map((ev) => {
                const isMine = ev.id_organizador === currentUserId;
                return (
                  <option key={ev.id_evento} value={String(ev.id_evento)}>
                    {ev.titulo} {isMine ? '(Seu evento)' : '(Outro organizador)'} — {ev.status}
                  </option>
                );
              })}
            </select>
          </div>

          {activeEvento && (
            <div className="lg:col-span-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 min-h-[44px]">
              <span className="inline-flex items-center gap-1.5 font-medium font-mono tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                {activeEvento.data_formatada || activeEvento.data_inicio}
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5 font-medium truncate">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{activeEvento.local}</span>
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {activeEvento.modalidade}
              </span>
            </div>
          )}
        </div>

        {/* Read-only notice when inspecting event owned by another coordinator */}
        {activeEvento && !canManageAttendance && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              Modo somente visualização: apenas o professor organizador deste evento ou um administrador pode alterar presenças e emitir certificados.
            </span>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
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

      {/* Summary Strip for Selected Event */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setAttendanceFilter('TODOS')}
          className={`text-left p-3.5 sm:p-4 rounded-2xl border backdrop-blur-xl iv-zenith-card shadow-lg shadow-slate-900/[0.04] dark:shadow-black/25 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl cursor-pointer ${
            attendanceFilter === 'TODOS'
              ? 'bg-slate-100/90 dark:bg-slate-800/90 border-slate-400 dark:border-slate-500'
              : 'bg-white/80 dark:bg-slate-900/75 border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Total Inscritos
          </span>
          <p className="text-2xl font-extrabold font-mono text-slate-900 dark:text-slate-50 tabular-nums mt-1">
            {totalCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setAttendanceFilter('PRESENTES')}
          className={`text-left p-3.5 sm:p-4 rounded-2xl border backdrop-blur-xl iv-zenith-card shadow-lg shadow-slate-900/[0.04] dark:shadow-black/25 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl cursor-pointer ${
            attendanceFilter === 'PRESENTES'
              ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-500/60'
              : 'bg-white/80 dark:bg-slate-900/75 border-slate-200/80 dark:border-white/10 hover:border-emerald-300 dark:hover:border-emerald-500/40'
          }`}
        >
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Presentes
          </span>
          <p className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {presentCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setAttendanceFilter('AUSENTES')}
          className={`text-left p-3.5 sm:p-4 rounded-2xl border backdrop-blur-xl iv-zenith-card shadow-lg shadow-slate-900/[0.04] dark:shadow-black/25 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl cursor-pointer ${
            attendanceFilter === 'AUSENTES'
              ? 'bg-red-50/90 dark:bg-red-950/60 border-red-300 dark:border-red-600/60'
              : 'bg-white/80 dark:bg-slate-900/75 border-slate-200/80 dark:border-white/10 hover:border-red-300 dark:hover:border-red-500/40'
          }`}
        >
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Ausentes
          </span>
          <p className="text-2xl font-extrabold font-mono text-red-600 dark:text-red-400 tabular-nums mt-1">
            {absentCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setAttendanceFilter('PENDENTES')}
          className={`text-left p-3.5 sm:p-4 rounded-2xl border backdrop-blur-xl iv-zenith-card shadow-lg shadow-slate-900/[0.04] dark:shadow-black/25 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl cursor-pointer ${
            attendanceFilter === 'PENDENTES'
              ? 'bg-amber-50/90 dark:bg-amber-950/60 border-amber-300 dark:border-amber-500/60'
              : 'bg-white/80 dark:bg-slate-900/75 border-slate-200/80 dark:border-white/10 hover:border-amber-300 dark:hover:border-amber-500/40'
          }`}
        >
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Não Registrados
          </span>
          <p className="text-2xl font-extrabold font-mono text-amber-700 dark:text-amber-400 tabular-nums mt-1">
            {pendingCount}
          </p>
        </button>
      </div>

      {/* Roster Panel */}
      <div className="bg-white/80 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-200/80 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome, e-mail ou matrícula..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50/80 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all min-h-[40px]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100/80 dark:bg-slate-800/80 rounded-xl overflow-x-auto text-xs font-semibold">
            {(
              [
                { id: 'TODOS', label: 'Todos' },
                { id: 'PRESENTES', label: 'Presentes' },
                { id: 'AUSENTES', label: 'Ausentes' },
                { id: 'PENDENTES', label: 'Pendentes' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAttendanceFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg transition-all duration-300 cursor-pointer whitespace-nowrap min-h-[32px] ${
                  attendanceFilter === f.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {rosterError && (
          <div className="p-6 text-center text-xs text-red-600 dark:text-red-400 flex flex-col items-center gap-2">
            <AlertCircle className="w-6 h-6" />
            <p>{rosterError}</p>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoadingRoster && (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 rounded-xl iv-skeleton border border-slate-200/50 dark:border-slate-800"
              />
            ))}
          </div>
        )}

        {/* Empty Roster */}
        {!isLoadingRoster && !rosterError && filteredInscritos.length === 0 && (
          <div className="p-8 sm:p-12 text-center">
            <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {totalCount === 0
                ? 'Nenhum participante inscrito neste evento'
                : 'Nenhum inscrito corresponde ao filtro aplicado'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {totalCount === 0
                ? 'Assim que participantes se inscreverem, a lista aparecerá aqui.'
                : 'Altere a busca ou o filtro de frequência para visualizar outros registros.'}
            </p>
          </div>
        )}

        {/* Mobile Cards (< md) */}
        {!isLoadingRoster && !rosterError && filteredInscritos.length > 0 && (
          <div className="md:hidden p-3.5 space-y-3">
            {filteredInscritos.map((inscricao) => {
              const state = getAttendanceState(inscricao.id_inscricao);
              const isSaving = savingId === inscricao.id_inscricao;

              return (
                <div
                  key={`m-att-${inscricao.id_inscricao}`}
                  className="bg-white/80 dark:bg-slate-800/60 backdrop-blur-xl rounded-2xl border border-slate-200/80 dark:border-white/10 iv-zenith-card shadow-lg shadow-slate-900/[0.04] dark:shadow-black/25 hover:shadow-xl transition-all duration-300 ease-out p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-900 dark:text-slate-50 text-sm truncate">
                        {inscricao.usuario_nome || 'Participante'}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {inscricao.usuario_email || 'E-mail não informado'}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        Matrícula: {inscricao.usuario_matricula || 'S/N'} ·{' '}
                        {new Date(inscricao.data_inscricao).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    {renderStatusLabel(state)}
                  </div>

                  {canManageAttendance && (
                    <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleMarkAttendance(inscricao, true)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] border transition-colors ${
                            state === true
                              ? 'bg-[#16a34a] text-white border-[#15803d]'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                          }`}
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>Presente</span>
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleMarkAttendance(inscricao, false)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px] border transition-colors ${
                            state === false
                              ? 'bg-red-600 text-white border-red-700'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-red-400'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Ausente</span>
                        </button>
                      </div>

                      {(() => {
                        const existingCert = findCertificateForInscription(inscricao);
                        const isIssuing = issuingId === inscricao.id_inscricao;

                        if (existingCert) {
                          return (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-700 dark:text-emerald-300 px-1">
                                <span>Emitido:</span>
                                <span className="font-bold">{existingCert.codigo_validacao}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDownloadExistingCert(existingCert)}
                                className="w-full py-2 rounded-xl text-xs font-bold bg-[#16a34a] hover:bg-[#15803d] text-white cursor-pointer min-h-[40px] flex items-center justify-center gap-1.5"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Baixar PDF do Certificado</span>
                              </button>
                            </div>
                          );
                        }

                        return (
                          <button
                            type="button"
                            onClick={() => handleEmitirParaAluno(inscricao)}
                            disabled={state !== true || isIssuing}
                            className={`w-full py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] flex items-center justify-center gap-1.5 ${
                              state === true
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            {isIssuing ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Award className="w-3.5 h-3.5" />
                            )}
                            <span>{isIssuing ? 'Emitindo PDF...' : 'Emitir e Baixar PDF'}</span>
                          </button>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Desktop Table (>= md) */}
        {!isLoadingRoster && !rosterError && filteredInscritos.length > 0 && (
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Participante</th>
                  <th className="px-5 py-3.5">Matrícula / Registro</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-center">Marcar Frequência</th>
                  <th className="px-5 py-3.5 text-right">Certificado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {filteredInscritos.map((inscricao) => {
                  const state = getAttendanceState(inscricao.id_inscricao);
                  const isSaving = savingId === inscricao.id_inscricao;

                  return (
                    <tr
                      key={`att-${inscricao.id_inscricao}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                          {inscricao.usuario_nome || 'Participante'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {inscricao.usuario_email || 'Sem e-mail'}
                        </p>
                      </td>

                      <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <p>{inscricao.usuario_matricula || 'S/N'}</p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {new Date(inscricao.data_inscricao).toLocaleDateString('pt-BR')}
                        </p>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {renderStatusLabel(state)}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            disabled={!canManageAttendance || isSaving}
                            onClick={() => handleMarkAttendance(inscricao, true)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all duration-300 border whitespace-nowrap ${
                              !canManageAttendance
                                ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                                : state === true
                                ? 'bg-[#16a34a] text-white border-[#15803d] shadow-xs cursor-pointer'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Presente</span>
                          </button>

                          <button
                            type="button"
                            disabled={!canManageAttendance || isSaving}
                            onClick={() => handleMarkAttendance(inscricao, false)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all duration-300 border whitespace-nowrap ${
                              !canManageAttendance
                                ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                                : state === false
                                ? 'bg-red-600 text-white border-red-700 shadow-xs cursor-pointer'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-red-400 hover:text-red-700 dark:hover:text-red-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer'
                            }`}
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Ausente</span>
                          </button>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {(() => {
                          const existingCert = findCertificateForInscription(inscricao);
                          const isIssuing = issuingId === inscricao.id_inscricao;

                          if (existingCert) {
                            return (
                              <div className="inline-flex items-center gap-2">
                                <span
                                  className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-1 rounded-md border border-emerald-200 dark:border-emerald-800"
                                  title="Certificado já emitido"
                                >
                                  {existingCert.codigo_validacao}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadExistingCert(existingCert)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#16a34a] hover:bg-[#15803d] text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Baixar PDF</span>
                                </button>
                              </div>
                            );
                          }

                          return (
                            <button
                              type="button"
                              onClick={() => handleEmitirParaAluno(inscricao)}
                              disabled={!canManageAttendance || state !== true || isIssuing}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-300 inline-flex items-center gap-1.5 whitespace-nowrap ${
                                canManageAttendance && state === true
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white border border-emerald-200 dark:border-emerald-800 hover:scale-[1.02] active:scale-[0.98] cursor-pointer'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 border border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-60'
                              }`}
                            >
                              {isIssuing ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Award className="w-3.5 h-3.5" />
                              )}
                              <span>{isIssuing ? 'Emitindo...' : 'Emitir e Baixar'}</span>
                            </button>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
