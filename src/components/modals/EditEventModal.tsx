import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Edit3,
  AlertCircle,
  Trash2,
  Loader2,
  Sparkles,
  Users,
  CalendarClock,
  Award,
  History,
  Clock,
} from 'lucide-react';
import {
  Atividade,
  CategoriaEvento,
  Evento,
  EventoAuditLog,
  StaffOrganizerSummary,
  StatusEvento,
  TipoEvento,
} from '../../types';
import { inferEventCategory } from '../../utils/gamification';
import { EVENT_THEMES, EVENT_TYPES, inferEventType } from '../../utils/eventThemes';
import { generateEventCoverDataUrl } from '../../utils/eventCoverGenerator';
import { getRetentionCountdownLabel } from '../../utils/eventHelpers';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = Math.floor(1.4 * 1024 * 1024);

function validateStrictIntInput(
  raw: string,
  label: string,
  min: number,
  max: number,
  unit: string
): { value: number | null; error: string | null } {
  const clean = raw.trim();
  if (!clean) {
    return { value: null, error: `${label} é obrigatório (${min}${unit} a ${max}${unit}).` };
  }
  if (!/^\d+$/.test(clean)) {
    return {
      value: null,
      error: `Informe um número inteiro válido para ${label.toLowerCase()} (${min}${unit} a ${max}${unit}).`,
    };
  }
  const num = Number.parseInt(clean, 10);
  if (!Number.isInteger(num) || num < min || num > max) {
    return {
      value: null,
      error: `${label} deve ficar entre ${min}${unit} e ${max}${unit}.`,
    };
  }
  return { value: num, error: null };
}

interface SubatividadeEditRow {
  id_atividade?: number;
  titulo: string;
  dia: string;
  horario: string;
  conta_percentual: boolean;
}

export type EditEventPayload = Partial<Evento> & {
  subatividades?: SubatividadeEditRow[];
};

interface EditEventModalProps {
  evento: Evento | null;
  atividades?: Atividade[];
  availableOrganizers?: StaffOrganizerSummary[];
  logs?: EventoAuditLog[];
  onFetchLogs?: (eventoId: number) => Promise<EventoAuditLog[]>;
  canDelete?: boolean;
  isOpen: boolean;
  onClose: () => void;
  onSave: (id_evento: number, updates: EditEventPayload) => Promise<void> | void;
  onDelete?: (id_evento: number) => Promise<void> | void;
  initialTab?: 'dados' | 'logs';
}

export const EditEventModal: React.FC<EditEventModalProps> = ({
  evento,
  atividades = [],
  availableOrganizers = [],
  logs = [],
  onFetchLogs,
  canDelete = true,
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialTab = 'dados',
}) => {
  const [modalTab, setModalTab] = useState<'dados' | 'logs'>(initialTab);
  const [nome, setNome] = useState('');
  const [local, setLocal] = useState('');
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [descricao, setDescricao] = useState('');
  const [status, setStatus] = useState<StatusEvento>('PUBLICADO');
  const [tipoEvento, setTipoEvento] = useState<TipoEvento>('Palestra');
  const [categoria, setCategoria] = useState<CategoriaEvento>('Pesquisa');
  const [cargaHorariaInput, setCargaHorariaInput] = useState<string>('20');
  const [limiteVagasInput, setLimiteVagasInput] = useState<string>('100');
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [coverVariant, setCoverVariant] = useState(0);

  const [coOrganizadoresIds, setCoOrganizadoresIds] = useState<number[]>([]);
  const [emiteCertificado, setEmiteCertificado] = useState<boolean>(true);
  const [percentualMinimoInput, setPercentualMinimoInput] = useState<string>('75');
  const [subatividades, setSubatividades] = useState<SubatividadeEditRow[]>([]);

  const [loadedLogs, setLoadedLogs] = useState<EventoAuditLog[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  const [imageError, setImageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [nomeError, setNomeError] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [horarioError, setHorarioError] = useState<string | null>(null);
  const [cargaHorariaError, setCargaHorariaError] = useState<string | null>(null);
  const [limiteVagasError, setLimiteVagasError] = useState<string | null>(null);
  const [percentualMinimoError, setPercentualMinimoError] = useState<string | null>(null);
  const [descricaoError, setDescricaoError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const nomeInputRef = useRef<HTMLInputElement>(null);
  const localInputRef = useRef<HTMLInputElement>(null);
  const dataInputRef = useRef<HTMLInputElement>(null);
  const horarioInputRef = useRef<HTMLInputElement>(null);
  const cargaHorariaInputRef = useRef<HTMLInputElement>(null);
  const limiteVagasInputRef = useRef<HTMLInputElement>(null);
  const percentualMinimoInputRef = useRef<HTMLInputElement>(null);
  const descricaoInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (evento && isOpen) {
      setModalTab(initialTab);
      setNome(evento.titulo);
      setLocal(evento.local);
      setData(evento.data_formatada || evento.data_inicio);
      setHorario(evento.horario_formatado || '13:00h - 15:00h');
      setDescricao(evento.descricao);
      setStatus(evento.status);
      setTipoEvento(inferEventType(evento));
      setCategoria(inferEventCategory(evento));
      setCargaHorariaInput(String(evento.carga_horaria || 20));
      setLimiteVagasInput(String(evento.limite_vagas || 100));
      setBannerUrl(evento.banner_url || null);
      setCoOrganizadoresIds(evento.co_organizadores_ids || []);
      setEmiteCertificado(evento.emite_certificado !== false);
      setPercentualMinimoInput(String(evento.percentual_minimo_presenca ?? 75));

      const evActs = atividades.filter((a) => a.id_evento === evento.id_evento);
      setSubatividades(
        evActs.map((a) => ({
          id_atividade: a.id_atividade,
          titulo: a.titulo,
          dia: a.dia || evento.data_formatada || 'A definir',
          horario: a.horario || evento.horario_formatado || '08:00h - 18:00h',
          conta_percentual: a.conta_percentual !== false,
        }))
      );

      setLoadedLogs(logs.filter((l) => l.id_evento === evento.id_evento));
      setImageError(null);
      setFormError(null);
      setNomeError(null);
      setLocalError(null);
      setDataError(null);
      setHorarioError(null);
      setCargaHorariaError(null);
      setLimiteVagasError(null);
      setPercentualMinimoError(null);
      setDescricaoError(null);
      setIsSubmitting(false);
      setConfirmDelete(false);
      setIsDeleting(false);
    }
  }, [evento, isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || !evento || modalTab !== 'logs' || !onFetchLogs) return;
    let cancelled = false;
    setIsLoadingLogs(true);
    onFetchLogs(evento.id_evento)
      .then((res) => {
        if (!cancelled) setLoadedLogs(res);
      })
      .catch(() => {
        // fallback to cached logs
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLogs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, evento?.id_evento, modalTab, onFetchLogs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSubmitting && !isDeleting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, isDeleting, onClose]);

  if (!isOpen || !evento || typeof document === 'undefined') return null;

  const selectableOrganizers = availableOrganizers.filter(
    (u) => u.id_usuario !== evento.id_organizador
  );
  const retentionLabel = getRetentionCountdownLabel({
    status,
    status_alterado_em:
      status === evento.status ? evento.status_alterado_em : new Date().toISOString(),
  });
  const displayLogs = loadedLogs.length > 0 ? loadedLogs : logs.filter((l) => l.id_evento === evento.id_evento);

  const toggleCoOrganizer = (userId: number) => {
    setCoOrganizadoresIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleAddSubatividade = () => {
    setSubatividades((prev) => [
      ...prev,
      {
        titulo: '',
        dia: data.trim() || 'Dia 1',
        horario: horario.trim() || '08:00h - 10:00h',
        conta_percentual: true,
      },
    ]);
  };

  const handleUpdateSubatividade = (
    idx: number,
    patch: Partial<SubatividadeEditRow>
  ) => {
    setSubatividades((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveSubatividade = (idx: number) => {
    setSubatividades((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextNomeError = nome.trim().length >= 3 ? null : 'Informe um nome com pelo menos 3 caracteres.';
    const nextLocalError = local.trim() ? null : 'O local do evento é obrigatório.';
    const nextDataError = data.trim() ? null : 'A data do evento é obrigatória.';
    const nextHorarioError = horario.trim() ? null : 'O horário do evento é obrigatório.';
    const workloadValidation = validateStrictIntInput(
      cargaHorariaInput,
      'A carga horária',
      1,
      500,
      'h'
    );
    const capacityValidation = validateStrictIntInput(
      limiteVagasInput,
      'O limite de vagas',
      1,
      5000,
      ''
    );
    const minPercentValidation = emiteCertificado
      ? validateStrictIntInput(percentualMinimoInput, 'A presença mínima', 0, 100, '%')
      : { value: 0, error: null };
    const nextDescricaoError = descricao.trim() ? null : 'A descrição do evento é obrigatória.';

    setNomeError(nextNomeError);
    setLocalError(nextLocalError);
    setDataError(nextDataError);
    setHorarioError(nextHorarioError);
    setCargaHorariaError(workloadValidation.error);
    setLimiteVagasError(capacityValidation.error);
    setPercentualMinimoError(minPercentValidation.error);
    setDescricaoError(nextDescricaoError);

    if (nextNomeError) {
      nomeInputRef.current?.focus();
      return;
    }
    if (nextLocalError) {
      localInputRef.current?.focus();
      return;
    }
    if (nextDataError) {
      dataInputRef.current?.focus();
      return;
    }
    if (nextHorarioError) {
      horarioInputRef.current?.focus();
      return;
    }
    if (workloadValidation.error || workloadValidation.value === null) {
      cargaHorariaInputRef.current?.focus();
      return;
    }
    if (capacityValidation.error || capacityValidation.value === null) {
      limiteVagasInputRef.current?.focus();
      return;
    }
    if (emiteCertificado && (minPercentValidation.error || minPercentValidation.value === null)) {
      percentualMinimoInputRef.current?.focus();
      return;
    }
    if (nextDescricaoError) {
      descricaoInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    setImageError(null);

    const validSubs = subatividades
      .map((s) => ({
        id_atividade: s.id_atividade,
        titulo: s.titulo.trim(),
        dia: s.dia.trim() || data.trim() || 'A definir',
        horario: s.horario.trim() || horario.trim() || '08:00h - 18:00h',
        conta_percentual: s.conta_percentual,
      }))
      .filter((s) => s.titulo.length >= 2);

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
        carga_horaria: workloadValidation.value,
        limite_vagas: capacityValidation.value,
        banner_url: bannerUrl,
        co_organizadores_ids: coOrganizadoresIds,
        emite_certificado: emiteCertificado,
        percentual_minimo_presenca:
          emiteCertificado && minPercentValidation.value !== null
            ? minPercentValidation.value
            : 0,
        subatividades: validSubs.length > 0 ? validSubs : undefined,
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

  const parsedWorkloadForHelper =
    validateStrictIntInput(cargaHorariaInput, 'A carga horária', 1, 500, 'h').value ??
    evento.carga_horaria ??
    20;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 lg:p-6 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !isDeleting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-event-modal-title"
        className="relative w-full max-w-6xl min-[1536px]:max-w-[1380px] max-h-[93dvh] overflow-y-auto overflow-x-hidden bg-white dark:bg-slate-900 backdrop-blur-2xl border border-slate-300 dark:border-white/15 iv-zenith-card rounded-2xl sm:rounded-3xl shadow-2xl shadow-slate-950/30 dark:shadow-black/75 iv-modal-in my-auto"
      >
        <div className="sticky top-0 z-10 px-4 sm:px-8 pt-4 sm:pt-5 pb-3 border-b border-slate-200 dark:border-white/10 bg-amber-50/95 dark:bg-amber-950/90 backdrop-blur-md rounded-t-2xl sm:rounded-t-3xl space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 border border-amber-300/70 dark:border-amber-700/50 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Edit3 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="edit-event-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 leading-tight tracking-tight truncate"
                >
                  Editando: {evento.titulo}
                </h2>
                <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                  Organizador: {evento.organizador_nome || 'Docente IFCE'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isSubmitting || isDeleting}
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all duration-300 hover:scale-105 cursor-pointer shrink-0 disabled:opacity-50"
              aria-label="Fechar modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalTab('dados')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                modalTab === 'dados'
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600 shadow-xs'
                  : 'bg-white dark:bg-slate-800/75 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Dados e Cronograma</span>
            </button>
            <button
              type="button"
              onClick={() => setModalTab('logs')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                modalTab === 'logs'
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600 shadow-xs'
                  : 'bg-white dark:bg-slate-800/75 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Logs do Evento</span>
              <span className="font-mono tabular-nums opacity-85">({displayLogs.length})</span>
            </button>
          </div>
        </div>

        {modalTab === 'logs' ? (
          <div className="p-4 sm:p-8 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                  Histórico de Auditoria do Evento
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Registro cronológico de edições, alterações de status, frequências e certificações.
                </p>
              </div>
              {isLoadingLogs && <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />}
            </div>

            {displayLogs.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-600 dark:text-slate-400">
                Nenhum registro de auditoria disponível para este evento ainda.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-2xl border border-slate-300 dark:border-white/10 overflow-hidden bg-slate-50 dark:bg-slate-800/40 max-h-[55vh] overflow-y-auto">
                {displayLogs.map((log) => (
                  <div
                    key={log.id_log}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-emerald-800 dark:text-emerald-400">
                          {log.acao}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {log.autor_nome}
                        </span>
                      </div>
                      {log.detalhes && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                          {log.detalhes}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                      {new Date(log.created_at).toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6 lg:gap-8">
            <div className="w-full lg:w-80 xl:w-[340px] min-[1536px]:w-[360px] shrink-0 space-y-5">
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
                  className={`w-full h-44 sm:h-48 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/80 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors overflow-hidden group ${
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
                    <div className="flex flex-col items-center justify-center text-slate-600 dark:text-slate-300 px-4 text-center">
                      <Plus className="w-9 h-9 stroke-[1.5] mb-2 text-emerald-700 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        Alterar imagem
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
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
                      cargaHoraria: parsedWorkloadForHelper,
                      modalidade: evento.modalidade,
                      variant: nextVariant,
                    });
                    if (generated) {
                      setImageError(null);
                      setBannerUrl(generated);
                    }
                  }}
                  className="mt-2.5 w-full py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-800/70 text-amber-900 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{bannerUrl ? 'Gerar Outro Estilo de Capa' : 'Gerar Capa Temática'}</span>
                </button>

                {imageError && (
                  <div className="mt-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-[11px] font-semibold text-red-700 dark:text-red-300 flex items-start gap-2 leading-snug">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{imageError}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                  Situação do Evento
                </label>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus('PUBLICADO')}
                    className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer min-h-[40px] border ${
                      status === 'PUBLICADO'
                        ? 'bg-[#16a34a] text-white border-[#15803d]'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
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
                        : 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-100'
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
                        : 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800 hover:bg-red-100'
                    }`}
                  >
                    Cancelar Evento
                  </button>
                </div>

                {retentionLabel && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                    <span>
                      Regra de retenção de 7 dias ativa ({retentionLabel}). Reative para manter o
                      evento indefinidamente.
                    </span>
                  </div>
                )}
              </div>

              {/* Certification Rules Card */}
              <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-300 dark:border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Award className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>Regras de Certificação</span>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emiteCertificado}
                    onChange={(e) => setEmiteCertificado(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-emerald-600 border-slate-400 dark:border-slate-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-snug">
                    Emitirá certificado digital
                  </span>
                </label>

                {emiteCertificado && (
                  <div>
                    <label
                      htmlFor="edit-event-min-pct"
                      className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1"
                    >
                      Presença mínima exigida (%)
                    </label>
                    <input
                      ref={percentualMinimoInputRef}
                      id="edit-event-min-pct"
                      type="text"
                      inputMode="numeric"
                      value={percentualMinimoInput}
                      onChange={(e) => {
                        setPercentualMinimoInput(e.target.value);
                        if (percentualMinimoError) {
                          setPercentualMinimoError(
                            validateStrictIntInput(
                              e.target.value,
                              'A presença mínima',
                              0,
                              100,
                              '%'
                            ).error
                          );
                        }
                      }}
                      onBlur={() =>
                        setPercentualMinimoError(
                          validateStrictIntInput(
                            percentualMinimoInput,
                            'A presença mínima',
                            0,
                            100,
                            '%'
                          ).error
                        )
                      }
                      aria-invalid={Boolean(percentualMinimoError)}
                      className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[42px] ${
                        percentualMinimoError
                          ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                          : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                    {percentualMinimoError && (
                      <p role="alert" className="mt-1 text-[11px] font-semibold text-red-700 dark:text-red-400">
                        {percentualMinimoError}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {canDelete && onDelete && (
                <div className="pt-4 border-t border-slate-200 dark:border-white/10">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      disabled={isSubmitting || isDeleting}
                      onClick={() => setConfirmDelete(true)}
                      className="w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer min-h-[40px] border border-red-300 dark:border-red-800/80 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-800 dark:text-red-300 flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Excluir Evento Permanentemente</span>
                    </button>
                  ) : (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 space-y-2.5">
                      <p className="text-[11px] font-semibold text-red-900 dark:text-red-200 leading-snug">
                        Excluir este evento removerá permanentemente todas as inscrições, frequências e feedbacks vinculados. Confirmar?
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDelete(false)}
                          className="py-2 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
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

            <div className="flex-1 space-y-4 min-w-0">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                <div className="md:col-span-7">
                  <label
                    htmlFor="edit-event-nome"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    Nome do Evento
                  </label>
                  <input
                    ref={nomeInputRef}
                    id="edit-event-nome"
                    type="text"
                    value={nome}
                    onChange={(e) => {
                      setNome(e.target.value);
                      if (nomeError) {
                        setNomeError(
                          e.target.value.trim().length >= 3
                            ? null
                            : 'Informe um nome com pelo menos 3 caracteres.'
                        );
                      }
                    }}
                    aria-invalid={Boolean(nomeError)}
                    className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px] ${
                      nomeError
                        ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                  {nomeError && (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                      {nomeError}
                    </p>
                  )}
                </div>

                <div className="md:col-span-5">
                  <label
                    htmlFor="edit-event-local"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    Local
                  </label>
                  <input
                    ref={localInputRef}
                    id="edit-event-local"
                    type="text"
                    value={local}
                    onChange={(e) => {
                      setLocal(e.target.value);
                      if (localError) {
                        setLocalError(e.target.value.trim() ? null : 'O local do evento é obrigatório.');
                      }
                    }}
                    aria-invalid={Boolean(localError)}
                    className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px] ${
                      localError
                        ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                  {localError && (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                      {localError}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                <div>
                  <label
                    htmlFor="edit-event-data"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    Data
                  </label>
                  <input
                    ref={dataInputRef}
                    id="edit-event-data"
                    type="text"
                    value={data}
                    onChange={(e) => {
                      setData(e.target.value);
                      if (dataError) {
                        setDataError(e.target.value.trim() ? null : 'A data do evento é obrigatória.');
                      }
                    }}
                    aria-invalid={Boolean(dataError)}
                    className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px] ${
                      dataError
                        ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                  {dataError && (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                      {dataError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="edit-event-horario"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    Horário
                  </label>
                  <input
                    ref={horarioInputRef}
                    id="edit-event-horario"
                    type="text"
                    value={horario}
                    onChange={(e) => {
                      setHorario(e.target.value);
                      if (horarioError) {
                        setHorarioError(
                          e.target.value.trim() ? null : 'O horário do evento é obrigatório.'
                        );
                      }
                    }}
                    aria-invalid={Boolean(horarioError)}
                    className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 outline-none transition-all font-medium min-h-[44px] ${
                      horarioError
                        ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                  {horarioError && (
                    <p role="alert" className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                      {horarioError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="edit-event-categoria"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    Categoria Acadêmica
                  </label>
                  <select
                    id="edit-event-categoria"
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value as CategoriaEvento)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px]"
                  >
                    <option value="Ensino">Ensino</option>
                    <option value="Pesquisa">Pesquisa</option>
                    <option value="Extensão">Extensão</option>
                    <option value="Workshop">Workshop</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="edit-event-carga"
                      className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5 truncate"
                    >
                      Carga (h)
                    </label>
                    <input
                      ref={cargaHorariaInputRef}
                      id="edit-event-carga"
                      type="text"
                      inputMode="numeric"
                      value={cargaHorariaInput}
                      onChange={(e) => {
                        setCargaHorariaInput(e.target.value);
                        if (cargaHorariaError) {
                          setCargaHorariaError(
                            validateStrictIntInput(
                              e.target.value,
                              'A carga horária',
                              1,
                              500,
                              'h'
                            ).error
                          );
                        }
                      }}
                      onBlur={() =>
                        setCargaHorariaError(
                          validateStrictIntInput(
                            cargaHorariaInput,
                            'A carga horária',
                            1,
                            500,
                            'h'
                          ).error
                        )
                      }
                      aria-invalid={Boolean(cargaHorariaError)}
                      className={`w-full px-3 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border font-mono tabular-nums text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px] ${
                        cargaHorariaError
                          ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                          : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-event-vagas"
                      className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5 truncate"
                    >
                      Vagas
                    </label>
                    <input
                      ref={limiteVagasInputRef}
                      id="edit-event-vagas"
                      type="text"
                      inputMode="numeric"
                      value={limiteVagasInput}
                      onChange={(e) => {
                        setLimiteVagasInput(e.target.value);
                        if (limiteVagasError) {
                          setLimiteVagasError(
                            validateStrictIntInput(
                              e.target.value,
                              'O limite de vagas',
                              1,
                              5000,
                              ''
                            ).error
                          );
                        }
                      }}
                      onBlur={() =>
                        setLimiteVagasError(
                          validateStrictIntInput(
                            limiteVagasInput,
                            'O limite de vagas',
                            1,
                            5000,
                            ''
                          ).error
                        )
                      }
                      aria-invalid={Boolean(limiteVagasError)}
                      className={`w-full px-3 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border font-mono tabular-nums text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px] ${
                        limiteVagasError
                          ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                          : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {(cargaHorariaError || limiteVagasError) && (
                <div className="space-y-1">
                  {cargaHorariaError && (
                    <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">
                      {cargaHorariaError}
                    </p>
                  )}
                  {limiteVagasError && (
                    <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">
                      {limiteVagasError}
                    </p>
                  )}
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                    Tipo do Evento
                  </label>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${EVENT_THEMES[tipoEvento].badgeClass}`}
                  >
                    {React.createElement(EVENT_THEMES[tipoEvento].icon, { className: 'w-3 h-3' })}
                    <span>{tipoEvento}</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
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
                            : 'bg-white dark:bg-slate-800/70 border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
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

              {/* Co-Organizers Multi-Select */}
              {selectableOrganizers.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-800/50 border border-slate-300 dark:border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <span>Organizadores Compartilhados</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                      {coOrganizadoresIds.length} selecionado(s)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
                    {selectableOrganizers.map((staff) => {
                      const checked = coOrganizadoresIds.includes(staff.id_usuario);
                      return (
                        <label
                          key={staff.id_usuario}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 font-semibold'
                              : 'bg-white dark:bg-slate-900/70 border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCoOrganizer(staff.id_usuario)}
                            className="w-3.5 h-3.5 rounded text-emerald-600 border-slate-400 focus:ring-emerald-500 cursor-pointer shrink-0"
                          />
                          <span className="truncate flex-1">{staff.nome}</span>
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 shrink-0">
                            {staff.perfil === 'ADMINISTRADOR' ? 'Admin' : 'Docente'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Subatividades / Sessões Editor */}
              <div className="p-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-800/50 border border-slate-300 dark:border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <CalendarClock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>Subatividades do Cronograma Oficial</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSubatividade}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Nova Subatividade</span>
                  </button>
                </div>

                {subatividades.length === 0 ? (
                  <p className="text-[11px] text-slate-700 dark:text-slate-300">
                    Nenhuma subatividade configurada ainda. Adicione para criar listas de presença
                    individuais por sessão.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {subatividades.map((sub, idx) => (
                      <div
                        key={sub.id_atividade || `new-${idx}`}
                        className="p-2.5 sm:p-3 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-300 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-2.5 items-center"
                      >
                        <div className="sm:col-span-2 md:col-span-5 min-w-0">
                          <span className="block md:hidden text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Subatividade #{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={sub.titulo}
                            onChange={(e) => handleUpdateSubatividade(idx, { titulo: e.target.value })}
                            placeholder={`Nome da subatividade #${idx + 1}`}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-600 min-h-[38px]"
                          />
                        </div>
                        <div className="md:col-span-2 min-w-0">
                          <span className="block md:hidden text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Dia
                          </span>
                          <input
                            type="text"
                            value={sub.dia}
                            onChange={(e) => handleUpdateSubatividade(idx, { dia: e.target.value })}
                            placeholder="Dia (ex: 20/10/2026)"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-200 placeholder:text-slate-500 outline-none focus:border-emerald-600 min-h-[38px]"
                          />
                        </div>
                        <div className="md:col-span-2 min-w-0">
                          <span className="block md:hidden text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Horário
                          </span>
                          <input
                            type="text"
                            value={sub.horario}
                            onChange={(e) => handleUpdateSubatividade(idx, { horario: e.target.value })}
                            placeholder="Horário"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-200 placeholder:text-slate-500 outline-none focus:border-emerald-600 min-h-[38px]"
                          />
                        </div>
                        <div className="sm:col-span-2 md:col-span-3 flex items-center justify-between gap-2 px-1">
                          <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              checked={sub.conta_percentual}
                              onChange={(e) =>
                                handleUpdateSubatividade(idx, { conta_percentual: e.target.checked })
                              }
                              className="w-4 h-4 rounded text-emerald-600 border-slate-400 cursor-pointer shrink-0"
                            />
                            <span className="truncate">Conta % p/ cert.</span>
                          </label>
                          {subatividades.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSubatividade(idx)}
                              className="p-2 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer shrink-0"
                              aria-label={`Remover subatividade ${idx + 1}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-event-descricao"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Descrição do Evento
                </label>
                <textarea
                  ref={descricaoInputRef}
                  id="edit-event-descricao"
                  rows={4}
                  value={descricao}
                  onChange={(e) => {
                    setDescricao(e.target.value);
                    if (descricaoError) {
                      setDescricaoError(
                        e.target.value.trim() ? null : 'A descrição do evento é obrigatória.'
                      );
                    }
                  }}
                  aria-invalid={Boolean(descricaoError)}
                  className={`w-full p-3.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 outline-none resize-y min-h-[112px] font-medium transition-all ${
                    descricaoError
                      ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  required
                />
                {descricaoError && (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                    {descricaoError}
                  </p>
                )}
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200 font-semibold text-sm rounded-xl transition-all duration-300 ease-out cursor-pointer min-h-[44px] disabled:opacity-50"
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
        )}
      </div>
    </div>,
    document.body
  );
};
