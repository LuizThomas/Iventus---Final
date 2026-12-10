import {
  Atividade,
  Evento,
  Frequencia,
  Inscricao,
  PerfilUsuario,
  StatusPresenca,
} from '../types/index.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const EVENT_TIMEZONE = 'America/Fortaleza';
export const EVENT_TIMEZONE_OFFSET = '-03:00';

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

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export function getFortalezaDateTimeParts(nowMs: number = Date.now()): {
  isoDate: string;
  hhmm: string;
  minutes: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: EVENT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(nowMs));
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const year = map.year || '2026';
  const month = map.month || '01';
  const day = map.day || '01';
  const hour = map.hour === '24' ? '00' : map.hour || '00';
  const minute = map.minute || '00';
  return {
    isoDate: `${year}-${month}-${day}`,
    hhmm: `${hour}:${minute}`,
    minutes: Number(hour) * 60 + Number(minute),
  };
}

export function getTodayIsoDateInFortaleza(nowMs: number = Date.now()): string {
  return getFortalezaDateTimeParts(nowMs).isoDate;
}

export function getCurrentMinutesInFortaleza(nowMs: number = Date.now()): number {
  return getFortalezaDateTimeParts(nowMs).minutes;
}

export function formatIsoDateToBr(isoDate: string): string {
  const match = String(isoDate || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatIsoDateRangeToBr(startIso: string, endIso?: string | null): string {
  const startBr = formatIsoDateToBr(startIso);
  if (!endIso || endIso === startIso) return startBr;
  return `${startBr} a ${formatIsoDateToBr(endIso)}`;
}

export function formatTimeRange(startTime: string, endTime?: string | null): string {
  const s = String(startTime || '').trim();
  const e = String(endTime || '').trim();
  if (!s) return '';
  if (!e) return s;
  return `${s} - ${e}`;
}

export function parseSingleDateToIso(token: string): string | null {
  const clean = String(token || '').trim();
  if (!clean) return null;

  const isoPrefix = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoPrefix) {
    const y = Number(isoPrefix[1]);
    const m = Number(isoPrefix[2]);
    const d = Number(isoPrefix[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  const brMatch = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (brMatch) {
    const d = Number(brMatch[1]);
    const m = Number(brMatch[2]);
    const y = Number(brMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  const extMatch = clean.match(/^(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s+de\s+(\d{4})$/i);
  if (extMatch) {
    const d = Number(extMatch[1]);
    const m = PT_MONTHS[extMatch[2].toLowerCase()];
    const y = Number(extMatch[3]);
    if (m && isValidCalendarDate(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  return null;
}

export function parseDateRangeFromText(raw: string): {
  startIso: string | null;
  endIso: string | null;
} {
  const clean = String(raw || '').trim();
  if (!clean) return { startIso: null, endIso: null };

  const sameMonthRange = clean.match(
    /^(\d{1,2})\s*(?:a|ate|até|-|–)\s*(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s+de\s+(\d{4})$/i
  );
  if (sameMonthRange) {
    const d1 = Number(sameMonthRange[1]);
    const d2 = Number(sameMonthRange[2]);
    const m = PT_MONTHS[sameMonthRange[3].toLowerCase()];
    const y = Number(sameMonthRange[4]);
    if (m && isValidCalendarDate(y, m, d1) && isValidCalendarDate(y, m, d2)) {
      return {
        startIso: `${y}-${pad2(m)}-${pad2(d1)}`,
        endIso: `${y}-${pad2(m)}-${pad2(d2)}`,
      };
    }
  }

  const crossMonthRange = clean.match(
    /^(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s*(?:a|ate|até|-|–)\s*(\d{1,2})\s+de\s+([a-zçãõáéíóúâêô]+)\s+de\s+(\d{4})$/i
  );
  if (crossMonthRange) {
    const d1 = Number(crossMonthRange[1]);
    const m1 = PT_MONTHS[crossMonthRange[2].toLowerCase()];
    const d2 = Number(crossMonthRange[3]);
    const m2 = PT_MONTHS[crossMonthRange[4].toLowerCase()];
    const y = Number(crossMonthRange[5]);
    if (m1 && m2 && isValidCalendarDate(y, m1, d1) && isValidCalendarDate(y, m2, d2)) {
      return {
        startIso: `${y}-${pad2(m1)}-${pad2(d1)}`,
        endIso: `${y}-${pad2(m2)}-${pad2(d2)}`,
      };
    }
  }

  const rangeParts = clean.split(/\s+(?:a|ate|até|–)\s+|\s+-\s+/i);
  if (rangeParts.length === 2) {
    const startIso = parseSingleDateToIso(rangeParts[0]);
    const endIso = parseSingleDateToIso(rangeParts[1]);
    if (startIso) {
      return { startIso, endIso: endIso || startIso };
    }
  }

  const single = parseSingleDateToIso(clean);
  if (single) {
    return { startIso: single, endIso: single };
  }

  return { startIso: null, endIso: null };
}

export function parseSingleTimeTokenToHhmm(token: string): string | null {
  const clean = String(token || '').trim();
  if (!clean) return null;
  const match = clean.match(/^(?:(\d{1,2}):(\d{2})|(\d{1,2})h(\d{2})?)\s*(?:h|hs|hr|hrs)?$/i);
  if (!match) return null;
  const hours = Number(match[1] ?? match[3]);
  const minutes = Number(match[2] ?? match[4] ?? 0);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

export function parseTimeRangeFromText(raw: string): {
  startTime: string | null;
  endTime: string | null;
} {
  const clean = String(raw || '').trim();
  if (!clean) return { startTime: null, endTime: null };

  const parts = clean.split(/\s*(?:-|–|a|ate|até|às|as)\s*/i).filter(Boolean);
  if (parts.length === 0) return { startTime: null, endTime: null };

  const startTime = parseSingleTimeTokenToHhmm(parts[0]);
  const endTime = parts.length >= 2 ? parseSingleTimeTokenToHhmm(parts[1]) : null;
  return { startTime, endTime };
}

export function buildFortalezaIsoTimestamp(isoDate: string, hhmm: string): string {
  const cleanDate = isoDate.trim();
  const cleanTime = hhmm.trim() || '00:00';
  return `${cleanDate}T${cleanTime}:00${EVENT_TIMEZONE_OFFSET}`;
}

export function parseRawTimestampInFortaleza(raw?: string | null): number | null {
  const clean = String(raw || '').trim();
  if (!clean) return null;

  // Has explicit timezone offset or Z suffix
  if (/([zZ]|[+-]\d{2}:\d{2})$/.test(clean)) {
    const ms = Date.parse(clean);
    return Number.isFinite(ms) ? ms : null;
  }

  // ISO-like string without timezone (treat as America/Fortaleza UTC-3)
  const localMatch = clean.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (localMatch) {
    const datePart = localMatch[1];
    const hh = localMatch[2] || '00';
    const mm = localMatch[3] || '00';
    const ss = localMatch[4] || '00';
    const ms = Date.parse(`${datePart}T${hh}:${mm}:${ss}${EVENT_TIMEZONE_OFFSET}`);
    return Number.isFinite(ms) ? ms : null;
  }

  const ms = Date.parse(clean);
  return Number.isFinite(ms) ? ms : null;
}

export function formatTimestampFortaleza(ms: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: EVENT_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(ms))
    .replace(',', ' às');
}

export function parseEventStartTimestampMs(
  ev?: Pick<Evento, 'data_inicio' | 'data_formatada' | 'horario_formatado'> | null
): number | null {
  if (!ev) return null;

  const { startIso: formattedStartIso } = parseDateRangeFromText(ev.data_formatada || '');
  const { startTime: formattedStartTime } = parseTimeRangeFromText(ev.horario_formatado || '');

  const rawDataInicio = String(ev.data_inicio || '').trim();
  const rawIsoMs = parseRawTimestampInFortaleza(rawDataInicio);
  const rawIsoDate = rawIsoMs !== null ? getFortalezaDateTimeParts(rawIsoMs).isoDate : null;

  // Prefer data_formatada + horario_formatado whenever available and consistent,
  // avoiding legacy hardcoded placeholder '2026-10-20 08:00:00' mismatches.
  if (formattedStartIso) {
    const timeToUse =
      formattedStartTime ||
      (rawIsoMs !== null && rawIsoDate === formattedStartIso
        ? getFortalezaDateTimeParts(rawIsoMs).hhmm
        : '00:00');
    const ms = Date.parse(buildFortalezaIsoTimestamp(formattedStartIso, timeToUse));
    if (Number.isFinite(ms)) return ms;
  }

  return rawIsoMs;
}

export interface EventStartLockInfo {
  isLocked: boolean;
  startMs: number | null;
  formattedStart: string | null;
  reason: string | null;
}

export function getEventStartLockInfo(
  ev?: Pick<Evento, 'data_inicio' | 'data_formatada' | 'horario_formatado'> | null,
  nowMs: number = Date.now()
): EventStartLockInfo {
  const startMs = parseEventStartTimestampMs(ev);
  if (startMs === null) {
    return {
      isLocked: false,
      startMs: null,
      formattedStart: null,
      reason: null,
    };
  }

  const formattedStart = formatTimestampFortaleza(startMs);
  if (nowMs < startMs) {
    return {
      isLocked: true,
      startMs,
      formattedStart,
      reason: `O registro de presença e a emissão de certificados só serão liberados a partir do início do evento em ${formattedStart} (Horário de Brasília/Fortaleza).`,
    };
  }

  return {
    isLocked: false,
    startMs,
    formattedStart,
    reason: null,
  };
}

export function canUserManageEvento(
  userId: number,
  userRole: PerfilUsuario,
  ev: Pick<Evento, 'id_organizador' | 'co_organizadores_ids'>
): boolean {
  if (userRole === 'ADMINISTRADOR') return true;
  if (ev.id_organizador === userId) return true;
  return Array.isArray(ev.co_organizadores_ids) && ev.co_organizadores_ids.includes(userId);
}

export function isUserEventoCreatorOrAdmin(
  userId: number,
  userRole: PerfilUsuario,
  ev: Pick<Evento, 'id_organizador'>
): boolean {
  return userRole === 'ADMINISTRADOR' || ev.id_organizador === userId;
}

export function getRetentionRemainingMs(
  ev: Pick<Evento, 'status' | 'status_alterado_em'>
): number | null {
  if (ev.status !== 'ENCERRADO' && ev.status !== 'CANCELADO') return null;
  if (!ev.status_alterado_em) return SEVEN_DAYS_MS;
  const ts = new Date(ev.status_alterado_em).getTime();
  if (!Number.isFinite(ts)) return null;
  return Math.max(0, SEVEN_DAYS_MS - (Date.now() - ts));
}

export function getRetentionCountdownLabel(
  ev: Pick<Evento, 'status' | 'status_alterado_em'>
): string | null {
  const remainingMs = getRetentionRemainingMs(ev);
  if (remainingMs === null) return null;
  if (remainingMs <= 0) return 'Expira em breve';
  const totalHours = Math.ceil(remainingMs / (60 * 60 * 1000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days >= 1) {
    return hours > 0 ? `Remove em ${days}d ${hours}h` : `Remove em ${days}d`;
  }
  return `Remove em ${Math.max(1, totalHours)}h`;
}

export interface SessionAttendanceCount {
  presentes: number;
  justificadas: number;
  faltas: number;
  naoRegistrados: number;
}

export function getInscriptionSessionStatus(
  inscricao: Inscricao,
  frequencias: Frequencia[],
  atividadeId: number
): StatusPresenca | null {
  const match = frequencias.find(
    (f) =>
      f.id_inscricao === inscricao.id_inscricao &&
      (f.id_atividade ?? inscricao.id_atividade) === atividadeId
  );
  if (match) {
    return match.status_presenca || (match.presente ? 'P' : 'F');
  }
  if (inscricao.id_atividade === atividadeId) {
    if (inscricao.status_presenca) return inscricao.status_presenca;
    if (inscricao.presente === true) return 'P';
    if (inscricao.presente === false) return 'F';
  }
  return null;
}

export function computeParticipantAttendancePercentage(
  inscricao: Inscricao,
  eventActivities: Atividade[],
  frequencias: Frequencia[]
): {
  percentual: number;
  countableTotal: number;
  attendedCount: number;
  justifiedCount: number;
} {
  const countable = eventActivities.filter((a) => a.conta_percentual !== false);
  const targetSessions = countable.length > 0 ? countable : eventActivities;

  if (targetSessions.length === 0) {
    const isP = inscricao.status_presenca === 'P' || inscricao.presente === true;
    const isJ = inscricao.status_presenca === 'J';
    return {
      percentual: isP || isJ ? 100 : 0,
      countableTotal: 1,
      attendedCount: isP ? 1 : 0,
      justifiedCount: isJ ? 1 : 0,
    };
  }

  let attendedCount = 0;
  let justifiedCount = 0;

  for (const session of targetSessions) {
    const st = getInscriptionSessionStatus(inscricao, frequencias, session.id_atividade);
    if (st === 'P') attendedCount += 1;
    else if (st === 'J') justifiedCount += 1;
  }

  const effectiveCredits = attendedCount + justifiedCount;
  const percentual = Math.round((effectiveCredits / targetSessions.length) * 100);

  return {
    percentual,
    countableTotal: targetSessions.length,
    attendedCount,
    justifiedCount,
  };
}
