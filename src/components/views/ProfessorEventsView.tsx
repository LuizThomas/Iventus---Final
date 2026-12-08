import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Eye,
  Edit2,
  Users,
  Calendar,
  MapPin,
  Award,
  LayoutGrid,
  Table2,
  Clock,
  Trash2,
  AlertTriangle,
  Loader2,
  History,
  UserCheck,
} from 'lucide-react';
import { Evento, PerfilUsuario, StatusEvento } from '../../types';
import { EventBanner } from '../../utils/eventImages';
import { getEventTheme } from '../../utils/eventThemes';
import {
  canUserManageEvento,
  isUserEventoCreatorOrAdmin,
  getRetentionCountdownLabel,
} from '../../utils/eventHelpers';

interface ProfessorEventsViewProps {
  eventos: Evento[];
  userRole?: PerfilUsuario;
  currentUserId?: number;
  onOpenCreateModal: () => void;
  onOpenEditModal: (evento: Evento, initialTab?: 'dados' | 'logs') => void;
  onOpenDetailsModal: (evento: Evento) => void;
  onDeleteEvento?: (id_evento: number) => Promise<void> | void;
  onOpenAttendanceForEvent?: (eventoId: number) => void;
  embedded?: boolean;
}

export const ProfessorEventsView: React.FC<ProfessorEventsViewProps> = ({
  eventos,
  userRole = 'PROFESSOR',
  currentUserId,
  onOpenCreateModal,
  onOpenEditModal,
  onOpenDetailsModal,
  onDeleteEvento,
  onOpenAttendanceForEvent,
  embedded = false,
}) => {
  const [activeTab, setActiveTab] = useState<
    'Publicados' | 'Ativos' | 'Encerrados' | 'Cancelados' | 'Rascunhos'
  >('Publicados');
  const [layoutMode, setLayoutMode] = useState<'cards' | 'tabela'>('cards');
  const [pendingDeleteEvento, setPendingDeleteEvento] = useState<Evento | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!pendingDeleteEvento) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        setPendingDeleteEvento(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingDeleteEvento, isDeleting]);

  const roleEventos =
    userRole === 'PROFESSOR' && currentUserId !== undefined
      ? eventos.filter((e) => canUserManageEvento(currentUserId, userRole, e))
      : eventos;

  const filteredEventos = roleEventos.filter((e) => {
    switch (activeTab) {
      case 'Publicados':
      case 'Ativos':
        return e.status === 'PUBLICADO';
      case 'Encerrados':
        return e.status === 'ENCERRADO';
      case 'Cancelados':
        return e.status === 'CANCELADO';
      case 'Rascunhos':
        return e.status === 'RASCUNHO';
    }
  });

  const getStatusBadge = (status: StatusEvento) => {
    switch (status) {
      case 'PUBLICADO':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60">
            Ativo
          </span>
        );
      case 'ENCERRADO':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60">
            Encerrado
          </span>
        );
      case 'CANCELADO':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60">
            Cancelado
          </span>
        );
      case 'RASCUNHO':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
            Rascunho
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 iv-fade-up">
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              {userRole === 'ADMINISTRADOR' ? 'Gerenciar Eventos' : 'Meus Eventos'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1">
              {userRole === 'ADMINISTRADOR'
                ? 'Gerenciamento global do ciclo de vida, edição e supervisão de eventos científicos.'
                : 'Gerencie os eventos sob sua coordenação ou co-organização, cronogramas e listas de frequência.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="w-full sm:w-auto justify-center px-5 py-2.5 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white text-sm font-semibold rounded-xl flex items-center gap-2 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[44px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Criar Evento</span>
          </button>
        </div>
      )}

      {/* Tabs + Layout Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-300 dark:border-white/10 pb-1">
        <div className="flex overflow-x-auto gap-2 sm:gap-6 -mx-1 px-1">
          {(['Publicados', 'Ativos', 'Encerrados', 'Cancelados', 'Rascunhos'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-3 px-2.5 text-xs sm:text-sm font-semibold transition-all relative whitespace-nowrap cursor-pointer shrink-0 min-h-[40px] ${
                activeTab === tab
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab}
              {activeTab === tab && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full" />
              )}
            </button>
          ))}
        </div>

        <div className="hidden sm:flex items-center gap-1 bg-white/95 dark:bg-slate-900/75 p-1 rounded-xl border border-slate-300 dark:border-white/10 shadow-xs mb-1.5 self-end">
          <button
            type="button"
            onClick={() => setLayoutMode('cards')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              layoutMode === 'cards'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
            title="Visualização em Cards"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('tabela')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              layoutMode === 'tabela'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
            title="Visualização em Tabela"
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Tabela</span>
          </button>
        </div>
      </div>

      {/* Dynamic Cards Grid (Mobile always + Desktop when layoutMode === 'cards') */}
      <div className={layoutMode === 'tabela' ? 'sm:hidden space-y-3' : 'space-y-3'}>
        {filteredEventos.length === 0 ? (
          <div className="bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-dashed border-slate-300 dark:border-white/15 shadow-lg p-8 sm:p-12 text-center text-slate-600">
            <p className="font-semibold text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
              Nenhum evento com status "{activeTab}" encontrado.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredEventos.map((evento, index) => {
              const theme = getEventTheme(evento);
              const TypeIcon = theme.icon;
              const totalVagas = Math.max(1, evento.limite_vagas || 100);
              const ocupadas = Math.max(0, evento.inscritos_count || 0);
              const pctOcupado = Math.min(100, Math.round((ocupadas / totalVagas) * 100));
              const workload = evento.carga_horaria || 20;
              const isCoOrganizer =
                userRole === 'PROFESSOR' &&
                currentUserId !== undefined &&
                evento.id_organizador !== currentUserId;
              const canDelete = isUserEventoCreatorOrAdmin(currentUserId ?? -1, userRole, evento);
              const retentionLabel = getRetentionCountdownLabel(evento);

              return (
                <div
                  key={`prof-card-${evento.id_evento}-${index}`}
                  className={`${theme.cardTintClass} backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card ${theme.cardHoverBorderClass} shadow-xl shadow-slate-900/[0.04] dark:shadow-black/35 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 ease-out flex flex-col overflow-hidden group`}
                >
                  {/* Illuminated Top Accent Strip */}
                  <div className={`h-1.5 w-full bg-gradient-to-r ${theme.topAccentGradient} shrink-0`} />

                  {/* Artwork */}
                  <div className="relative h-40 sm:h-44 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-white/10 overflow-hidden">
                    <EventBanner
                      evento={evento}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-slate-950/30 pointer-events-none" />

                    <span
                      className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border shadow-sm ${theme.bannerBadgeClass}`}
                    >
                      <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[160px]">{theme.shortLabel}</span>
                    </span>

                    <div className="absolute top-3 right-3 flex flex-col items-end gap-1">
                      {getStatusBadge(evento.status)}
                      {retentionLabel && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-950/85 text-amber-300 border border-amber-400/35 tabular-nums">
                          <Clock className="w-2.5 h-2.5 shrink-0" />
                          {retentionLabel}
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs ${
                            evento.modalidade === 'Presencial'
                              ? 'bg-blue-600/90 text-white'
                              : 'bg-amber-500/90 text-slate-950'
                          }`}
                        >
                          {evento.modalidade}
                        </span>
                        {isCoOrganizer && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600/90 text-white shadow-xs">
                            <UserCheck className="w-2.5 h-2.5" />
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
                          <h3
                            className={`font-display font-bold text-slate-900 dark:text-slate-50 text-sm sm:text-base ${theme.titleHoverClass} transition-colors leading-snug line-clamp-2`}
                          >
                            {evento.titulo}
                          </h3>
                          {evento.categoria && (
                            <span className="inline-block mt-1 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                              Eixo {evento.categoria}
                              {isCoOrganizer && evento.organizador_nome ? ` · ${evento.organizador_nome}` : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-400 font-medium">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                          <span className="truncate font-mono tabular-nums">
                            {evento.data_formatada || evento.data_inicio}
                          </span>
                        </div>
                        {evento.horario_formatado && (
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                            <span className="truncate font-mono tabular-nums">
                              {evento.horario_formatado}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                          <span className="truncate">{evento.local}</span>
                        </div>
                      </div>

                      <div className="pt-1 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 font-medium">
                            <Users className="w-3.5 h-3.5 shrink-0" />
                            <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                              {ocupadas}/{totalVagas}
                            </span>{' '}
                            inscritos
                          </span>
                          <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-300">
                            {pctOcupado}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${theme.progressBarGradient} transition-all duration-500`}
                            style={{ width: `${Math.max(4, pctOcupado)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetailsModal(evento)}
                        className="flex-1 justify-center px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer min-h-[38px]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detalhes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(evento, 'dados')}
                        className="flex-1 justify-center px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer min-h-[38px]"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(evento, 'logs')}
                        className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-h-[38px]"
                        title="Histórico e logs de auditoria do evento"
                        aria-label={`Ver logs de ${evento.titulo}`}
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>Logs</span>
                      </button>
                      {canDelete && onDeleteEvento && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteEvento(evento)}
                          className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-800 dark:text-red-300 border border-red-300 dark:border-red-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-h-[38px]"
                          title="Excluir evento permanentemente"
                          aria-label={`Excluir ${evento.titulo}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      )}
                      {onOpenAttendanceForEvent && (
                        <button
                          type="button"
                          onClick={() => onOpenAttendanceForEvent(evento.id_evento)}
                          className={`w-full justify-center px-3 py-2 rounded-xl ${theme.ctaButtonClass} text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer min-h-[38px] shadow-xs`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Inscritos e Presença</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Table View (when layoutMode === 'tabela') */}
      {layoutMode === 'tabela' && (
        <div className="hidden sm:block bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-xl shadow-slate-900/[0.04] dark:shadow-black/30 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-100/90 dark:bg-slate-800/60 border-b border-slate-300 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-4">Evento</th>
                  <th className="px-6 py-4">Tipo</th>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4 text-center">Status</th>
                  <th className="px-6 py-4 text-center">Inscritos</th>
                  <th className="px-6 py-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {filteredEventos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center text-xs text-slate-600 dark:text-slate-400"
                    >
                      Nenhum evento com status "{activeTab}" encontrado.
                    </td>
                  </tr>
                ) : (
                  filteredEventos.map((evento, index) => {
                    const theme = getEventTheme(evento);
                    const TypeIcon = theme.icon;
                    const isCoOrganizer =
                      userRole === 'PROFESSOR' &&
                      currentUserId !== undefined &&
                      evento.id_organizador !== currentUserId;
                    const canDelete = isUserEventoCreatorOrAdmin(currentUserId ?? -1, userRole, evento);
                    const retentionLabel = getRetentionCountdownLabel(evento);
                    return (
                      <tr
                        key={`prof-evt-${evento.id_evento}-${index}`}
                        className="hover:bg-slate-50/90 dark:hover:bg-white/[0.03] transition-colors group"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-4">
                            <div className="w-16 h-12 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-white/10 rounded-lg shrink-0 overflow-hidden">
                              <EventBanner
                                evento={evento}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                              />
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 dark:text-slate-50 text-sm group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                                {evento.titulo}
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                {evento.local} · <span className="font-mono">{evento.carga_horaria || 20}h</span>
                                {isCoOrganizer && (
                                  <span className="ml-2 text-emerald-800 dark:text-emerald-400 font-semibold">
                                    · Co-organizador
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${theme.badgeClass}`}
                          >
                            <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{theme.shortLabel}</span>
                          </span>
                        </td>

                        <td className="px-6 py-4 text-xs font-mono tabular-nums font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {evento.data_formatada || evento.data_inicio}
                        </td>

                        <td className="px-6 py-4 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            {getStatusBadge(evento.status)}
                            {retentionLabel && (
                              <span className="text-[10px] font-mono tabular-nums text-amber-700 dark:text-amber-400">
                                {retentionLabel}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-6 py-4 text-center font-bold font-mono tabular-nums text-slate-800 dark:text-slate-100 text-sm">
                          {String(evento.inscritos_count || 0).padStart(2, '0')} / {evento.limite_vagas || 100}
                        </td>

                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {onOpenAttendanceForEvent && (
                              <button
                                type="button"
                                onClick={() => onOpenAttendanceForEvent(evento.id_evento)}
                                className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                title="Gerenciar inscritos e frequência"
                              >
                                Inscritos
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenDetailsModal(evento)}
                              className="p-2 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                              title="Visualizar detalhes"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenEditModal(evento, 'dados')}
                              className="p-2 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                              title="Editar evento"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenEditModal(evento, 'logs')}
                              className="p-2 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                              title="Logs de auditoria do evento"
                            >
                              <History className="w-4 h-4" />
                            </button>
                            {canDelete && onDeleteEvento && (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteEvento(evento)}
                                className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded-lg transition-colors cursor-pointer"
                                title="Excluir evento permanentemente"
                                aria-label={`Excluir ${evento.titulo}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pendingDeleteEvento &&
        onDeleteEvento &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3.5 sm:p-6 overflow-y-auto"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isDeleting) {
                setPendingDeleteEvento(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-event-dialog-title"
              className="w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl border border-slate-300 dark:border-white/10 iv-zenith-card shadow-2xl p-5 sm:p-6 space-y-4 iv-modal-in my-auto"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2
                    id="delete-event-dialog-title"
                    className="font-display text-base font-bold text-slate-900 dark:text-slate-50"
                  >
                    Excluir evento permanentemente?
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed break-words">
                    Você está prestes a excluir{' '}
                    <strong className="text-slate-900 dark:text-slate-200">
                      "{pendingDeleteEvento.titulo}"
                    </strong>
                    . Todas as inscrições, registros de frequência e avaliações vinculadas serão
                    removidos de forma definitiva.
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setPendingDeleteEvento(null)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 min-h-[42px]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={async () => {
                    setIsDeleting(true);
                    try {
                      await onDeleteEvento(pendingDeleteEvento.id_evento);
                      setPendingDeleteEvento(null);
                    } finally {
                      setIsDeleting(false);
                    }
                  }}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60 min-h-[42px]"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>{isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
