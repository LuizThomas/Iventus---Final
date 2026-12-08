import React, { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Users,
  CheckCircle2,
  Award,
  Star,
  Download,
  X,
  Calendar,
  MapPin,
  TrendingUp,
  History,
  ArrowUpRight,
  Loader2,
  FileText,
} from 'lucide-react';
import {
  Atividade,
  Certificado,
  Evento,
  EventoAuditLog,
  EventoFeedback,
  Frequencia,
  Inscricao,
  Usuario,
} from '../../types';
import { getEventTheme } from '../../utils/eventThemes';
import { canUserManageEvento, getRetentionCountdownLabel } from '../../utils/eventHelpers';
import { gerarRelatorioEventoPDF, RelatorioSessaoResumo } from '../../utils/pdfGenerator';
import { EventAttendancePayload } from './AttendanceView';

interface ReportsDashboardViewProps {
  currentUser: Usuario;
  eventos: Evento[];
  atividades: Atividade[];
  inscricoes: Inscricao[];
  frequencias: Frequencia[];
  certificados: Certificado[];
  feedbacks: EventoFeedback[];
  logs: EventoAuditLog[];
  onFetchEventInscriptions?: (eventoId: number) => Promise<EventAttendancePayload>;
  onFetchEventLogs?: (eventoId: number) => Promise<EventoAuditLog[]>;
}

interface EventMetrics {
  evento: Evento;
  inscritosCount: number;
  vagas: number;
  ocupacaoPct: number;
  totalP: number;
  totalJ: number;
  totalF: number;
  presencaPct: number;
  certificadosCount: number;
  notaMedia: number | null;
  totalFeedbacks: number;
  sessoes: RelatorioSessaoResumo[];
}

export const ReportsDashboardView: React.FC<ReportsDashboardViewProps> = ({
  currentUser,
  eventos,
  atividades,
  inscricoes,
  frequencias,
  certificados,
  feedbacks,
  logs,
  onFetchEventInscriptions,
  onFetchEventLogs,
}) => {
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'PUBLICADO' | 'ENCERRADO' | 'CANCELADO'>(
    'TODOS'
  );
  const [modalLogs, setModalLogs] = useState<EventoAuditLog[]>([]);
  const [modalRosterInscriptions, setModalRosterInscriptions] = useState<Inscricao[] | null>(null);
  const [modalRosterFreqs, setModalRosterFreqs] = useState<Frequencia[] | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const isAdmin = currentUser.perfil === 'ADMINISTRADOR';

  // Scoped events: Admin sees all; Professor sees created + co-organized
  const scopedEventos = useMemo(() => {
    if (isAdmin) return eventos;
    return eventos.filter((ev) => canUserManageEvento(currentUser.id_usuario, currentUser.perfil, ev));
  }, [eventos, isAdmin, currentUser.id_usuario, currentUser.perfil]);

  const computeMetricsForEvent = useMemo(() => {
    return (
      ev: Evento,
      overrideInscriptions?: Inscricao[] | null,
      overrideFreqs?: Frequencia[] | null
    ): EventMetrics => {
      const confirmedInsc = (overrideInscriptions || inscricoes).filter(
        (i) =>
          i.status === 'CONFIRMADA' &&
          (i.evento_id === ev.id_evento ||
            i.evento_titulo?.trim().toLowerCase() === ev.titulo.trim().toLowerCase())
      );

      const inscritosCount = Math.max(confirmedInsc.length, ev.inscritos_count || 0);
      const vagas = Math.max(1, ev.limite_vagas || 100);
      const ocupacaoPct = Math.min(100, Math.round((inscritosCount / vagas) * 100));

      const evActivities = atividades.filter((a) => a.id_evento === ev.id_evento);
      const sessionsList: Atividade[] =
        evActivities.length > 0
          ? evActivities
          : [
              {
                id_atividade: ev.id_evento * 1000,
                id_evento: ev.id_evento,
                titulo: ev.titulo,
                tipo: String(ev.tipo_evento || 'Sessão Única'),
                dia: ev.data_formatada || ev.data_inicio,
                horario: ev.horario_formatado || '',
                conta_percentual: true,
                data_hora_inicio: ev.data_inicio,
                data_hora_fim: ev.data_fim,
                local: ev.local,
                limite_vagas: ev.limite_vagas || 100,
                created_at: ev.created_at,
              },
            ];

      const freqsPool = overrideFreqs || frequencias;
      let totalP = 0;
      let totalJ = 0;
      let totalF = 0;

      const sessoesResumo: RelatorioSessaoResumo[] = sessionsList.map((sess) => {
        let p = 0;
        let j = 0;
        let f = 0;

        for (const insc of confirmedInsc) {
          const freq = freqsPool.find(
            (fr) =>
              fr.id_inscricao === insc.id_inscricao &&
              (fr.id_atividade ?? insc.id_atividade) === sess.id_atividade
          );
          const status =
            freq?.status_presenca ||
            (freq ? (freq.presente ? 'P' : 'F') : null) ||
            (insc.id_atividade === sess.id_atividade || sessionsList.length === 1
              ? insc.status_presenca || (insc.presente === true ? 'P' : insc.presente === false ? 'F' : null)
              : null);

          if (status === 'P') p += 1;
          else if (status === 'J') j += 1;
          else if (status === 'F') f += 1;
        }

        totalP += p;
        totalJ += j;
        totalF += f;

        return {
          titulo: sess.titulo,
          dia: sess.dia || ev.data_formatada || ev.data_inicio,
          horario: sess.horario || '',
          contaPercentual: sess.conta_percentual !== false,
          presentes: p,
          justificadas: j,
          faltas: f,
        };
      });

      const markedTotal = totalP + totalJ + totalF;
      const presencaPct =
        markedTotal > 0 ? Math.round(((totalP + totalJ) / markedTotal) * 100) : 0;

      const certs = certificados.filter(
        (c) =>
          c.id_evento === ev.id_evento ||
          c.evento_titulo?.trim().toLowerCase() === ev.titulo.trim().toLowerCase()
      );

      const fbs = feedbacks.filter((fb) => fb.id_evento === ev.id_evento);
      const notaMedia =
        fbs.length > 0
          ? Number((fbs.reduce((acc, item) => acc + item.nota, 0) / fbs.length).toFixed(1))
          : null;

      return {
        evento: ev,
        inscritosCount,
        vagas,
        ocupacaoPct,
        totalP,
        totalJ,
        totalF,
        presencaPct,
        certificadosCount: certs.length,
        notaMedia,
        totalFeedbacks: fbs.length,
        sessoes: sessoesResumo,
      };
    };
  }, [inscricoes, atividades, frequencias, certificados, feedbacks]);

  // Platform-wide averages across all visible events for comparative benchmarking
  const siteAverages = useMemo(() => {
    const baseEvents = eventos.filter((e) => e.status !== 'RASCUNHO');
    if (baseEvents.length === 0) {
      return {
        mediaInscritosPorEvento: 0,
        mediaOcupacaoPct: 0,
        mediaPresencaPct: 0,
        mediaCertificadosPorEvento: 0,
        mediaNotaGeral: null as number | null,
      };
    }

    const metricsAll = baseEvents.map((ev) => computeMetricsForEvent(ev));
    const sumInsc = metricsAll.reduce((acc, m) => acc + m.inscritosCount, 0);
    const sumOcup = metricsAll.reduce((acc, m) => acc + m.ocupacaoPct, 0);
    const withPres = metricsAll.filter((m) => m.totalP + m.totalJ + m.totalF > 0);
    const sumPres = withPres.reduce((acc, m) => acc + m.presencaPct, 0);
    const sumCert = metricsAll.reduce((acc, m) => acc + m.certificadosCount, 0);
    const allNotas = feedbacks.map((f) => f.nota);

    return {
      mediaInscritosPorEvento: Math.round(sumInsc / baseEvents.length),
      mediaOcupacaoPct: Math.round(sumOcup / baseEvents.length),
      mediaPresencaPct: withPres.length > 0 ? Math.round(sumPres / withPres.length) : 0,
      mediaCertificadosPorEvento: Number((sumCert / baseEvents.length).toFixed(1)),
      mediaNotaGeral:
        allNotas.length > 0
          ? Number((allNotas.reduce((a, b) => a + b, 0) / allNotas.length).toFixed(1))
          : null,
    };
  }, [eventos, computeMetricsForEvent, feedbacks]);

  const scopedMetrics = useMemo(() => {
    return scopedEventos
      .filter((ev) => (statusFilter === 'TODOS' ? true : ev.status === statusFilter))
      .map((ev) => computeMetricsForEvent(ev));
  }, [scopedEventos, statusFilter, computeMetricsForEvent]);

  const summaryKPIs = useMemo(() => {
    const totalEvents = scopedMetrics.length;
    const totalInsc = scopedMetrics.reduce((acc, m) => acc + m.inscritosCount, 0);
    const totalP = scopedMetrics.reduce((acc, m) => acc + m.totalP, 0);
    const totalJ = scopedMetrics.reduce((acc, m) => acc + m.totalJ, 0);
    const totalF = scopedMetrics.reduce((acc, m) => acc + m.totalF, 0);
    const marked = totalP + totalJ + totalF;
    const avgPresenca = marked > 0 ? Math.round(((totalP + totalJ) / marked) * 100) : 0;
    const totalCerts = scopedMetrics.reduce((acc, m) => acc + m.certificadosCount, 0);

    const rated = scopedMetrics.filter((m) => m.notaMedia !== null);
    const avgNota =
      rated.length > 0
        ? Number((rated.reduce((acc, m) => acc + (m.notaMedia || 0), 0) / rated.length).toFixed(1))
        : null;

    return { totalEvents, totalInsc, totalP, totalJ, totalF, avgPresenca, totalCerts, avgNota };
  }, [scopedMetrics]);

  // Axis breakdown for comparative bar visualization
  const axisDistribution = useMemo(() => {
    const map = new Map<string, { axis: string; events: number; inscritos: number }>();
    for (const m of scopedMetrics) {
      const axis = m.evento.categoria || 'Outros';
      const existing = map.get(axis) || { axis, events: 0, inscritos: 0 };
      existing.events += 1;
      existing.inscritos += m.inscritosCount;
      map.set(axis, existing);
    }
    const items = Array.from(map.values()).sort((a, b) => b.inscritos - a.inscritos);
    const maxInsc = Math.max(1, ...items.map((i) => i.inscritos));
    return items.map((item) => ({
      ...item,
      widthPct: Math.max(8, Math.round((item.inscritos / maxInsc) * 100)),
    }));
  }, [scopedMetrics]);

  const selectedEvento = useMemo(
    () => scopedEventos.find((e) => e.id_evento === selectedEventId) || null,
    [scopedEventos, selectedEventId]
  );

  const selectedModalMetrics = useMemo(() => {
    if (!selectedEvento) return null;
    return computeMetricsForEvent(selectedEvento, modalRosterInscriptions, modalRosterFreqs);
  }, [selectedEvento, computeMetricsForEvent, modalRosterInscriptions, modalRosterFreqs]);

  useEffect(() => {
    if (!selectedEventId) {
      setModalLogs([]);
      setModalRosterInscriptions(null);
      setModalRosterFreqs(null);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEventId(null);
    };
    window.addEventListener('keydown', onKeyDown);

    const localLogs = logs.filter((l) => l.id_evento === selectedEventId);
    setModalLogs(localLogs);

    let cancelled = false;
    const loadDetails = async () => {
      setIsLoadingDetail(true);
      try {
        const [rosterRes, logsRes] = await Promise.all([
          onFetchEventInscriptions ? onFetchEventInscriptions(selectedEventId).catch(() => null) : null,
          onFetchEventLogs ? onFetchEventLogs(selectedEventId).catch(() => null) : null,
        ]);
        if (cancelled) return;
        if (rosterRes) {
          setModalRosterInscriptions(rosterRes.inscriptions);
          setModalRosterFreqs(rosterRes.frequencias);
        }
        if (logsRes) {
          setModalLogs(logsRes);
        }
      } finally {
        if (!cancelled) setIsLoadingDetail(false);
      }
    };

    loadDetails();

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedEventId, logs, onFetchEventInscriptions, onFetchEventLogs]);

  const handleDownloadPDF = () => {
    if (!selectedModalMetrics) return;
    gerarRelatorioEventoPDF({
      evento: selectedModalMetrics.evento,
      emitidoPor: currentUser.nome,
      inscritosConfirmados: selectedModalMetrics.inscritosCount,
      taxaOcupacaoPct: selectedModalMetrics.ocupacaoPct,
      taxaPresencaPct: selectedModalMetrics.presencaPct,
      totalPresentes: selectedModalMetrics.totalP,
      totalJustificadas: selectedModalMetrics.totalJ,
      totalFaltas: selectedModalMetrics.totalF,
      certificadosEmitidos: selectedModalMetrics.certificadosCount,
      notaMedia: selectedModalMetrics.notaMedia,
      totalFeedbacks: selectedModalMetrics.totalFeedbacks,
      siteAverages,
      sessoes: selectedModalMetrics.sessoes,
      logs: modalLogs,
    });
  };

  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Dashboard e Relatórios</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1">
            {isAdmin
              ? 'Análise institucional comparativa entre todos os eventos da plataforma IFCE Iventus.'
              : 'Indicadores de adesão, presença e desempenho comparativo dos eventos sob sua coordenação.'}
          </p>
        </div>

        <select
          aria-label="Filtrar relatórios por status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white/95 dark:bg-slate-900/75 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-sm outline-none focus:border-emerald-600 cursor-pointer min-h-[40px] w-full sm:w-auto"
        >
          <option value="TODOS">Todos os status ({scopedEventos.length})</option>
          <option value="PUBLICADO">Publicados ativos</option>
          <option value="ENCERRADO">Encerrados</option>
          <option value="CANCELADO">Cancelados</option>
        </select>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Eventos Analisados</span>
            <Calendar className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1.5">
            {summaryKPIs.totalEvents}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            {summaryKPIs.totalInsc} inscrições totais
          </p>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Presença Média (P+J)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-800 dark:text-emerald-400 mt-1.5">
            {summaryKPIs.avgPresenca}%
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            Média do site: {siteAverages.mediaPresencaPct}%
          </p>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Certificados Emitidos</span>
            <Award className="w-4 h-4 text-sky-700 dark:text-sky-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-sky-800 dark:text-sky-400 mt-1.5">
            {summaryKPIs.totalCerts}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            Média/evento: {siteAverages.mediaCertificadosPorEvento}
          </p>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Avaliação Média</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {summaryKPIs.avgNota !== null ? summaryKPIs.avgNota.toFixed(1) : '—'}
            <span className="text-xs font-normal text-slate-600 dark:text-slate-500 ml-1">/ 5.0</span>
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            Média site: {siteAverages.mediaNotaGeral !== null ? siteAverages.mediaNotaGeral.toFixed(1) : '—'}
          </p>
        </div>
      </div>

      {/* Comparative Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Left: Comparative Event vs Site Average Bar Chart */}
        <div className="lg:col-span-7 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Comparativo: Presença vs. Média da Plataforma</span>
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Linha tracejada indica a média institucional de presença ({siteAverages.mediaPresencaPct}%)
              </p>
            </div>
          </div>

          {scopedMetrics.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 py-8 text-center">
              Nenhum evento encontrado para o filtro atual.
            </p>
          ) : (
            <div className="space-y-3 relative">
              {scopedMetrics.slice(0, 6).map((m) => {
                const diff = m.presencaPct - siteAverages.mediaPresencaPct;
                return (
                  <button
                    key={`chart-${m.evento.id_evento}`}
                    type="button"
                    onClick={() => setSelectedEventId(m.evento.id_evento)}
                    className="w-full text-left group cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                        {m.evento.titulo}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] shrink-0 text-slate-700 dark:text-slate-300">
                        <strong>{m.presencaPct}%</strong>{' '}
                        <span
                          className={
                            diff >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          ({diff >= 0 ? `+${diff}` : diff}%)
                        </span>
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-700"
                        style={{ width: `${Math.max(4, m.presencaPct)}%` }}
                      />
                      {siteAverages.mediaPresencaPct > 0 && (
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-slate-900/80 dark:bg-white/80"
                          style={{ left: `${Math.min(99, siteAverages.mediaPresencaPct)}%` }}
                          title={`Média do site: ${siteAverages.mediaPresencaPct}%`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Participação por Eixo + P/J/F Distribution */}
        <div className="lg:col-span-5 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 sm:p-5 shadow-sm space-y-4">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
              Participação por Eixo Acadêmico
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Volume de inscritos confirmados e distribuição P / J / F
            </p>
          </div>

          <div className="space-y-2.5">
            {axisDistribution.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-400 py-4 text-center">
                Sem dados por eixo ainda.
              </p>
            ) : (
              axisDistribution.map((axis) => (
                <div key={axis.axis} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Eixo {axis.axis} ({axis.events})
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                      {axis.inscritos} inscritos
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all duration-700"
                      style={{ width: `${axis.widthPct}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-emerald-800 dark:text-emerald-400 font-bold">
                {summaryKPIs.totalP}P
              </span>
              <span className="text-amber-800 dark:text-amber-400 font-bold">
                {summaryKPIs.totalJ}J
              </span>
              <span className="text-red-700 dark:text-red-400 font-bold">
                {summaryKPIs.totalF}F
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
              {(() => {
                const denom = Math.max(1, summaryKPIs.totalP + summaryKPIs.totalJ + summaryKPIs.totalF);
                return (
                  <>
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${Math.round((summaryKPIs.totalP / denom) * 100)}%` }}
                    />
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.round((summaryKPIs.totalJ / denom) * 100)}%` }}
                    />
                    <div
                      className="h-full bg-red-500"
                      style={{ width: `${Math.round((summaryKPIs.totalF / denom) * 100)}%` }}
                    />
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Clickable Event Report Cards */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            Relatórios Individuais por Evento
          </h2>
          <span className="text-xs text-slate-600 dark:text-slate-400">
            Clique em um evento para abrir o relatório detalhado e gerar PDF timbrado
          </span>
        </div>

        {scopedMetrics.length === 0 ? (
          <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-10 text-center text-xs text-slate-600 dark:text-slate-400">
            Nenhum evento disponível para exibição de relatório.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {scopedMetrics.map((m) => {
              const theme = getEventTheme(m.evento);
              const TypeIcon = theme.icon;
              const retention = getRetentionCountdownLabel(m.evento);

              return (
                <button
                  key={m.evento.id_evento}
                  type="button"
                  onClick={() => setSelectedEventId(m.evento.id_evento)}
                  className="text-left bg-white/95 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card hover:border-emerald-500/70 dark:hover:border-emerald-400/50 shadow-lg shadow-slate-900/[0.04] dark:shadow-black/30 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 p-4 sm:p-5 flex flex-col justify-between gap-4 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${theme.iconBoxClass}`}
                      >
                        <TypeIcon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors line-clamp-2 leading-snug">
                          {m.evento.titulo}
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                          Eixo {m.evento.categoria || 'Acadêmico'} ·{' '}
                          {m.evento.organizador_nome || 'Coordenação IFCE'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300/80 dark:border-white/5">
                        <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                          Inscritos
                        </p>
                        <p className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {m.inscritosCount}/{m.vagas}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300/80 dark:border-white/5">
                        <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                          Presença (P+J)
                        </p>
                        <p className="text-sm font-extrabold font-mono tabular-nums text-emerald-800 dark:text-emerald-400 mt-0.5">
                          {m.presencaPct}%
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300/80 dark:border-white/5">
                        <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                          Certificados
                        </p>
                        <p className="text-sm font-extrabold font-mono tabular-nums text-sky-800 dark:text-sky-400 mt-0.5">
                          {m.certificadosCount}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300/80 dark:border-white/5">
                        <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                          Nota Média
                        </p>
                        <p className="text-sm font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
                          {m.notaMedia !== null ? `${m.notaMedia.toFixed(1)}/5` : '—'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 truncate">
                      {retention || `${m.sessoes.length} sessão(ões)`}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-800 dark:text-emerald-400 shrink-0">
                      <span>Ver Relatório</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Detailed Report Modal (createPortal at z-[70]) */}
      {selectedModalMetrics &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3.5 sm:p-6 overflow-y-auto"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedEventId(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="event-report-modal-title"
              className="w-full max-w-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl border border-slate-300 dark:border-white/10 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col iv-modal-in"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-800 dark:text-emerald-400">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span>Relatório Analítico do Evento</span>
                    {isLoadingDetail && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  </div>
                  <h2
                    id="event-report-modal-title"
                    className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 leading-snug mt-0.5"
                  >
                    {selectedModalMetrics.evento.titulo}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Eixo {selectedModalMetrics.evento.categoria || 'Acadêmico'} ·{' '}
                    {selectedModalMetrics.evento.organizador_nome || 'Coordenação IFCE'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    className="px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer min-h-[38px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar Relatório em PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEventId(null)}
                    aria-label="Fechar relatório do evento"
                    className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
                {/* Metadata Strip */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700 dark:text-slate-300 p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300 dark:border-white/10">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    {selectedModalMetrics.evento.data_formatada || selectedModalMetrics.evento.data_inicio}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    {selectedModalMetrics.evento.local}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    {selectedModalMetrics.inscritosCount}/{selectedModalMetrics.vagas} vagas (
                    {selectedModalMetrics.ocupacaoPct}%)
                  </span>
                </div>

                {/* Comparative Metrics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/60 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Presença Acumulada (P + J)
                      </span>
                      <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                        {selectedModalMetrics.presencaPct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${selectedModalMetrics.presencaPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      Média do site: {siteAverages.mediaPresencaPct}% · {selectedModalMetrics.totalP}P ·{' '}
                      {selectedModalMetrics.totalJ}J · {selectedModalMetrics.totalF}F
                    </p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/60 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Ocupação & Certificados
                      </span>
                      <span className="font-mono font-bold text-sky-800 dark:text-sky-400 tabular-nums">
                        {selectedModalMetrics.ocupacaoPct}% · {selectedModalMetrics.certificadosCount} cert.
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-500 rounded-full"
                        style={{ width: `${selectedModalMetrics.ocupacaoPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      Média ocupação site: {siteAverages.mediaOcupacaoPct}% · Nota média:{' '}
                      {selectedModalMetrics.notaMedia !== null
                        ? `${selectedModalMetrics.notaMedia.toFixed(1)}/5`
                        : '—'}
                    </p>
                  </div>
                </div>

                {/* Sessions Table */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Desempenho por Sessão / Subatividade ({selectedModalMetrics.sessoes.length})
                  </h3>
                  <div className="rounded-xl border border-slate-300 dark:border-white/10 overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[460px]">
                      <thead className="bg-slate-100/90 dark:bg-slate-800/70 border-b border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-400 font-semibold">
                        <tr>
                          <th className="px-3.5 py-2.5">Sessão</th>
                          <th className="px-3.5 py-2.5">Data / Horário</th>
                          <th className="px-3.5 py-2.5">Regra</th>
                          <th className="px-3.5 py-2.5 text-right">P / J / F</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                        {selectedModalMetrics.sessoes.map((sess, idx) => (
                          <tr key={idx}>
                            <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                              {sess.titulo}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {sess.dia} {sess.horario ? `· ${sess.horario}` : ''}
                            </td>
                            <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                              {sess.contaPercentual ? 'Conta %' : 'Livre'}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                              <span className="text-emerald-700 dark:text-emerald-400">{sess.presentes}P</span> ·{' '}
                              <span className="text-amber-700 dark:text-amber-400">{sess.justificadas}J</span> ·{' '}
                              <span className="text-red-700 dark:text-red-400">{sess.faltas}F</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Audit Logs */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" />
                    <span>Histórico de Auditoria ({modalLogs.length})</span>
                  </h3>
                  {modalLogs.length === 0 ? (
                    <p className="text-xs text-slate-600 dark:text-slate-400 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/40">
                      Nenhum registro de auditoria disponível para este evento.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {modalLogs.slice(0, 10).map((entry) => (
                        <div
                          key={entry.id_log}
                          className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/50 border border-slate-300/80 dark:border-white/5 text-xs flex flex-col gap-0.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <strong className="text-emerald-800 dark:text-emerald-300">
                              {entry.autor_nome}
                            </strong>
                            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {new Date(entry.created_at).toLocaleString('pt-BR')}
                            </span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-200">{entry.detalhes}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
