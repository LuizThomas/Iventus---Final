import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Filter,
  MessageSquareText,
  Search,
  Star,
  User as UserIcon,
  Award,
} from 'lucide-react';
import { Evento, EventoFeedback, Usuario } from '../../types';
import { canUserManageEvento } from '../../utils/eventHelpers';

interface EventFeedbacksViewProps {
  feedbacks: EventoFeedback[];
  eventos: Evento[];
  currentUser: Usuario;
}

export const EventFeedbacksView: React.FC<EventFeedbacksViewProps> = ({
  feedbacks,
  eventos,
  currentUser,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEventoId, setSelectedEventoId] = useState<string>('TODOS');
  const [ratingFilter, setRatingFilter] = useState<'TODAS' | '5' | '4_PLUS' | '1_3'>('TODAS');

  const isAdmin = currentUser.perfil === 'ADMINISTRADOR';

  const eventsById = useMemo(() => {
    const map = new Map<number, Evento>();
    eventos.forEach((ev) => map.set(ev.id_evento, ev));
    return map;
  }, [eventos]);

  const scopedFeedbacks = useMemo(() => {
    return feedbacks
      .filter((fb) => {
        if (isAdmin) return true;
        const ev = eventsById.get(fb.id_evento);
        if (ev && canUserManageEvento(currentUser.id_usuario, currentUser.perfil, ev)) {
          return true;
        }
        return fb.organizador_id === currentUser.id_usuario;
      })
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
  }, [feedbacks, isAdmin, eventsById, currentUser.id_usuario, currentUser.perfil]);

  const availableEvents = useMemo(() => {
    const map = new Map<number, string>();
    scopedFeedbacks.forEach((fb) => {
      const ev = eventsById.get(fb.id_evento);
      map.set(fb.id_evento, ev?.titulo || `Evento #${fb.id_evento}`);
    });
    if (!isAdmin) {
      eventos
        .filter((e) => canUserManageEvento(currentUser.id_usuario, currentUser.perfil, e))
        .forEach((e) => map.set(e.id_evento, e.titulo));
    }
    return Array.from(map.entries()).map(([id, titulo]) => ({ id, titulo }));
  }, [scopedFeedbacks, eventsById, isAdmin, eventos, currentUser.id_usuario, currentUser.perfil]);

  const filteredFeedbacks = useMemo(() => {
    return scopedFeedbacks.filter((fb) => {
      if (selectedEventoId !== 'TODOS' && String(fb.id_evento) !== selectedEventoId) {
        return false;
      }
      if (ratingFilter === '5' && fb.nota !== 5) return false;
      if (ratingFilter === '4_PLUS' && fb.nota < 4) return false;
      if (ratingFilter === '1_3' && fb.nota > 3) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const ev = eventsById.get(fb.id_evento);
        const haystacks = [
          ev?.titulo || '',
          fb.usuario_nome || '',
          fb.usuario_email || '',
          fb.comentario || '',
        ];
        return haystacks.some((item) => item.toLowerCase().includes(q));
      }

      return true;
    });
  }, [scopedFeedbacks, selectedEventoId, ratingFilter, searchTerm, eventsById]);

  const stats = useMemo(() => {
    const total = filteredFeedbacks.length;
    if (total === 0) {
      return { total: 0, average: 0, checkInRate: 0, distinctEvents: 0 };
    }
    const sum = filteredFeedbacks.reduce((acc, fb) => acc + Number(fb.nota || 0), 0);
    const checkIns = filteredFeedbacks.filter((fb) => fb.check_in_confirmado).length;
    const distinctEvents = new Set(filteredFeedbacks.map((fb) => fb.id_evento)).size;
    return {
      total,
      average: Number((sum / total).toFixed(1)),
      checkInRate: Math.round((checkIns / total) * 100),
      distinctEvents,
    };
  }, [filteredFeedbacks]);

  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            Feedbacks e Avaliações dos Eventos
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            {isAdmin
              ? 'Visão consolidada de todas as notas e comentários enviados pelos participantes na plataforma.'
              : 'Acompanhe as avaliações, notas e comentários enviados pelos participantes nos seus eventos.'}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100/80 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/25 text-xs font-bold text-emerald-800 dark:text-emerald-300 self-start sm:self-auto whitespace-nowrap">
          <MessageSquareText className="w-4 h-4 shrink-0" />
          <span>
            {scopedFeedbacks.length}{' '}
            {scopedFeedbacks.length === 1 ? 'avaliação recebida' : 'avaliações recebidas'}
          </span>
        </span>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Total</span>
            <MessageSquareText className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1.5">
            {stats.total}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            Feedbacks filtrados
          </p>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Nota Média</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {stats.total > 0 ? stats.average.toFixed(1) : '—'}
            <span className="text-xs font-normal text-slate-600 dark:text-slate-500 ml-1">/ 5.0</span>
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            Satisfação geral
          </p>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Check-in</span>
            <CheckCircle2 className="w-4 h-4 text-sky-700 dark:text-sky-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-sky-800 dark:text-sky-400 mt-1.5">
            {stats.checkInRate}%
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            Confirmaram presença
          </p>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Eventos</span>
            <Award className="w-4 h-4 text-violet-700 dark:text-violet-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-violet-800 dark:text-violet-400 mt-1.5">
            {stats.distinctEvents}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            Com avaliações
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-sm p-3 sm:p-4 flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por evento, participante ou comentário..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 min-h-[38px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:w-auto">
          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Filtrar por evento"
              value={selectedEventoId}
              onChange={(e) => setSelectedEventoId(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-600 cursor-pointer min-h-[38px]"
            >
              <option value="TODOS">Todos os eventos</option>
              {availableEvents.map((ev) => (
                <option key={ev.id} value={String(ev.id)}>
                  {ev.titulo}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Filtrar por nota"
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value as any)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-slate-800/80 font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-600 cursor-pointer min-h-[38px]"
          >
            <option value="TODAS">Todas as notas</option>
            <option value="5">5 estrelas</option>
            <option value="4_PLUS">4 ou 5 estrelas</option>
            <option value="1_3">1 a 3 estrelas (atenção)</option>
          </select>
        </div>
      </div>

      {/* Feedback Cards */}
      {filteredFeedbacks.length === 0 ? (
        <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-10 text-center space-y-2">
          <MessageSquareText className="w-9 h-9 text-slate-400 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Nenhum feedback encontrado
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            {scopedFeedbacks.length === 0
              ? 'Ainda não há avaliações enviadas pelos participantes para os eventos exibidos neste perfil.'
              : 'Tente ajustar os filtros de busca, evento ou nota selecionada.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {filteredFeedbacks.map((fb) => {
            const ev = eventsById.get(fb.id_evento);
            const eventTitle = ev?.titulo || `Evento #${fb.id_evento}`;
            const formattedDate = new Date(fb.created_at).toLocaleDateString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            });

            return (
              <article
                key={fb.id_feedback}
                className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 leading-snug line-clamp-2">
                        {eventTitle}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        {ev?.categoria && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold">
                            {ev.categoria}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Calendar className="w-3 h-3 shrink-0" />
                          {formattedDate}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`Nota ${fb.nota} de 5`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= fb.nota
                                ? 'text-amber-500 fill-amber-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-mono font-bold text-amber-800 dark:text-amber-300 mt-0.5 tabular-nums">
                        {fb.nota}.0 / 5
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/50 border border-slate-300/80 dark:border-white/10">
                    {fb.comentario?.trim() ? (
                      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed break-words">
                        “{fb.comentario.trim()}”
                      </p>
                    ) : (
                      <p className="text-xs italic text-slate-600 dark:text-slate-400">
                        Participante registrou apenas a avaliação por estrelas.
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <UserIcon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-200 truncate">
                        {fb.usuario_nome || `Participante #${fb.id_usuario}`}
                      </p>
                      {fb.usuario_email && (
                        <p className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                          {fb.usuario_email}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold shrink-0 ${
                      fb.check_in_confirmado
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-400 border border-slate-300 dark:border-white/10'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>
                      {fb.check_in_confirmado ? 'Check-in confirmado' : 'Sem check-in'}
                    </span>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
