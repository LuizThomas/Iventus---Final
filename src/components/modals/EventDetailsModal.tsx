import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Heart,
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  AlertCircle,
  Award,
  Users,
} from 'lucide-react';
import { Evento, Atividade, PerfilUsuario } from '../../types';
import { EventBanner } from '../../utils/eventImages';
import { getEventTheme } from '../../utils/eventThemes';
import { openLegalDocumentModal } from '../../utils/accessibility';
import { getRetentionCountdownLabel } from '../../utils/eventHelpers';

interface EventDetailsModalProps {
  evento: Evento | null;
  isOpen: boolean;
  onClose: () => void;
  userRole: PerfilUsuario;
  isInscrito: boolean;
  isFavorito: boolean;
  onToggleFavorito: (id_evento: number) => void;
  onInscrever: (id_evento: number) => void;
  onCancelarInscricao: () => void;
  atividades: Atividade[];
}

export const EventDetailsModal: React.FC<EventDetailsModalProps> = ({
  evento,
  isOpen,
  onClose,
  isInscrito,
  isFavorito,
  onToggleFavorito,
  onInscrever,
  onCancelarInscricao,
  atividades,
}) => {
  const [lgpdAccepted, setLgpdAccepted] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  useEffect(() => {
    setLgpdAccepted(false);
    setConsentError(null);
  }, [isOpen, evento?.id_evento]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !evento || typeof document === 'undefined') return null;

  const eventAtividades = atividades.filter((a) => a.id_evento === evento.id_evento);
  const theme = getEventTheme(evento);
  const TypeIcon = theme.icon;
  const retentionLabel = getRetentionCountdownLabel(evento);
  const coOrgNames = evento.co_organizadores_nomes || [];
  const emitsCert = evento.emite_certificado !== false;
  const minPct = evento.percentual_minimo_presenca ?? 75;

  const handleConfirmInscricao = () => {
    if (!lgpdAccepted) {
      setConsentError(
        'Confirme a ciência da Política de Privacidade (LGPD) e das regras de cancelamento para concluir sua inscrição.'
      );
      return;
    }
    setConsentError(null);
    onInscrever(evento.id_evento);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-6 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-details-modal-title"
        className="relative w-full max-w-5xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-slate-900 backdrop-blur-2xl border border-slate-300 dark:border-white/15 iv-zenith-card rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-2xl shadow-slate-950/30 dark:shadow-black/75 iv-modal-in my-auto"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all duration-300 hover:scale-105 cursor-pointer z-10"
          aria-label="Fechar detalhes do evento"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col md:flex-row gap-6 md:gap-8">
          {/* Left Column */}
          <div className="w-full md:w-72 shrink-0 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-full h-44 sm:h-52 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-white/10 rounded-2xl overflow-hidden shadow-md group">
                <EventBanner
                  evento={evento}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                />
              </div>

              <div className="p-3.5 bg-slate-100/75 dark:bg-slate-800/60 backdrop-blur-md rounded-2xl border border-slate-300 dark:border-white/10 text-xs space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300">Organizador:</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 text-right truncate">
                    {evento.organizador_nome || 'IFCE Docente'}
                  </span>
                </div>
                {coOrgNames.length > 0 && (
                  <div className="pt-1 border-t border-slate-300/80 dark:border-white/10">
                    <span className="text-slate-600 dark:text-slate-300 block mb-0.5 inline-flex items-center gap-1">
                      <Users className="w-3 h-3" /> Co-organizadores:
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 block leading-snug">
                      {coOrgNames.join(', ')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300">Modalidade:</span>
                  <span className="font-semibold text-emerald-800 dark:text-emerald-400">
                    {evento.modalidade}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300">Inscritos:</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {evento.inscritos_count || 0} / {evento.limite_vagas || 100} vagas
                  </span>
                </div>
                <div className="pt-1 border-t border-slate-300/80 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    Certificação:
                  </span>
                  <span className="font-semibold text-right text-slate-900 dark:text-slate-100">
                    {emitsCert ? `Mín. ${minPct}%` : 'Não emite'}
                  </span>
                </div>
              </div>

              {retentionLabel && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-[11px] font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Evento {evento.status.toLowerCase()} · {retentionLabel}</span>
                </div>
              )}
            </div>

            <div className="pt-5 hidden md:flex items-center gap-2.5">
              {isInscrito ? (
                <button
                  type="button"
                  onClick={onCancelarInscricao}
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98] cursor-pointer min-h-[42px]"
                >
                  Cancelar inscrição
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmInscricao}
                  disabled={evento.status !== 'PUBLICADO'}
                  className={`flex-1 py-2.5 font-bold text-xs rounded-xl shadow-sm transition-all duration-300 ease-out min-h-[42px] ${
                    evento.status === 'PUBLICADO'
                      ? 'bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Inscrever-se
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleFavorito(evento.id_evento)}
                className={`p-2.5 rounded-xl border transition-all duration-300 hover:scale-105 cursor-pointer min-h-[42px] min-w-[42px] flex items-center justify-center ${
                  isFavorito
                    ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600'
                }`}
                title="Favoritar evento"
                aria-label={isFavorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              >
                <Heart className={`w-5 h-5 ${isFavorito ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          {/* Right Column */}
          <div className="flex-1 space-y-4 pr-0 sm:pr-6 min-w-0">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${theme.badgeClass}`}
                >
                  <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{theme.tipo}</span>
                </span>
                <span className="font-semibold text-emerald-800 dark:text-emerald-400 font-mono tabular-nums">
                  {evento.carga_horaria || 20}h
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {emitsCert ? `Certificado com ${minPct}% de frequência` : 'Sem certificado'}
                </span>
              </div>
              <h2
                id="event-details-modal-title"
                className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 leading-snug tracking-tight"
              >
                {evento.titulo}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-100/75 dark:bg-slate-800/60 backdrop-blur-md rounded-xl border border-slate-300 dark:border-white/10 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-slate-600 dark:text-slate-400 block text-[11px] font-medium">
                    Local
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                    {evento.local}
                  </span>
                </div>
              </div>
              <div className="p-3 bg-slate-100/75 dark:bg-slate-800/60 backdrop-blur-md rounded-xl border border-slate-300 dark:border-white/10 flex items-start gap-2">
                <Calendar className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-slate-600 dark:text-slate-400 block text-[11px] font-medium">Data</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 break-words">
                    {evento.data_formatada || evento.data_inicio}
                  </span>
                </div>
              </div>
              <div className="p-3 bg-slate-100/75 dark:bg-slate-800/60 backdrop-blur-md rounded-xl border border-slate-300 dark:border-white/10 flex items-start gap-2">
                <Clock className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-slate-600 dark:text-slate-400 block text-[11px] font-medium">
                    Horário
                  </span>
                  <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {evento.horario_formatado || '13:00h - 15:00h'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                Descrição do Evento
              </span>
              <div className="p-4 bg-slate-100/75 dark:bg-slate-800/60 backdrop-blur-md rounded-2xl border border-slate-300 dark:border-white/10 text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line min-h-[100px]">
                {evento.descricao}
              </div>
            </div>

            {eventAtividades.length > 0 && (
              <div className="pt-1">
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                  Cronograma Oficial & Subatividades ({eventAtividades.length})
                </span>
                <div className="space-y-2">
                  {eventAtividades.map((atv) => (
                    <div
                      key={atv.id_atividade}
                      className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/45 border border-emerald-300 dark:border-emerald-800/70 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-slate-100">
                          {atv.titulo}
                        </p>
                        <p className="text-slate-700 dark:text-slate-300 mt-0.5 font-mono tabular-nums">
                          {atv.dia || evento.data_formatada || 'Dia único'} ·{' '}
                          {atv.horario || evento.horario_formatado || 'Horário padrão'} ·{' '}
                          {atv.conta_percentual !== false ? 'Conta % p/ certificado' : 'Sessão livre'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!isInscrito && evento.status === 'PUBLICADO' && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800/60 space-y-2">
                <div className="flex items-start gap-2.5">
                  <input
                    id={`event-lgpd-${evento.id_evento}`}
                    type="checkbox"
                    checked={lgpdAccepted}
                    onChange={(e) => {
                      setLgpdAccepted(e.target.checked);
                      if (e.target.checked) setConsentError(null);
                    }}
                    aria-describedby={`event-lgpd-desc-${evento.id_evento}`}
                    className="mt-0.5 w-4 h-4 rounded text-emerald-600 border-slate-400 dark:border-slate-700 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                  <label
                    htmlFor={`event-lgpd-${evento.id_evento}`}
                    className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed cursor-pointer"
                  >
                    Autorizo o tratamento dos meus dados acadêmicos conforme a{' '}
                    <button
                      type="button"
                      onClick={() => openLegalDocumentModal('privacidade')}
                      className="font-bold text-emerald-800 dark:text-emerald-400 underline underline-offset-2 cursor-pointer"
                    >
                      Política de Privacidade (LGPD)
                    </button>{' '}
                    e concordo com a{' '}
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
                <p
                  id={`event-lgpd-desc-${evento.id_evento}`}
                  className="pl-6 text-[11px] text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>Dados utilizados exclusivamente para lista de presença e certificado.</span>
                </p>
                {consentError && (
                  <p
                    role="alert"
                    className="pl-6 text-[11px] font-semibold text-red-700 dark:text-red-300 flex items-center gap-1.5"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{consentError}</span>
                  </p>
                )}
              </div>
            )}

            <div className="pt-3 md:hidden flex items-center gap-2.5">
              {isInscrito ? (
                <button
                  type="button"
                  onClick={onCancelarInscricao}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-xl shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer min-h-[44px]"
                >
                  Cancelar inscrição
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmInscricao}
                  disabled={evento.status !== 'PUBLICADO'}
                  className={`flex-1 py-3 font-bold text-sm rounded-xl shadow-sm transition-all duration-300 ease-out min-h-[44px] ${
                    evento.status === 'PUBLICADO'
                      ? 'bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Inscrever-se
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleFavorito(evento.id_evento)}
                className={`p-3 rounded-xl border transition-all cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center ${
                  isFavorito
                    ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400'
                }`}
                title="Favoritar evento"
                aria-label={isFavorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              >
                <Heart className={`w-5 h-5 ${isFavorito ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
