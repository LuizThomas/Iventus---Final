import {
  Atividade,
  Evento,
  Frequencia,
  Inscricao,
  PerfilUsuario,
  StatusPresenca,
} from '../types';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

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

export function getRetentionRemainingMs(ev: Pick<Evento, 'status' | 'status_alterado_em'>): number | null {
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
