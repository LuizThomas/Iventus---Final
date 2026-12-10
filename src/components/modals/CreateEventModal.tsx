import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  CalendarPlus,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Loader2,
  Sparkles,
  Wand2,
  Users,
  CalendarClock,
  Award,
} from 'lucide-react';
import {
  CategoriaEvento,
  Evento,
  StaffOrganizerSummary,
  StatusEvento,
  TipoEvento,
} from '../../types';
import {
  EVENT_THEMES,
  EVENT_TYPES,
  suggestCategoryForEventType,
} from '../../utils/eventThemes';
import {
  buildEventScheduleText,
  buildPersuasiveDescription,
  generateEventCoverDataUrl,
} from '../../utils/eventCoverGenerator';

import {
  buildFortalezaIsoTimestamp,
  formatIsoDateRangeToBr,
  formatIsoDateToBr,
  formatTimeRange,
  getCurrentMinutesInFortaleza,
  getTodayIsoDateInFortaleza,
  parseDateRangeFromText,
  parseTimeRangeFromText,
} from '../../utils/eventHelpers';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = Math.floor(1.4 * 1024 * 1024);

function parseTimeToMinutes(hhmm: string): number | null {
  const match = String(hhmm || '').trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export interface SubatividadeDraft {
  titulo: string;
  dia: string;
  horario: string;
  conta_percentual: boolean;
}

interface SubatividadeFormRow {
  titulo: string;
  diaIso: string;
  horaInicio: string;
  horaFim: string;
  conta_percentual: boolean;
}

export interface CreateEventPrefill {
  titulo?: string;
  local?: string;
  data_formatada?: string;
  horario_formatado?: string;
  descricao?: string;
  modalidade?: 'Presencial' | 'Online';
  categoria?: CategoriaEvento;
  tipo_evento?: TipoEvento;
  carga_horaria?: number;
  limite_vagas?: number;
  banner_url?: string | null;
}

export type CreateEventPayload = Omit<Evento, 'id_evento' | 'created_at' | 'inscritos_count'> & {
  subatividades?: SubatividadeDraft[];
};

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (eventoData: CreateEventPayload) => Promise<void> | void;
  organizadorId: number;
  availableOrganizers?: StaffOrganizerSummary[];
  prefillDraft?: CreateEventPrefill | null;
}

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  organizadorId,
  availableOrganizers = [],
  prefillDraft,
}) => {
  const [nome, setNome] = useState('');
  const [local, setLocal] = useState('');
  const [startDate, setStartDate] = useState<string>(() => getTodayIsoDateInFortaleza());
  const [endDate, setEndDate] = useState<string>(() => getTodayIsoDateInFortaleza());
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('18:00');
  const [descricao, setDescricao] = useState('');
  const [status, setStatus] = useState<StatusEvento>('PUBLICADO');
  const [modalidade, setModalidade] = useState<'Presencial' | 'Online'>('Presencial');
  const [tipoEvento, setTipoEvento] = useState<TipoEvento>('Palestra');
  const [categoria, setCategoria] = useState<CategoriaEvento>('Ensino');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [cargaHorariaInput, setCargaHorariaInput] = useState<string>('20');
  const [limiteVagasInput, setLimiteVagasInput] = useState<string>('100');
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [coverVariant, setCoverVariant] = useState(0);

  // Co-organizers, Subactivities & Certificate rules
  const [coOrganizadoresIds, setCoOrganizadoresIds] = useState<number[]>([]);
  const [emiteCertificado, setEmiteCertificado] = useState<boolean>(true);
  const [percentualMinimo, setPercentualMinimo] = useState<number>(75);
  const [subatividades, setSubatividades] = useState<SubatividadeFormRow[]>([]);

  const [imageError, setImageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [nomeError, setNomeError] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [horarioError, setHorarioError] = useState<string | null>(null);
  const [cargaError, setCargaError] = useState<string | null>(null);
  const [vagasError, setVagasError] = useState<string | null>(null);
  const [descricaoError, setDescricaoError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nomeInputRef = useRef<HTMLInputElement>(null);
  const localInputRef = useRef<HTMLInputElement>(null);
  const startDateInputRef = useRef<HTMLInputElement>(null);
  const startTimeInputRef = useRef<HTMLInputElement>(null);
  const descricaoInputRef = useRef<HTMLTextAreaElement>(null);

  const selectableOrganizers = availableOrganizers.filter((u) => u.id_usuario !== organizadorId);
  const cargaHoraria = Math.max(1, Math.min(200, Math.round(Number(cargaHorariaInput) || 20)));
  const limiteVagas = Math.max(5, Math.min(5000, Math.round(Number(limiteVagasInput) || 100)));
  const todayIsoFortaleza = getTodayIsoDateInFortaleza();

  useEffect(() => {
    if (isOpen && prefillDraft) {
      if (prefillDraft.titulo !== undefined) setNome(prefillDraft.titulo);
      if (prefillDraft.local !== undefined) setLocal(prefillDraft.local);
      if (prefillDraft.data_formatada !== undefined) {
        const parsedRange = parseDateRangeFromText(prefillDraft.data_formatada);
        if (parsedRange.startIso) {
          setStartDate(parsedRange.startIso);
          setEndDate(parsedRange.endIso || parsedRange.startIso);
        }
      }
      if (prefillDraft.horario_formatado !== undefined) {
        const parsedTime = parseTimeRangeFromText(prefillDraft.horario_formatado);
        if (parsedTime.startTime) setStartTime(parsedTime.startTime);
        if (parsedTime.endTime) setEndTime(parsedTime.endTime);
      }
      if (prefillDraft.descricao !== undefined) setDescricao(prefillDraft.descricao);
      if (prefillDraft.modalidade !== undefined) setModalidade(prefillDraft.modalidade);
      if (prefillDraft.tipo_evento !== undefined) {
        setTipoEvento(prefillDraft.tipo_evento);
        if (!prefillDraft.categoria) {
          setCategoria(suggestCategoryForEventType(prefillDraft.tipo_evento));
        }
      }
      if (prefillDraft.categoria !== undefined) {
        setCategoria(prefillDraft.categoria);
        setCategoryTouched(true);
      }
      if (prefillDraft.carga_horaria !== undefined) {
        setCargaHorariaInput(String(prefillDraft.carga_horaria));
      }
      if (prefillDraft.limite_vagas !== undefined) {
        setLimiteVagasInput(String(prefillDraft.limite_vagas));
      }
      if (prefillDraft.banner_url !== undefined) setBannerUrl(prefillDraft.banner_url);
    }
  }, [isOpen, prefillDraft]);

  useEffect(() => {
    if (!isOpen) {
      setImageError(null);
      setFormError(null);
      setNomeError(null);
      setLocalError(null);
      setDataError(null);
      setHorarioError(null);
      setCargaError(null);
      setVagasError(null);
      setDescricaoError(null);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const validateNome = (value: string): string | null =>
    value.trim() ? null : 'O nome do evento é obrigatório.';

  const validateLocal = (value: string): string | null =>
    value.trim() ? null : 'O local do evento é obrigatório.';

  const validateDescricao = (value: string): string | null =>
    value.trim() ? null : 'A descrição do evento é obrigatória.';

  const validateDates = (nextStart: string, nextEnd: string): string | null => {
    if (!nextStart) return 'Selecione a data de início do evento.';
    const today = getTodayIsoDateInFortaleza();
    if (nextStart < today) return 'A data de início não pode ser anterior a hoje.';
    const effectiveEnd = nextEnd || nextStart;
    if (effectiveEnd < nextStart) {
      return 'A data de término não pode ser anterior à data de início.';
    }
    return null;
  };

  const validateTimes = (
    nextStartDate: string,
    nextEndDate: string,
    nextStartTime: string,
    nextEndTime: string
  ): string | null => {
    const sMin = parseTimeToMinutes(nextStartTime);
    const eMin = parseTimeToMinutes(nextEndTime);
    if (sMin === null || eMin === null) {
      return 'Selecione os horários de início e término.';
    }
    const effectiveEnd = nextEndDate || nextStartDate;
    if (effectiveEnd === nextStartDate && eMin <= sMin) {
      return 'No mesmo dia, a hora de término deve ser posterior à hora de início.';
    }
    if (nextStartDate === getTodayIsoDateInFortaleza()) {
      const nowMin = getCurrentMinutesInFortaleza();
      if (sMin < nowMin) {
        return 'Para eventos hoje, a hora de início não pode já ter passado (Horário de Fortaleza).';
      }
    }
    return null;
  };

  const validateCarga = (raw: string): string | null => {
    if (!raw.trim()) return 'Informe a carga horária (1 a 200h).';
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 1 || num > 200) {
      return 'Carga horária deve estar entre 1h e 200h.';
    }
    return null;
  };

  const validateVagas = (raw: string): string | null => {
    if (!raw.trim()) return 'Informe o limite de vagas (5 a 5.000).';
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 5 || num > 5000) {
      return 'Limite de vagas deve estar entre 5 e 5.000.';
    }
    return null;
  };

  const handleNomeChange = (value: string) => {
    setNome(value);
    if (nomeError) setNomeError(validateNome(value));
  };

  const handleLocalChange = (value: string) => {
    setLocal(value);
    if (localError) setLocalError(validateLocal(value));
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    const nextEnd = !endDate || endDate < nextStart ? nextStart : endDate;
    if (nextEnd !== endDate) setEndDate(nextEnd);
    setDataError(validateDates(nextStart, nextEnd));
    setHorarioError(validateTimes(nextStart, nextEnd, startTime, endTime));
  };

  const handleEndDateChange = (nextEnd: string) => {
    const resolvedEnd = nextEnd || startDate;
    setEndDate(resolvedEnd);
    setDataError(validateDates(startDate, resolvedEnd));
    setHorarioError(validateTimes(startDate, resolvedEnd, startTime, endTime));
  };

  const handleStartTimeChange = (nextStartTime: string) => {
    setStartTime(nextStartTime);
    setHorarioError(validateTimes(startDate, endDate, nextStartTime, endTime));
  };

  const handleEndTimeChange = (nextEndTime: string) => {
    setEndTime(nextEndTime);
    setHorarioError(validateTimes(startDate, endDate, startTime, nextEndTime));
  };

  const handleDescricaoChange = (value: string) => {
    setDescricao(value);
    if (descricaoError) setDescricaoError(validateDescricao(value));
  };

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
        diaIso: startDate || getTodayIsoDateInFortaleza(),
        horaInicio: startTime || '08:00',
        horaFim: endTime || '10:00',
        conta_percentual: true,
      },
    ]);
  };

  const handleUpdateSubatividade = (
    idx: number,
    patch: Partial<SubatividadeFormRow>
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

    const effectiveEndDate = endDate || startDate;
    const nextNomeError = validateNome(nome);
    const nextLocalError = validateLocal(local);
    const nextDataError = validateDates(startDate, effectiveEndDate);
    const nextHorarioError = validateTimes(startDate, effectiveEndDate, startTime, endTime);
    const nextCargaError = validateCarga(cargaHorariaInput);
    const nextVagasError = validateVagas(limiteVagasInput);
    const nextDescricaoError = validateDescricao(descricao);

    setNomeError(nextNomeError);
    setLocalError(nextLocalError);
    setDataError(nextDataError);
    setHorarioError(nextHorarioError);
    setCargaError(nextCargaError);
    setVagasError(nextVagasError);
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
      startDateInputRef.current?.focus();
      return;
    }
    if (nextHorarioError) {
      startTimeInputRef.current?.focus();
      return;
    }
    if (nextCargaError || nextVagasError) {
      return;
    }
    if (nextDescricaoError) {
      descricaoInputRef.current?.focus();
      return;
    }

    const formattedData = formatIsoDateRangeToBr(startDate, effectiveEndDate);
    const formattedHorario = formatTimeRange(startTime, endTime);
    const dataInicioIso = buildFortalezaIsoTimestamp(startDate, startTime);
    const dataFimIso = buildFortalezaIsoTimestamp(effectiveEndDate, endTime);

    const validSubatividades: SubatividadeDraft[] = subatividades
      .map((s) => ({
        titulo: s.titulo.trim(),
        dia: s.diaIso ? formatIsoDateToBr(s.diaIso) : formattedData,
        horario: formatTimeRange(s.horaInicio || startTime, s.horaFim || endTime) || formattedHorario,
        conta_percentual: s.conta_percentual,
      }))
      .filter((s) => s.titulo.length >= 2);

    setIsSubmitting(true);
    setFormError(null);
    setImageError(null);

    try {
      await onCreate({
        id_organizador: organizadorId,
        co_organizadores_ids: coOrganizadoresIds,
        emite_certificado: emiteCertificado,
        percentual_minimo_presenca: emiteCertificado
          ? Math.max(0, Math.min(100, Math.round(Number(percentualMinimo) || 0)))
          : 0,
        titulo: nome.trim(),
        descricao: descricao.trim() || 'Descrição oficial do evento acadêmico no IFCE.',
        banner_url: bannerUrl,
        data_inicio: dataInicioIso,
        data_fim: dataFimIso,
        inicio_inscricoes: new Date().toISOString(),
        fim_inscricoes: dataInicioIso,
        status,
        local: local.trim(),
        modalidade,
        categoria,
        tipo_evento: tipoEvento,
        carga_horaria: Math.max(1, Math.min(200, Math.round(Number(cargaHorariaInput) || 20))),
        limite_vagas: Math.max(5, Math.min(5000, Math.round(Number(limiteVagasInput) || 100))),
        data_formatada: formattedData,
        horario_formatado: formattedHorario,
        subatividades: validSubatividades.length > 0 ? validSubatividades : undefined,
      });

      const resetToday = getTodayIsoDateInFortaleza();
      setNome('');
      setLocal('');
      setStartDate(resetToday);
      setEndDate(resetToday);
      setStartTime('08:00');
      setEndTime('18:00');
      setDescricao('');
      setTipoEvento('Palestra');
      setCategoria('Ensino');
      setCategoryTouched(false);
      setCargaHorariaInput('20');
      setLimiteVagasInput('100');
      setBannerUrl(null);
      setCoOrganizadoresIds([]);
      setEmiteCertificado(true);
      setPercentualMinimo(75);
      setSubatividades([]);
      setImageError(null);
      setFormError(null);
      setNomeError(null);
      setLocalError(null);
      setDataError(null);
      setHorarioError(null);
      setCargaError(null);
      setVagasError(null);
      setDescricaoError(null);
      onClose();
    } catch (err: any) {
      setFormError(
        err?.message || 'Não foi possível criar o evento. Verifique os dados e tente novamente.'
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
        `A imagem selecionada possui ${sizeMb} MB e excede o limite de 1,4 MB. Escolha uma imagem menor (seus dados foram mantidos).`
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

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-6 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-event-modal-title"
        className="relative w-full max-w-6xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-slate-900 backdrop-blur-2xl border border-slate-300 dark:border-white/15 iv-zenith-card rounded-2xl sm:rounded-3xl shadow-2xl shadow-slate-950/30 dark:shadow-black/75 iv-modal-in my-auto"
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-8 py-4 sm:py-5 border-b border-slate-200 dark:border-white/10 bg-emerald-50/80 dark:bg-emerald-950/40 rounded-t-2xl sm:rounded-t-3xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/70 border border-emerald-300/70 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="create-event-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 leading-tight tracking-tight"
              >
                Criar Novo Evento
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                Configure cronograma, co-organizadores e critérios de certificação
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all duration-300 hover:scale-105 cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-8 flex flex-col lg:flex-row gap-6 lg:gap-8">
          <div className="w-full lg:w-72 xl:w-80 shrink-0 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Imagem de Divulgação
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
                      Enviar banner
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
                    titulo: nome.trim() || 'Evento Acadêmico IFCE',
                    tipoEvento,
                    categoria,
                    cargaHoraria,
                    modalidade,
                    variant: nextVariant,
                  });
                  if (generated) {
                    setImageError(null);
                    setBannerUrl(generated);
                  }
                }}
                className="mt-2.5 w-full py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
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
                Publicação Inicial
              </label>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('PUBLICADO')}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer min-h-[42px] border ${
                    status === 'PUBLICADO'
                      ? 'bg-[#16a34a] text-white border-[#15803d] shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Publicar Agora</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('RASCUNHO')}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer min-h-[42px] border ${
                    status === 'RASCUNHO'
                      ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-950 dark:border-slate-600 shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  Salvar como Rascunho
                </button>
              </div>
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
                  Emitirá certificado digital aos participantes
                </span>
              </label>

              {emiteCertificado && (
                <div>
                  <label
                    htmlFor="create-event-min-pct"
                    className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Presença mínima exigida (%)
                  </label>
                  <input
                    id="create-event-min-pct"
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    value={percentualMinimo}
                    onChange={(e) =>
                      setPercentualMinimo(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900 font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-4 min-w-0">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <div className="md:col-span-7">
                <label
                  htmlFor="create-event-nome"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Nome do Evento
                </label>
                <input
                  ref={nomeInputRef}
                  id="create-event-nome"
                  type="text"
                  value={nome}
                  onChange={(e) => handleNomeChange(e.target.value)}
                  onBlur={() => setNomeError(validateNome(nome))}
                  placeholder="Ex: Semana da Computação 2026"
                  aria-invalid={Boolean(nomeError)}
                  aria-describedby={nomeError ? 'create-event-nome-error' : undefined}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all min-h-[44px] ${
                    nomeError
                      ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  required
                />
                {nomeError && (
                  <p
                    id="create-event-nome-error"
                    role="alert"
                    className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                  >
                    {nomeError}
                  </p>
                )}
              </div>

              <div className="md:col-span-5">
                <label
                  htmlFor="create-event-local"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Local
                </label>
                <input
                  ref={localInputRef}
                  id="create-event-local"
                  type="text"
                  value={local}
                  onChange={(e) => handleLocalChange(e.target.value)}
                  onBlur={() => setLocalError(validateLocal(local))}
                  placeholder="Ex: Auditório Central - IFCE Campus Cedro"
                  aria-invalid={Boolean(localError)}
                  aria-describedby={localError ? 'create-event-local-error' : undefined}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all min-h-[44px] ${
                    localError
                      ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  required
                />
                {localError && (
                  <p
                    id="create-event-local-error"
                    role="alert"
                    className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                  >
                    {localError}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  Modalidade
                </label>
                <select
                  value={modalidade}
                  onChange={(e) => setModalidade(e.target.value as 'Presencial' | 'Online')}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px]"
                >
                  <option value="Presencial">Presencial</option>
                  <option value="Online">Online</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="create-event-categoria"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Categoria Acadêmica
                </label>
                <select
                  id="create-event-categoria"
                  value={categoria}
                  onChange={(e) => {
                    setCategoryTouched(true);
                    setCategoria(e.target.value as CategoriaEvento);
                  }}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px]"
                >
                  <option value="Ensino">Ensino</option>
                  <option value="Pesquisa">Pesquisa</option>
                  <option value="Extensão">Extensão</option>
                  <option value="Workshop">Workshop</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="create-event-carga"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Carga Horária (h)
                </label>
                <input
                  id="create-event-carga"
                  type="number"
                  min={1}
                  max={200}
                  value={cargaHorariaInput}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCargaHorariaInput(next);
                    if (cargaError) setCargaError(validateCarga(next));
                  }}
                  onBlur={() => setCargaError(validateCarga(cargaHorariaInput))}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border font-mono tabular-nums text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px] ${
                    cargaError
                      ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                />
                {cargaError && (
                  <p role="alert" className="mt-1 text-[11px] font-semibold text-red-700 dark:text-red-400">
                    {cargaError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="create-event-vagas"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Limite de Vagas
                </label>
                <input
                  id="create-event-vagas"
                  type="number"
                  min={5}
                  max={5000}
                  value={limiteVagasInput}
                  onChange={(e) => {
                    const next = e.target.value;
                    setLimiteVagasInput(next);
                    if (vagasError) setVagasError(validateVagas(next));
                  }}
                  onBlur={() => setVagasError(validateVagas(limiteVagasInput))}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border font-mono tabular-nums text-sm text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[44px] ${
                    vagasError
                      ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                />
                {vagasError && (
                  <p role="alert" className="mt-1 text-[11px] font-semibold text-red-700 dark:text-red-400">
                    {vagasError}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  Tipo do Evento (Personalização Visual)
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
                      onClick={() => {
                        setTipoEvento(tipoOpt);
                        if (!categoryTouched) {
                          setCategoria(suggestCategoryForEventType(tipoOpt));
                        }
                      }}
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

            <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-slate-800/45 border border-slate-300 dark:border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Agenda Oficial (Calendário e Relógio · Horário de Fortaleza)
                </span>
                <span className="text-[11px] font-mono font-semibold text-emerald-800 dark:text-emerald-400">
                  {formatIsoDateRangeToBr(startDate, endDate)} · {formatTimeRange(startTime, endTime)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="create-event-start-date"
                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Data de Início
                  </label>
                  <input
                    ref={startDateInputRef}
                    id="create-event-start-date"
                    type="date"
                    min={todayIsoFortaleza}
                    value={startDate}
                    onChange={(e) => handleStartDateChange(e.target.value)}
                    aria-invalid={Boolean(dataError)}
                    className={`w-full px-3 py-2.5 bg-white dark:bg-slate-900 rounded-xl border text-sm font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] outline-none transition-all min-h-[44px] ${
                      dataError
                        ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="create-event-end-date"
                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Data de Término
                  </label>
                  <input
                    id="create-event-end-date"
                    type="date"
                    min={startDate || todayIsoFortaleza}
                    value={endDate}
                    onChange={(e) => handleEndDateChange(e.target.value)}
                    aria-invalid={Boolean(dataError)}
                    className={`w-full px-3 py-2.5 bg-white dark:bg-slate-900 rounded-xl border text-sm font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] outline-none transition-all min-h-[44px] ${
                      dataError
                        ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="create-event-start-time"
                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Hora de Início
                  </label>
                  <input
                    ref={startTimeInputRef}
                    id="create-event-start-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    aria-invalid={Boolean(horarioError)}
                    className={`w-full px-3 py-2.5 bg-white dark:bg-slate-900 rounded-xl border text-sm font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] outline-none transition-all min-h-[44px] ${
                      horarioError
                        ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="create-event-end-time"
                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Hora de Término
                  </label>
                  <input
                    id="create-event-end-time"
                    type="time"
                    value={endTime}
                    onChange={(e) => handleEndTimeChange(e.target.value)}
                    aria-invalid={Boolean(horarioError)}
                    className={`w-full px-3 py-2.5 bg-white dark:bg-slate-900 rounded-xl border text-sm font-mono text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] outline-none transition-all min-h-[44px] ${
                      horarioError
                        ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                    required
                  />
                </div>
              </div>

              {(dataError || horarioError) && (
                <div className="space-y-1">
                  {dataError && (
                    <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">
                      {dataError}
                    </p>
                  )}
                  {horarioError && (
                    <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">
                      {horarioError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Co-Organizers Multi-Select */}
            {selectableOrganizers.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-800/50 border border-slate-300 dark:border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>Organizadores Compartilhados (Opcional)</span>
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

            {/* Official Schedule / Subactivities Builder */}
            <div className="p-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-800/50 border border-slate-300 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <CalendarClock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>Cronograma Oficial & Subatividades (Listas de Presença)</span>
                </div>
                <button
                  type="button"
                  onClick={handleAddSubatividade}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Adicionar Subatividade</span>
                </button>
              </div>

              {subatividades.length === 0 ? (
                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  Se desejar dividir o evento em múltiplas palestras, oficinas ou dias com listas de
                  frequência independentes, adicione as subatividades aqui. Caso contrário, será
                  criada uma sessão principal única automaticamente.
                </p>
              ) : (
                <div className="space-y-2">
                  {subatividades.map((sub, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-300 dark:border-white/10 grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={sub.titulo}
                        onChange={(e) => handleUpdateSubatividade(idx, { titulo: e.target.value })}
                        placeholder={`Nome da subatividade #${idx + 1} (ex: Abertura / Oficina)`}
                        className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-500 outline-none focus:border-emerald-600"
                      />
                      <input
                        type="date"
                        value={sub.diaIso}
                        onChange={(e) => handleUpdateSubatividade(idx, { diaIso: e.target.value })}
                        aria-label={`Data da subatividade ${idx + 1}`}
                        className="md:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] outline-none focus:border-emerald-600"
                      />
                      <div className="md:col-span-3 grid grid-cols-2 gap-1.5">
                        <input
                          type="time"
                          value={sub.horaInicio}
                          onChange={(e) => handleUpdateSubatividade(idx, { horaInicio: e.target.value })}
                          aria-label={`Início da subatividade ${idx + 1}`}
                          className="px-2 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] outline-none focus:border-emerald-600"
                        />
                        <input
                          type="time"
                          value={sub.horaFim}
                          onChange={(e) => handleUpdateSubatividade(idx, { horaFim: e.target.value })}
                          aria-label={`Término da subatividade ${idx + 1}`}
                          className="px-2 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] outline-none focus:border-emerald-600"
                        />
                      </div>
                      <div className="md:col-span-3 flex items-center justify-between gap-2 px-1">
                        <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-w-0">
                          <input
                            type="checkbox"
                            checked={sub.conta_percentual}
                            onChange={(e) =>
                              handleUpdateSubatividade(idx, { conta_percentual: e.target.checked })
                            }
                            className="w-3.5 h-3.5 rounded text-emerald-600 border-slate-400 cursor-pointer shrink-0"
                          />
                          <span className="truncate">Conta % p/ cert.</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubatividade(idx)}
                          className="p-1.5 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer shrink-0"
                          aria-label={`Remover subatividade ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="create-event-descricao"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  Descrição e Programação
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const nextDesc = buildPersuasiveDescription({
                        titulo: nome.trim() || 'Evento Acadêmico IFCE',
                        tipoEvento,
                        categoria,
                        cargaHoraria,
                        modalidade,
                        local: local.trim() || undefined,
                      });
                      handleDescricaoChange(nextDesc);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/60 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>Gerar Descrição</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const schedule = buildEventScheduleText({
                        titulo: nome.trim() || 'Evento IFCE',
                        tipoEvento,
                        cargaHoraria,
                        horario: formatTimeRange(startTime, endTime) || undefined,
                      });
                      const combined = descricao.trim()
                        ? `${descricao.trim()}\n\n${schedule}`
                        : schedule;
                      handleDescricaoChange(combined);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-800/60 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>+ Cronograma</span>
                  </button>
                </div>
              </div>
              <textarea
                ref={descricaoInputRef}
                id="create-event-descricao"
                rows={4}
                value={descricao}
                onChange={(e) => handleDescricaoChange(e.target.value)}
                onBlur={() => setDescricaoError(validateDescricao(descricao))}
                placeholder="Detalhes da programação, submissão de trabalhos, palestrantes e carga horária para certificados..."
                aria-invalid={Boolean(descricaoError)}
                aria-describedby={descricaoError ? 'create-event-descricao-error' : undefined}
                className={`w-full p-3.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none resize-y min-h-[112px] transition-all ${
                  descricaoError
                    ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                    : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                }`}
                required
              />
              {descricaoError && (
                <p
                  id="create-event-descricao-error"
                  role="alert"
                  className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                >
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
                <span>{isSubmitting ? 'Criando evento...' : 'Salvar e Criar Evento'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
