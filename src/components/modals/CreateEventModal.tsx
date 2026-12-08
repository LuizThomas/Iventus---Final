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

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = Math.floor(1.4 * 1024 * 1024);

const PT_MONTHS: Record<string, number> = {
  janeiro: 1,
  jan: 1,
  fevereiro: 2,
  fev: 2,
  marco: 3,
  'março': 3,
  mar: 3,
  abril: 4,
  abr: 4,
  maio: 5,
  mai: 5,
  junho: 6,
  jun: 6,
  julho: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  setembro: 9,
  set: 9,
  outubro: 10,
  out: 10,
  novembro: 11,
  nov: 11,
  dezembro: 12,
  dez: 12,
};

function makeValidLocalDate(year: number, month: number, day: number): Date | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function parseSingleDateToken(token: string): Date | null {
  const clean = token.trim();
  if (!clean) return null;

  const brMatch = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (brMatch) {
    return makeValidLocalDate(Number(brMatch[3]), Number(brMatch[2]), Number(brMatch[1]));
  }

  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return makeValidLocalDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  const extMatch = clean.match(/^(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s+de\s+(\d{4})$/i);
  if (extMatch) {
    const month = PT_MONTHS[extMatch[2].toLowerCase()];
    if (!month) return null;
    return makeValidLocalDate(Number(extMatch[3]), month, Number(extMatch[1]));
  }

  return null;
}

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

function parseEventDates(raw: string): {
  error: string | null;
  startDate: Date | null;
  endDate: Date | null;
} {
  const clean = raw.trim();
  if (!clean) {
    return { error: 'A data do evento é obrigatória.', startDate: null, endDate: null };
  }

  let startDate: Date | null = null;
  let endDate: Date | null = null;

  const sameMonthRange = clean.match(
    /^(\d{1,2})\s*(?:a|ate|até|-|–)\s*(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s+de\s+(\d{4})$/i
  );
  if (sameMonthRange) {
    const month = PT_MONTHS[sameMonthRange[3].toLowerCase()];
    const year = Number(sameMonthRange[4]);
    if (month) {
      startDate = makeValidLocalDate(year, month, Number(sameMonthRange[1]));
      endDate = makeValidLocalDate(year, month, Number(sameMonthRange[2]));
    }
  } else {
    const crossMonthRange = clean.match(
      /^(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s*(?:a|ate|até|-|–)\s*(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s+de\s+(\d{4})$/i
    );
    if (crossMonthRange) {
      const m1 = PT_MONTHS[crossMonthRange[2].toLowerCase()];
      const m2 = PT_MONTHS[crossMonthRange[4].toLowerCase()];
      const year = Number(crossMonthRange[5]);
      if (m1 && m2) {
        startDate = makeValidLocalDate(year, m1, Number(crossMonthRange[1]));
        endDate = makeValidLocalDate(year, m2, Number(crossMonthRange[3]));
      }
    } else {
      const rangeParts = clean.split(/\s+(?:a|ate|até|–)\s+|\s+-\s+/i);
      if (rangeParts.length === 2) {
        startDate = parseSingleDateToken(rangeParts[0]);
        endDate = parseSingleDateToken(rangeParts[1]);
      } else if (rangeParts.length === 1) {
        startDate = parseSingleDateToken(clean);
      }
    }
  }

  if (!startDate || (endDate === null && /\s+(?:a|ate|até|–|-)\s+/i.test(clean))) {
    return {
      error: 'Informe uma data válida (ex: 20/10/2026 ou 20 a 22 de Outubro de 2026).',
      startDate: null,
      endDate: null,
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  if (startDate.getTime() < today.getTime()) {
    return {
      error: 'A data do evento não pode ser anterior a hoje.',
      startDate,
      endDate,
    };
  }

  if (endDate && endDate.getTime() < startDate.getTime()) {
    return {
      error: 'A data de término não pode ser anterior à data de início.',
      startDate,
      endDate,
    };
  }

  return { error: null, startDate, endDate };
}

function parseSingleTimeToken(token: string): number | null {
  const clean = token.trim();
  if (!clean) return null;

  const match = clean.match(/^(?:(\d{1,2}):(\d{2})|(\d{1,2})h(\d{2})?)\s*(?:h|hs|hr|hrs)?$/i);
  if (!match) return null;

  const hours = Number(match[1] ?? match[3]);
  const minutes = Number(match[2] ?? match[4] ?? 0);

  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  return hours * 60 + minutes;
}

function validateEventTime(rawHorario: string, startDate: Date | null): string | null {
  const clean = rawHorario.trim();
  if (!clean) {
    return 'A hora do evento é obrigatória.';
  }

  const parts = clean.split(/\s*(?:-|–|a|ate|até|às|as)\s*/i).filter(Boolean);
  if (parts.length === 0 || parts.length > 2) {
    return 'Informe um horário válido (ex: 08:00h - 18:00h ou 14:00).';
  }

  const startMinutes = parseSingleTimeToken(parts[0]);
  const endMinutes = parts.length === 2 ? parseSingleTimeToken(parts[1]) : null;

  if (startMinutes === null || (parts.length === 2 && endMinutes === null)) {
    return 'Informe um horário válido (ex: 08:00h - 18:00h ou 14:00).';
  }

  if (endMinutes !== null && endMinutes < startMinutes) {
    return 'A hora de término não pode ser anterior à hora de início.';
  }

  if (startDate) {
    const now = new Date();
    const isToday =
      startDate.getFullYear() === now.getFullYear() &&
      startDate.getMonth() === now.getMonth() &&
      startDate.getDate() === now.getDate();

    if (isToday) {
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      if (startMinutes < currentMinutes) {
        return 'Para eventos hoje, a hora não pode já ter passado.';
      }
    }
  }

  return null;
}

export interface SubatividadeDraft {
  titulo: string;
  dia: string;
  horario: string;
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
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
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
  const [percentualMinimoInput, setPercentualMinimoInput] = useState<string>('75');
  const [subatividades, setSubatividades] = useState<SubatividadeDraft[]>([]);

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

  const nomeInputRef = useRef<HTMLInputElement>(null);
  const localInputRef = useRef<HTMLInputElement>(null);
  const dataInputRef = useRef<HTMLInputElement>(null);
  const horarioInputRef = useRef<HTMLInputElement>(null);
  const cargaHorariaInputRef = useRef<HTMLInputElement>(null);
  const limiteVagasInputRef = useRef<HTMLInputElement>(null);
  const percentualMinimoInputRef = useRef<HTMLInputElement>(null);
  const descricaoInputRef = useRef<HTMLTextAreaElement>(null);

  const selectableOrganizers = availableOrganizers.filter((u) => u.id_usuario !== organizadorId);

  useEffect(() => {
    if (isOpen && prefillDraft) {
      if (prefillDraft.titulo !== undefined) setNome(prefillDraft.titulo);
      if (prefillDraft.local !== undefined) setLocal(prefillDraft.local);
      if (prefillDraft.data_formatada !== undefined) setData(prefillDraft.data_formatada);
      if (prefillDraft.horario_formatado !== undefined) setHorario(prefillDraft.horario_formatado);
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
      setCargaHorariaError(null);
      setLimiteVagasError(null);
      setPercentualMinimoError(null);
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

  const handleNomeChange = (value: string) => {
    setNome(value);
    if (nomeError) setNomeError(validateNome(value));
  };

  const handleLocalChange = (value: string) => {
    setLocal(value);
    if (localError) setLocalError(validateLocal(value));
  };

  const handleDataChange = (value: string) => {
    setData(value);
    const parsed = parseEventDates(value);
    if (dataError) {
      setDataError(parsed.error);
    }
    if (horarioError) {
      setHorarioError(validateEventTime(horario, parsed.startDate));
    }
  };

  const handleDataBlur = () => {
    const parsed = parseEventDates(data);
    setDataError(parsed.error);
    if (horario.trim() || horarioError) {
      setHorarioError(validateEventTime(horario, parsed.startDate));
    }
  };

  const handleHorarioChange = (value: string) => {
    setHorario(value);
    if (horarioError) {
      const parsed = parseEventDates(data);
      setHorarioError(validateEventTime(value, parsed.startDate));
    }
  };

  const handleHorarioBlur = () => {
    const parsed = parseEventDates(data);
    setHorarioError(validateEventTime(horario, parsed.startDate));
  };

  const handleDescricaoChange = (value: string) => {
    setDescricao(value);
    if (descricaoError) setDescricaoError(validateDescricao(value));
  };

  const handleCargaHorariaChange = (value: string) => {
    setCargaHorariaInput(value);
    if (cargaHorariaError) {
      setCargaHorariaError(
        validateStrictIntInput(value, 'A carga horária', 1, 500, 'h').error
      );
    }
  };

  const handleLimiteVagasChange = (value: string) => {
    setLimiteVagasInput(value);
    if (limiteVagasError) {
      setLimiteVagasError(
        validateStrictIntInput(value, 'O limite de vagas', 1, 5000, '').error
      );
    }
  };

  const handlePercentualMinimoChange = (value: string) => {
    setPercentualMinimoInput(value);
    if (percentualMinimoError) {
      setPercentualMinimoError(
        validateStrictIntInput(value, 'A presença mínima', 0, 100, '%').error
      );
    }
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
        dia: data.trim() || 'Dia 1',
        horario: horario.trim() || '08:00h - 10:00h',
        conta_percentual: true,
      },
    ]);
  };

  const handleUpdateSubatividade = (
    idx: number,
    patch: Partial<SubatividadeDraft>
  ) => {
    setSubatividades((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveSubatividade = (idx: number) => {
    setSubatividades((prev) => prev.filter((_, i) => i !== idx));
  };

  const parsedWorkloadForHelper =
    validateStrictIntInput(cargaHorariaInput, 'A carga horária', 1, 500, 'h').value ?? 20;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextNomeError = validateNome(nome);
    const nextLocalError = validateLocal(local);
    const parsedDate = parseEventDates(data);
    const nextDataError = parsedDate.error;
    const nextHorarioError = validateEventTime(horario, parsedDate.startDate);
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
    const nextDescricaoError = validateDescricao(descricao);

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
    if (workloadValidation.error || workloadValidation.value === null) {
      cargaHorariaInputRef.current?.focus();
      return;
    }
    if (capacityValidation.error || capacityValidation.value === null) {
      limiteVagasInputRef.current?.focus();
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
    if (emiteCertificado && (minPercentValidation.error || minPercentValidation.value === null)) {
      percentualMinimoInputRef.current?.focus();
      return;
    }
    if (nextDescricaoError) {
      descricaoInputRef.current?.focus();
      return;
    }

    const validSubatividades = subatividades
      .map((s) => ({
        titulo: s.titulo.trim(),
        dia: s.dia.trim() || data.trim() || 'A definir',
        horario: s.horario.trim() || horario.trim() || '08:00h - 18:00h',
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
        percentual_minimo_presenca: emitsMinPct(emiteCertificado, minPercentValidation.value),
        titulo: nome.trim(),
        descricao: descricao.trim() || 'Descrição oficial do evento acadêmico no IFCE.',
        banner_url: bannerUrl,
        data_inicio: '2026-10-20 08:00:00',
        data_fim: '2026-10-22 18:00:00',
        inicio_inscricoes: '2026-09-01 00:00:00',
        fim_inscricoes: '2026-10-19 23:59:59',
        status,
        local: local.trim(),
        modalidade,
        categoria,
        tipo_evento: tipoEvento,
        carga_horaria: workloadValidation.value,
        limite_vagas: capacityValidation.value,
        data_formatada: data.trim() || '20 a 22 de Outubro de 2026',
        horario_formatado: horario.trim() || '08:00h - 18:00h',
        subatividades: validSubatividades.length > 0 ? validSubatividades : undefined,
      });

      setNome('');
      setLocal('');
      setData('');
      setHorario('');
      setDescricao('');
      setTipoEvento('Palestra');
      setCategoria('Ensino');
      setCategoryTouched(false);
      setCargaHorariaInput('20');
      setLimiteVagasInput('100');
      setBannerUrl(null);
      setCoOrganizadoresIds([]);
      setEmiteCertificado(true);
      setPercentualMinimoInput('75');
      setSubatividades([]);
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

  const emitsMinPct = (enabled: boolean, val: number | null) =>
    enabled && val !== null ? val : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 lg:p-6 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-event-modal-title"
        className="relative w-full max-w-6xl min-[1536px]:max-w-[1380px] max-h-[93dvh] overflow-y-auto overflow-x-hidden bg-white dark:bg-slate-900 backdrop-blur-2xl border border-slate-300 dark:border-white/15 iv-zenith-card rounded-2xl sm:rounded-3xl shadow-2xl shadow-slate-950/30 dark:shadow-black/75 iv-modal-in my-auto"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-8 py-4 sm:py-5 border-b border-slate-200 dark:border-white/10 bg-emerald-50/95 dark:bg-emerald-950/90 backdrop-blur-md rounded-t-2xl sm:rounded-t-3xl">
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
              <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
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

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6 lg:gap-8">
          <div className="w-full lg:w-80 xl:w-[340px] min-[1536px]:w-[360px] shrink-0 space-y-5">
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
                    cargaHoraria: parsedWorkloadForHelper,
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
                    className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Presença mínima exigida (%)
                  </label>
                  <input
                    ref={percentualMinimoInputRef}
                    id="create-event-min-pct"
                    type="text"
                    inputMode="numeric"
                    value={percentualMinimoInput}
                    onChange={(e) => handlePercentualMinimoChange(e.target.value)}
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
                    placeholder="Ex: 75"
                    aria-invalid={Boolean(percentualMinimoError)}
                    aria-describedby={
                      percentualMinimoError ? 'create-event-min-pct-error' : undefined
                    }
                    className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 outline-none transition-all min-h-[42px] ${
                      percentualMinimoError
                        ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                        : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                  />
                  {percentualMinimoError && (
                    <p
                      id="create-event-min-pct-error"
                      role="alert"
                      className="mt-1 text-[11px] font-semibold text-red-700 dark:text-red-400"
                    >
                      {percentualMinimoError}
                    </p>
                  )}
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
                  ref={cargaHorariaInputRef}
                  id="create-event-carga"
                  type="text"
                  inputMode="numeric"
                  value={cargaHorariaInput}
                  onChange={(e) => handleCargaHorariaChange(e.target.value)}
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
                  placeholder="Ex: 20"
                  aria-invalid={Boolean(cargaHorariaError)}
                  aria-describedby={cargaHorariaError ? 'create-event-carga-error' : undefined}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border font-mono tabular-nums text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all min-h-[44px] ${
                    cargaHorariaError
                      ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                />
                {cargaHorariaError && (
                  <p
                    id="create-event-carga-error"
                    role="alert"
                    className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                  >
                    {cargaHorariaError}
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
                  ref={limiteVagasInputRef}
                  id="create-event-vagas"
                  type="text"
                  inputMode="numeric"
                  value={limiteVagasInput}
                  onChange={(e) => handleLimiteVagasChange(e.target.value)}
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
                  placeholder="Ex: 100"
                  aria-invalid={Boolean(limiteVagasError)}
                  aria-describedby={limiteVagasError ? 'create-event-vagas-error' : undefined}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border font-mono tabular-nums text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all min-h-[44px] ${
                    limiteVagasError
                      ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                />
                {limiteVagasError && (
                  <p
                    id="create-event-vagas-error"
                    role="alert"
                    className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                  >
                    {limiteVagasError}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="create-event-data"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Data
                </label>
                <input
                  ref={dataInputRef}
                  id="create-event-data"
                  type="text"
                  value={data}
                  onChange={(e) => handleDataChange(e.target.value)}
                  onBlur={handleDataBlur}
                  placeholder="Ex: 20 a 22 de Outubro de 2026"
                  aria-invalid={Boolean(dataError)}
                  aria-describedby={dataError ? 'create-event-data-error' : undefined}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all min-h-[44px] ${
                    dataError
                      ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  required
                />
                {dataError && (
                  <p
                    id="create-event-data-error"
                    role="alert"
                    className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                  >
                    {dataError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="create-event-horario"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Horário
                </label>
                <input
                  ref={horarioInputRef}
                  id="create-event-horario"
                  type="text"
                  value={horario}
                  onChange={(e) => handleHorarioChange(e.target.value)}
                  onBlur={handleHorarioBlur}
                  placeholder="Ex: 08:00h - 18:00h"
                  aria-invalid={Boolean(horarioError)}
                  aria-describedby={horarioError ? 'create-event-horario-error' : undefined}
                  className={`w-full px-4 py-2.5 bg-white dark:bg-slate-800/80 rounded-xl border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition-all min-h-[44px] ${
                    horarioError
                      ? 'border-red-500 dark:border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                      : 'border-slate-300 dark:border-white/15 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  required
                />
                {horarioError && (
                  <p
                    id="create-event-horario-error"
                    role="alert"
                    className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400"
                  >
                    {horarioError}
                  </p>
                )}
              </div>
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
                          placeholder={`Nome da subatividade #${idx + 1} (ex: Abertura / Oficina)`}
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
                          placeholder="Horário (ex: 14:00 - 16:00)"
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
                        <button
                          type="button"
                          onClick={() => handleRemoveSubatividade(idx)}
                          className="p-2 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer shrink-0"
                          aria-label={`Remover subatividade ${idx + 1}`}
                        >
                          <Trash2 className="w-4 h-4" />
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
                        cargaHoraria: parsedWorkloadForHelper,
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
                        cargaHoraria: parsedWorkloadForHelper,
                        horario: horario.trim() || undefined,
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
