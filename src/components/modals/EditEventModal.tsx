import React, { useState, useEffect } from 'react';
import { X, Plus, Edit3, AlertCircle, Trash2, Loader2, Sparkles } from 'lucide-react';
import { CategoriaEvento, Evento, StatusEvento, TipoEvento } from '../../types';
import { inferEventCategory } from '../../utils/gamification';
import { EVENT_THEMES, EVENT_TYPES, inferEventType } from '../../utils/eventThemes';
import { generateEventCoverDataUrl } from '../../utils/eventCoverGenerator';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = Math.floor(1.4 * 1024 * 1024); // ~1.4 MB raw -> <= 2M chars base64

interface EditEventModalProps {
  evento: Evento | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (id_evento: number, updates: Partial<Evento>) => Promise<void> | void;
  onDelete?: (id_evento: number) => Promise<void> | void;
}

export const EditEventModal: React.FC<EditEventModalProps> = ({
  evento,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const [nome, setNome] = useState('');
  const [local, setLocal] = useState('');
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [descricao, setDescricao] = useState('');
  const [status, setStatus] = useState<StatusEvento>('PUBLICADO');
  const [tipoEvento, setTipoEvento] = useState<TipoEvento>('Palestra');
  const [categoria, setCategoria] = useState<CategoriaEvento>('Pesquisa');
  const [cargaHoraria, setCargaHoraria] = useState<number>(20);
  const [limiteVagas, setLimiteVagas] = useState<number>(100);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [coverVariant, setCoverVariant] = useState(0);
  const [imageError, setImageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (evento) {
      setNome(evento.titulo);
      setLocal(evento.local);
      setData(evento.data_formatada || evento.data_inicio);
      setHorario(evento.horario_formatado || '13:00h - 15:00h');
      setDescricao(evento.descricao);
      setStatus(evento.status);
      setTipoEvento(inferEventType(evento));
      setCategoria(inferEventCategory(evento));
      setCargaHoraria(evento.carga_horaria || 20);
      setLimiteVagas(evento.limite_vagas || 100);
      setBannerUrl(evento.banner_url || null);
      setImageError(null);
      setFormError(null);
      setIsSubmitting(false);
      setConfirmDelete(false);
      setIsDeleting(false);
    }
  }, [evento, isOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSubmitting && !isDeleting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, isDeleting, onClose]);

  if (!isOpen || !evento) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setFormError(null);
    setImageError(null);

    try {
      await onSave(evento.id_evento, {
        titulo: nome.trim(),
        local: local.trim(),
        data_formatada: data.trim(),
        horario_formatado: horario.trim(),
        descricao: descricao.trim(),
        status,
        categoria,
        tipo_evento: tipoEvento,
        carga_horaria: Math.max(1, Math.min(200, Number(cargaHoraria) || 20)),
        limite_vagas: Math.max(5, Math.min(5000, Number(limiteVagas) || 100)),
        banner_url: bannerUrl,
      });
      onClose();
    } catch (err: any) {
      setFormError(
        err?.message || 'Não foi possível salvar as alterações. Verifique os dados e tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    setImageError(null);
    setFormError(null);

    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      setImageError('Formato de imagem inválido. Envie apenas PNG, JPG, WEBP ou GIF.');
      input.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setImageError(
        `A imagem selecionada possui ${sizeMb} MB e excede o limite de 1,4 MB. Escolha uma imagem menor (suas alterações foram mantidas).`
      );
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result || result.length > 2_000_000) {
        setImageError(
          'A imagem codificada excede o tamanho máximo permitido (1,4 MB). Selecione outra imagem.'
        );
        input.value = '';
        return;
      }
      setBannerUrl(result);
      input.value = '';
    };
    reader.onerror = () => {
      setImageError('Não foi possível ler o arquivo de imagem selecionado.');
      input.value = '';
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-event-modal-title"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/80 dark:border-white/10 iv-zenith-card rounded-2xl sm:rounded-3xl shadow-2xl shadow-slate-950/30 dark:shadow-black/75 iv-modal-in my-auto">
        <div className="flex items-center justify-between px-5 sm:px-8 py-4 sm:py-5 border-b border-slate-100/80 dark:border-white/10 bg-amber-50/50 dark:bg-amber-950/40 rounded-t-2xl sm:rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="edit-event-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 leading-tight tracking-tight"
              >
                Editando Evento
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Atualize informações, banner ou status do ciclo de vida do evento
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-white/90 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-all duration-300 hover:scale-105 cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-8 flex flex-col md:flex-row gap-6 md:gap-8">
          <div className="w-full md:w-64 shrink-0 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Imagem do Evento
                </label>
                {bannerUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setBannerUrl(null);
                      setImageError(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remover</span>
                  </button>
                )}
              </div>
              <label
                className={`w-full h-48 sm:h-52 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/80 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors overflow-hidden group ${
                  imageError
                    ? 'border-red-400 dark:border-red-600 bg-red-50/40 dark:bg-red-950/20'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {bannerUrl ? (
                  <img
                    src={bannerUrl}
                    alt="Pré-visualização do banner do evento"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 px-4 text-center">
                    <Plus className="w-10 h-10 stroke-[1.5] mb-2 group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Alterar imagem
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      PNG, JPG, WEBP ou GIF (máx. 1,4 MB)
                    </span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  const nextVariant = coverVariant + 1;
                  setCoverVariant(nextVariant);
                  const generated = generateEventCoverDataUrl({
                    titulo: nome.trim() || evento.titulo,
                    tipoEvento,
                    categoria,
                    cargaHoraria,
                    modalidade: evento.modalidade,
                    variant: nextVariant,
                  });
                  if (generated) {
                    setImageError(null);
                    setBannerUrl(generated);
                  }
                }}
                className="mt-2.5 w-full py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{bannerUrl ? 'Gerar Outro Estilo de Capa' : 'Gerar Capa Temática'}</span>
              </button>

              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Direitos autorais: utilize apenas imagens próprias, licenciadas ou geradas pela plataforma.
              </p>

              {imageError && (
                <div className="mt-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-[11px] font-semibold text-red-700 dark:text-red-300 flex items-start gap-2 leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{imageError}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Situação do Evento
              </label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('PUBLICADO')}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer min-h-[40px] border ${
                    status === 'PUBLICADO'
                      ? 'bg-[#16a34a] text-white border-[#15803d]'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  Ativo / Publicado
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('ENCERRADO')}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer min-h-[40px] border ${
                    status === 'ENCERRADO'
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-amber-50/70 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                  }`}
                >
                  Encerrar Evento
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('CANCELADO')}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer min-h-[40px] border ${
                    status === 'CANCELADO'
                      ? 'bg-red-600 text-white border-red-700'
                      : 'bg-red-50/70 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800 hover:bg-red-100'
                  }`}
                >
                  Cancelar Evento
                </button>
              </div>

              {onDelete && (
                <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-white/10">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      disabled={isSubmitting || isDeleting}
                      onClick={() => setConfirmDelete(true)}
                      className="w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer min-h-[40px] border border-red-300 dark:border-red-800/80 bg-red-50/60 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300 flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Excluir Evento Permanentemente</span>
                    </button>
                  ) : (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 space-y-2.5">
                      <p className="text-[11px] font-semibold text-red-800 dark:text-red-200 leading-snug">
                        Excluir este evento removerá permanentemente todas as inscrições, frequências e feedbacks vinculados. Confirmar?
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDelete(false)}
                          className="py-2 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Manter
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={async () => {
                            setIsDeleting(true);
                            setFormError(null);
                            try {
                              await onDelete(evento.id_evento);
                              onClose();
                            } catch (err: any) {
                              setFormError(err?.message || 'Não foi possível excluir o evento.');
                              setConfirmDelete(false);
                            } finally {
                              setIsDeleting(false);
                            }
                          }}
                          className="py-2 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>{isDeleting ? 'Excluindo...' : 'Excluir'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Nome do Evento
              </label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full px-4 py-2.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Local
              </label>
              <input
                type="text"
                value={local}
                onChange={(e) => setLocal(e.target.value)}
                className="w-full px-4 py-2.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Data
                </label>
                <input
                  type="text"
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Horário
                </label>
                <input
                  type="text"
                  value={horario}
                  onChange={(e) => setHorario(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px]"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Tipo do Evento
                </label>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${EVENT_THEMES[tipoEvento].badgeClass}`}
                >
                  {React.createElement(EVENT_THEMES[tipoEvento].icon, { className: 'w-3 h-3' })}
                  <span>{tipoEvento}</span>
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {EVENT_TYPES.map((tipoOpt) => {
                  const cfg = EVENT_THEMES[tipoOpt];
                  const Icon = cfg.icon;
                  const active = tipoEvento === tipoOpt;
                  return (
                    <button
                      key={tipoOpt}
                      type="button"
                      onClick={() => setTipoEvento(tipoOpt)}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 min-h-[42px] ${
                        active
                          ? `${cfg.badgeClass} shadow-xs ring-1 ring-current/30 font-bold`
                          : 'bg-white/80 dark:bg-slate-800/70 border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${cfg.iconBoxClass}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[11px] leading-tight line-clamp-2">{cfg.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Categoria Acadêmica
                </label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as CategoriaEvento)}
                  className="w-full px-3.5 py-2.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px]"
                >
                  <option value="Ensino">Ensino</option>
                  <option value="Pesquisa">Pesquisa</option>
                  <option value="Extensão">Extensão</option>
                  <option value="Workshop">Workshop</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Carga Horária (h)
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={cargaHoraria}
                  onChange={(e) => setCargaHoraria(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                  className="w-full px-4 py-2.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 font-mono text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Limite de Vagas
                </label>
                <input
                  type="number"
                  min={5}
                  max={5000}
                  value={limiteVagas}
                  onChange={(e) => setLimiteVagas(Math.max(5, Math.min(5000, Number(e.target.value) || 5)))}
                  className="w-full px-4 py-2.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 font-mono text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Descrição do Evento
              </label>
              <textarea
                rows={5}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className="w-full p-3.5 bg-white/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/90 dark:border-white/10 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-800 dark:text-slate-100 outline-none resize-none font-medium transition-all"
                required
              />
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-white/10 text-slate-700 dark:text-slate-200 font-semibold text-sm rounded-xl transition-all duration-300 ease-out cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-[#16a34a] to-emerald-600 hover:from-[#15803d] hover:to-emerald-700 text-white font-bold text-sm rounded-xl shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/25 active:scale-[0.98] cursor-pointer min-h-[44px] inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isSubmitting ? 'Salvando...' : 'Salvar Alterações'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
