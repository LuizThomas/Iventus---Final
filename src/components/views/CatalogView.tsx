import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  MapPin,
  Heart,
  ChevronRight,
  Plus,
  Users,
  Edit2,
  FolderKanban,
  LayoutGrid,
  ShieldCheck,
  X,
  Clock,
  Award,
  Trash2,
  AlertTriangle,
  Loader2,
  History,
} from 'lucide-react';
import { Evento, PerfilUsuario, TipoEvento } from '../../types';
import { EventBanner } from '../../utils/eventImages';
import { EVENT_TYPES, getEventTheme } from '../../utils/eventThemes';
import { openLegalDocumentModal } from '../../utils/accessibility';
import {
  canUserManageEvento,
  isUserEventoCreatorOrAdmin,
  getRetentionCountdownLabel,
} from '../../utils/eventHelpers';
import { ProfessorEventsView } from './ProfessorEventsView';

interface CatalogViewProps {
  eventos: Evento[];
  favoritos: number[];
  onToggleFavorito: (id_evento: number) => void;
  onOpenDetails: (evento: Evento) => void;
  onQuickInscrever: (id_evento: number) => void;
  inscricoesIds: number[];
  userRole?: PerfilUsuario;
  currentUserId?: number;
  onOpenCreateModal?: () => void;
  onOpenEditModal?: (evento: Evento, initialTab?: 'dados' | 'logs') => void;
  onDeleteEvento?: (id_evento: number) => Promise<void> | void;
  onOpenAttendanceForEvent?: (eventoId: number) => void;
  initialMode?: 'catalogo' | 'gestao';
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  eventos,
  favoritos,
  onToggleFavorito,
  onOpenDetails,
  onQuickInscrever,
  inscricoesIds,
  userRole = 'PARTICIPANTE',
  currentUserId,
  onOpenCreateModal,
  onOpenEditModal,
  onDeleteEvento,
  onOpenAttendanceForEvent,
  initialMode = 'catalogo',
}) => {
  const canManageEvents = userRole === 'ADMINISTRADOR' || userRole === 'PROFESSOR';
  const [viewMode, setViewMode] = useState<'catalogo' | 'gestao'>(
    canManageEvents ? initialMode : 'catalogo'
  );
  const [filterModalidade, setFilterModalidade] = useState<
    'TODOS' | 'Presencial' | 'Online' | 'FAVORITOS'
  >('TODOS');
  const [filterTipo, setFilterTipo] = useState<'TODOS' | TipoEvento>('TODOS');
  const [pendingEnrollEvent, setPendingEnrollEvent] = useState<Evento | null>(null);
  const [quickConsentAccepted, setQuickConsentAccepted] = useState(false);
  const [pendingDeleteEvento, setPendingDeleteEvento] = useState<Evento | null>(null);
  const [isDeletingEvent, setIsDeletingEvent] = useState(false);

  useEffect(() => {
    if (canManageEvents) {
      setViewMode(initialMode);
    } else {
      setViewMode('catalogo');
    }
  }, [initialMode, canManageEvents]);

  useEffect(() => {
    if (!pendingEnrollEvent && !pendingDeleteEvento) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingEnrollEvent) {
          setPendingEnrollEvent(null);
          setQuickConsentAccepted(false);
        }
        if (pendingDeleteEvento && !isDeletingEvent) {
          setPendingDeleteEvento(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingEnrollEvent, pendingDeleteEvento, isDeletingEvent]);

  const visibleEventos = eventos.filter((e) => e.status !== 'RASCUNHO');

  const filteredEventos = visibleEventos.filter((e) => {
    if (filterModalidade === 'Presencial' && e.modalidade !== 'Presencial') return false;
    if (filterModalidade === 'Online' && e.modalidade !== 'Online') return false;
    if (filterModalidade === 'FAVORITOS' && !favoritos.includes(e.id_evento)) return false;
    if (filterTipo !== 'TODOS' && getEventTheme(e).tipo !== filterTipo) return false;
    return true;
  });

  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      {/* Header and Action Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            {viewMode === 'gestao'
              ? userRole === 'ADMINISTRADOR'
                ? 'Eventos · Gestão Global'
                : 'Eventos · Meus Eventos'
              : 'Eventos'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1">
            {viewMode === 'gestao'
              ? userRole === 'ADMINISTRADOR'
                ? 'Gerenciamento completo do ciclo de vida, rascunhos e status dos eventos científicos.'
                : 'Gerencie os eventos sob sua coordenação, rascunhos e acesso à frequência.'
              : 'Explore e participe de congressos, workshops e simpósios científicos do IFCE.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-wrap">
          {canManageEvents && (
            <div className="flex items-center gap-1 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl p-1 rounded-xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-sm text-xs font-semibold shrink-0 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setViewMode('catalogo')}
                className={`px-3 py-1.5 rounded-lg transition-all duration-300 ease-out flex items-center gap-1.5 whitespace-nowrap cursor-pointer min-h-[36px] ${
                  viewMode === 'catalogo'
                    ? 'bg-emerald-600 text-white shadow-sm font-bold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Explorar Catálogo</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gestao')}
                className={`px-3 py-1.5 rounded-lg transition-all duration-300 ease-out flex items-center gap-1.5 whitespace-nowrap cursor-pointer min-h-[36px] ${
                  viewMode === 'gestao'
                    ? 'bg-emerald-600 text-white shadow-sm font-bold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100'
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5" />
                <span>{userRole === 'ADMINISTRADOR' ? 'Gerenciar Eventos' : 'Meus Eventos'}</span>
              </button>
            </div>
          )}

          {canManageEvents && onOpenCreateModal && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="px-4 py-2 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[42px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Criar Evento</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Controls for Catalog Mode */}
      {viewMode === 'catalogo' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl p-1 rounded-xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-sm text-xs font-semibold overflow-x-auto max-w-full w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setFilterModalidade('TODOS')}
              className={`px-3 py-1.5 rounded-lg transition-all duration-300 ease-out shrink-0 whitespace-nowrap cursor-pointer min-h-[36px] flex items-center justify-center ${
                filterModalidade === 'TODOS'
                  ? 'bg-emerald-50 dark:bg-slate-800 text-emerald-900 dark:text-emerald-300 shadow-xs border border-emerald-300 dark:border-white/10 font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100'
              }`}
            >
              Todos (<span className="font-mono tabular-nums">{visibleEventos.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setFilterModalidade('Presencial')}
              className={`px-3 py-1.5 rounded-lg transition-all duration-300 ease-out shrink-0 whitespace-nowrap cursor-pointer min-h-[36px] flex items-center justify-center ${
                filterModalidade === 'Presencial'
                  ? 'bg-emerald-50 dark:bg-slate-800 text-emerald-900 dark:text-emerald-300 shadow-xs border border-emerald-300 dark:border-white/10 font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100'
              }`}
            >
              Presencial
            </button>
            <button
              type="button"
              onClick={() => setFilterModalidade('Online')}
              className={`px-3 py-1.5 rounded-lg transition-all duration-300 ease-out shrink-0 whitespace-nowrap cursor-pointer min-h-[36px] flex items-center justify-center ${
                filterModalidade === 'Online'
                  ? 'bg-emerald-50 dark:bg-slate-800 text-emerald-900 dark:text-emerald-300 shadow-xs border border-emerald-300 dark:border-white/10 font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-slate-100'
              }`}
            >
              Online
            </button>
            <button
              type="button"
              onClick={() => setFilterModalidade('FAVORITOS')}
              className={`px-3 py-1.5 rounded-lg transition-all duration-300 ease-out flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer min-h-[36px] ${
                filterModalidade === 'FAVORITOS'
                  ? 'bg-rose-50 dark:bg-slate-800 text-rose-700 dark:text-rose-400 shadow-xs border border-rose-300 dark:border-white/10 font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400'
              }`}
            >
              <Heart className="w-3.5 h-3.5 fill-current" />
              <span>Favoritos (<span className="font-mono tabular-nums">{favoritos.length}</span>)</span>
            </button>
          </div>

          <select
            aria-label="Filtrar por tipo de evento"
            value={filterTipo}
            onChange={(e) => setFilterTipo(e.target.value as 'TODOS' | TipoEvento)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-sm outline-none focus:border-emerald-600 cursor-pointer min-h-[40px] w-full sm:w-auto"
          >
            <option value="TODOS">Todos os tipos de evento</option>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      )}

      {viewMode === 'gestao' && canManageEvents ? (
        <ProfessorEventsView
          embedded
          eventos={eventos}
          userRole={userRole}
          currentUserId={currentUserId}
          onOpenCreateModal={onOpenCreateModal || (() => {})}
          onOpenEditModal={onOpenEditModal || (() => {})}
          onOpenDetailsModal={onOpenDetails}
          onDeleteEvento={onDeleteEvento}
          onOpenAttendanceForEvent={onOpenAttendanceForEvent}
        />
      ) : (
        <>
          {/* Grid of Event Cards */}
          {filteredEventos.length === 0 ? (
            <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300 dark:border-white/15 shadow-lg p-8 sm:p-12 text-center">
              <Calendar className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
              <h3 className="font-display text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200">
                Nenhum evento encontrado
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Não há eventos disponíveis para o filtro selecionado no momento.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filteredEventos.map((evento, index) => {
            const isFav = favoritos.includes(evento.id_evento);
            const isInscrito = inscricoesIds.includes(evento.id_evento);
            const isOwner = currentUserId !== undefined && evento.id_organizador === currentUserId;
            const canEdit =
              currentUserId !== undefined
                ? userRole !== 'PARTICIPANTE' && canUserManageEvento(currentUserId, userRole, evento)
                : userRole === 'ADMINISTRADOR';
            const isCoOrganizer = userRole === 'PROFESSOR' && !isOwner && canEdit;
            const canDelete = isUserEventoCreatorOrAdmin(currentUserId ?? -1, userRole, evento);
            const retentionLabel = getRetentionCountdownLabel(evento);
            const theme = getEventTheme(evento);
            const TypeIcon = theme.icon;
            const totalVagas = Math.max(1, evento.limite_vagas || 100);
            const ocupadas = Math.max(0, evento.inscritos_count || 0);
            const disponiveis = Math.max(0, totalVagas - ocupadas);
            const pctOcupado = Math.min(100, Math.round((ocupadas / totalVagas) * 100));
            const workload = evento.carga_horaria || 20;

            return (
              <div
                key={`cat-${evento.id_evento}-${index}`}
                className={`${theme.cardTintClass} backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card ${theme.cardHoverBorderClass} shadow-xl shadow-slate-900/[0.05] dark:shadow-black/35 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 ease-out flex flex-col overflow-hidden group`}
              >
                {/* Illuminated Top Accent Strip */}
                <div className={`h-1.5 w-full bg-gradient-to-r ${theme.topAccentGradient} shrink-0`} />

                {/* Event Cover Artwork */}
                <div className="relative h-44 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-white/10 overflow-hidden">
                  <EventBanner
                    evento={evento}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-slate-950/30 pointer-events-none" />

                  {/* Dynamic Event Type Badge */}
                  <span
                    className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border shadow-sm ${theme.bannerBadgeClass}`}
                  >
                    <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[165px]">{theme.shortLabel}</span>
                  </span>

                  {/* Favorite Heart Button */}
                  <button
                    type="button"
                    onClick={() => onToggleFavorito(evento.id_evento)}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 dark:bg-slate-900/90 backdrop-blur-xs shadow-sm border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-600 hover:text-red-600 hover:scale-110 transition-all cursor-pointer min-h-[32px] min-w-[32px]"
                    title={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                    aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  >
                    <Heart
                      className={`w-4 h-4 transition-colors ${
                        isFav ? 'text-red-600 fill-red-600' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    />
                  </button>

                  {/* Bottom Artwork Metadata Strip */}
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs ${
                          evento.modalidade === 'Presencial'
                            ? 'bg-blue-600/90 text-white'
                            : 'bg-amber-500/90 text-slate-950'
                        }`}
                      >
                        {evento.modalidade}
                      </span>

                      {evento.status === 'CANCELADO' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-600 text-white uppercase shadow-xs">
                          Cancelado
                        </span>
                      )}
                      {evento.status === 'ENCERRADO' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-600 text-white uppercase shadow-xs">
                          Encerrado
                        </span>
                      )}
                      {retentionLabel && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-950/85 text-amber-300 border border-amber-400/35 tabular-nums shadow-xs">
                          {retentionLabel}
                        </span>
                      )}
                      {isOwner && userRole === 'PROFESSOR' && evento.status === 'PUBLICADO' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600/95 text-white shadow-xs">
                          Seu evento
                        </span>
                      )}
                      {isCoOrganizer && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-700/95 text-white shadow-xs">
                          Co-organizador
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/80 backdrop-blur-xs text-emerald-300 border border-white/15 text-[10px] font-mono font-bold tabular-nums">
                      <Award className="w-3 h-3 shrink-0" />
                      {workload}h
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
                  <div className="space-y-3">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${theme.iconBoxClass}`}
                      >
                        <TypeIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2
                          className={`font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 ${theme.titleHoverClass} transition-colors line-clamp-2 leading-snug`}
                        >
                          {evento.titulo}
                        </h2>
                        {evento.categoria && (
                          <span className="inline-block mt-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            Eixo {evento.categoria}
                            {evento.organizador_nome ? ` · ${evento.organizador_nome}` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                        <span className="truncate font-mono tabular-nums">
                          {evento.data_formatada || evento.data_inicio}
                        </span>
                      </div>
                      {evento.horario_formatado && (
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                          <span className="truncate font-mono tabular-nums">{evento.horario_formatado}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                        <span className="truncate">{evento.local}</span>
                      </div>
                    </div>

                    {/* Discrete Available Spots Bar */}
                    <div className="pt-1 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 font-medium">
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                            {ocupadas}/{totalVagas}
                          </span>{' '}
                          vagas
                        </span>
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            disponiveis === 0
                              ? 'text-red-700 dark:text-red-400'
                              : pctOcupado >= 85
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-800 dark:text-emerald-400'
                          }`}
                        >
                          {disponiveis === 0 ? 'Lotado' : `${disponiveis} disponíveis`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${
                            pctOcupado >= 90 ? 'from-rose-500 to-red-600' : theme.progressBarGradient
                          } transition-all duration-500`}
                          style={{ width: `${Math.max(4, pctOcupado)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(evento)}
                        className="text-slate-800 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 text-xs font-bold flex items-center gap-1 group/btn cursor-pointer py-1 transition-colors"
                      >
                        <span>Ver detalhes</span>
                        <ChevronRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                      </button>

                      {isInscrito ? (
                        <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 whitespace-nowrap">
                          Inscrito ✓
                        </span>
                      ) : evento.status === 'PUBLICADO' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setQuickConsentAccepted(false);
                            setPendingEnrollEvent(evento);
                          }}
                          className={`px-4 py-1.5 ${theme.ctaButtonClass} text-white text-xs font-bold rounded-xl transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] shadow-xs cursor-pointer min-h-[36px] whitespace-nowrap`}
                        >
                          Inscrever-se
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium italic">
                          {evento.status === 'ENCERRADO' ? 'Encerrado' : 'Indisponível'}
                        </span>
                      )}
                    </div>

                    {canEdit && (onOpenAttendanceForEvent || onOpenEditModal || (canDelete && onDeleteEvento)) && (
                      <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                          Gestão do evento
                        </span>
                        <div className="flex items-center gap-1.5">
                          {onOpenAttendanceForEvent && (
                            <button
                              type="button"
                              onClick={() => onOpenAttendanceForEvent(evento.id_evento)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Inscritos
                            </button>
                          )}
                          {onOpenEditModal && (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenEditModal(evento, 'dados')}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                                title="Editar evento"
                                aria-label="Editar evento"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenEditModal(evento, 'logs')}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                                title="Logs do evento"
                                aria-label="Logs do evento"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {canDelete && onDeleteEvento && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteEvento(evento)}
                              className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200/70 dark:border-red-800/70 cursor-pointer"
                              title="Excluir evento permanentemente"
                              aria-label={`Excluir ${evento.titulo}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
          )}
        </>
      )}

      {pendingEnrollEvent &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3.5 sm:p-6 overflow-y-auto"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setPendingEnrollEvent(null);
                setQuickConsentAccepted(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="quick-enroll-lgpd-title"
              className="w-full max-w-md bg-white dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-2xl p-5 sm:p-6 space-y-4 iv-modal-in my-auto"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="quick-enroll-lgpd-title"
                      className="font-display text-base font-bold text-slate-900 dark:text-slate-50"
                    >
                      Confirmar Inscrição (LGPD)
                    </h2>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1">
                      {pendingEnrollEvent.titulo}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEnrollEvent(null);
                    setQuickConsentAccepted(false);
                  }}
                  aria-label="Cancelar confirmação de inscrição"
                  className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 space-y-2">
                <div className="flex items-start gap-2.5">
                  <input
                    id="quick-enroll-lgpd-checkbox"
                    type="checkbox"
                    checked={quickConsentAccepted}
                    onChange={(e) => setQuickConsentAccepted(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-emerald-600 border-slate-400 dark:border-slate-700 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                  <label
                    htmlFor="quick-enroll-lgpd-checkbox"
                    className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed cursor-pointer"
                  >
                    Autorizo o tratamento dos meus dados de inscrição e frequência segundo a{' '}
                    <button
                      type="button"
                      onClick={() => openLegalDocumentModal('privacidade')}
                      className="font-bold text-emerald-800 dark:text-emerald-400 underline underline-offset-2 cursor-pointer"
                    >
                      Política de Privacidade (LGPD)
                    </button>{' '}
                    e declaro ciência da{' '}
                    <button
                      type="button"
                      onClick={() => openLegalDocumentModal('cancelamento')}
                      className="font-bold text-emerald-800 dark:text-emerald-400 underline underline-offset-2 cursor-pointer"
                    >
                      Política de Cancelamento
                    </button>
                    .
                  </label>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingEnrollEvent(null);
                    setQuickConsentAccepted(false);
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={!quickConsentAccepted}
                  onClick={() => {
                    const eventId = pendingEnrollEvent.id_evento;
                    setPendingEnrollEvent(null);
                    setQuickConsentAccepted(false);
                    onQuickInscrever(eventId);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  Confirmar Inscrição
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      {pendingDeleteEvento &&
        onDeleteEvento &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3.5 sm:p-6 overflow-y-auto"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isDeletingEvent) {
                setPendingDeleteEvento(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="catalog-delete-event-title"
              className="w-full max-w-md bg-white dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-2xl p-5 sm:p-6 space-y-4 iv-modal-in my-auto"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2
                    id="catalog-delete-event-title"
                    className="font-display text-base font-bold text-slate-900 dark:text-slate-50"
                  >
                    Excluir evento permanentemente?
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed break-words">
                    Confirmar exclusão de{' '}
                    <strong className="text-slate-900 dark:text-slate-200">
                      "{pendingDeleteEvento.titulo}"
                    </strong>
                    ? Inscrições, presenças e feedbacks ligados a este evento serão apagados
                    definitivamente.
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isDeletingEvent}
                  onClick={() => setPendingDeleteEvento(null)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 min-h-[42px]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeletingEvent}
                  onClick={async () => {
                    setIsDeletingEvent(true);
                    try {
                      await onDeleteEvento(pendingDeleteEvento.id_evento);
                      setPendingDeleteEvento(null);
                    } finally {
                      setIsDeletingEvent(false);
                    }
                  }}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60 min-h-[42px]"
                >
                  {isDeletingEvent ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>{isDeletingEvent ? 'Excluindo...' : 'Excluir Evento'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
