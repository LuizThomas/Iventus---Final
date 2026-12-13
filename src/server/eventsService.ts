import crypto from 'crypto';
import {
  query,
  isConfiguredWithRealDatabase,
  ensurePostgresSchema,
  inMemoryEvents,
  inMemoryActivities,
  inMemoryInscriptions,
  inMemoryAttendances,
  inMemoryCertificates,
  inMemoryFavorites,
  inMemoryFeedbacks,
  inMemoryEventLogs,
  inMemoryUsers,
} from '../lib/db.js';
import { sanitizeImageUrlOrDataUri } from './http.js';
import {
  Atividade,
  CategoriaEvento,
  Certificado,
  Evento,
  EventoAuditLog,
  EventoFeedback,
  Frequencia,
  Inscricao,
  SolicitacaoCertificadoModeracao,
  StatusEvento,
  StatusPresenca,
  Usuario,
} from '../types/index.js';
import {
  XP_PER_FEEDBACK,
  inferEventCategory,
  normalizeCategoryValue,
} from '../utils/gamification.js';
import { inferEventType, normalizeEventTypeValue } from '../utils/eventThemes.js';
import { getEventStartLockInfo } from '../utils/eventHelpers.js';

type ModalidadeEvento = 'Presencial' | 'Online';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface SubatividadeInput {
  id_atividade?: number;
  titulo: string;
  dia?: string;
  horario?: string;
  conta_percentual?: boolean;
}

function parseCoOrganizerIds(raw: unknown, ownerId?: number): number[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  const unique = new Set<number>();
  for (const item of list) {
    const id = Number(item);
    if (Number.isInteger(id) && id > 0 && id !== ownerId) {
      unique.add(id);
    }
  }
  return Array.from(unique);
}

function canManageEvento(
  user: Omit<Usuario, 'senha_hash'>,
  ev: { id_organizador: number | string; co_organizadores_ids?: unknown }
): boolean {
  if (user.perfil === 'ADMINISTRADOR') return true;
  const ownerId = Number(ev.id_organizador);
  if (ownerId === user.id_usuario) return true;
  const coIds = parseCoOrganizerIds(ev.co_organizadores_ids, ownerId);
  return coIds.includes(user.id_usuario);
}

function normalizeStatusPresenca(rawStatus: unknown, fallbackPresente?: unknown): StatusPresenca {
  if (rawStatus === 'P' || rawStatus === 'F' || rawStatus === 'J') return rawStatus;
  if (typeof fallbackPresente === 'boolean') return fallbackPresente ? 'P' : 'F';
  return 'F';
}

function toCertificado(row: any): Certificado {
  return {
    id_certificado: Number(row.id_certificado),
    id_frequencia: Number(row.id_frequencia || 0),
    id_usuario: row.id_usuario ? Number(row.id_usuario) : undefined,
    id_evento: row.id_evento ? Number(row.id_evento) : undefined,
    codigo_validacao: row.codigo_validacao,
    data_emissao: row.data_emissao,
    status_aprovacao: row.status_aprovacao || 'APROVADO',
    participante_nome: row.participante_nome || '',
    participante_matricula: row.participante_matricula ?? undefined,
    evento_titulo: row.evento_titulo || '',
    atividade_titulo: row.atividade_titulo || '',
    organizador_nome: row.organizador_nome || 'IFCE Docente',
    carga_horaria: Number(row.carga_horaria || 20),
    data_evento: row.data_evento || '',
  };
}

function toAuditLog(row: any): EventoAuditLog {
  return {
    id_log: Number(row.id_log),
    id_evento: Number(row.id_evento),
    autor_id: row.autor_id ? Number(row.autor_id) : null,
    autor_nome: row.autor_nome || 'Sistema',
    acao: row.acao,
    detalhes: row.detalhes ?? null,
    created_at: row.created_at,
  };
}

function removeInMemoryEventCascade(eventoId: number): void {
  const idx = inMemoryEvents.findIndex((e) => e.id_evento === eventoId);
  if (idx !== -1) inMemoryEvents.splice(idx, 1);

  const removedActivityIds = new Set(
    inMemoryActivities.filter((a) => a.id_evento === eventoId).map((a) => a.id_atividade)
  );
  for (let i = inMemoryActivities.length - 1; i >= 0; i--) {
    if (inMemoryActivities[i].id_evento === eventoId) {
      inMemoryActivities.splice(i, 1);
    }
  }

  const removedInscriptionIds = new Set(
    inMemoryInscriptions
      .filter((ins) => ins.id_evento === eventoId || removedActivityIds.has(ins.id_atividade))
      .map((ins) => ins.id_inscricao)
  );
  for (let i = inMemoryInscriptions.length - 1; i >= 0; i--) {
    if (removedInscriptionIds.has(inMemoryInscriptions[i].id_inscricao)) {
      inMemoryInscriptions.splice(i, 1);
    }
  }

  for (let i = inMemoryAttendances.length - 1; i >= 0; i--) {
    if (
      removedInscriptionIds.has(inMemoryAttendances[i].id_inscricao) ||
      (inMemoryAttendances[i].id_atividade && removedActivityIds.has(inMemoryAttendances[i].id_atividade!))
    ) {
      inMemoryAttendances.splice(i, 1);
    }
  }

  for (let i = inMemoryFeedbacks.length - 1; i >= 0; i--) {
    if (inMemoryFeedbacks[i].id_evento === eventoId) {
      inMemoryFeedbacks.splice(i, 1);
    }
  }

  for (let i = inMemoryEventLogs.length - 1; i >= 0; i--) {
    if (inMemoryEventLogs[i].id_evento === eventoId) {
      inMemoryEventLogs.splice(i, 1);
    }
  }

  inMemoryFavorites.forEach((favs, uid) => {
    inMemoryFavorites.set(
      uid,
      favs.filter((id) => id !== eventoId)
    );
  });
}

export async function purgeExpiredClosedEvents(): Promise<void> {
  if (isConfiguredWithRealDatabase) {
    await ensurePostgresSchema();
    await query(
      `DELETE FROM evento
       WHERE status IN ('ENCERRADO', 'CANCELADO')
         AND status_alterado_em IS NOT NULL
         AND status_alterado_em <= (CURRENT_TIMESTAMP - INTERVAL '7 days')`
    );
    return;
  }

  const now = Date.now();
  const expiredIds = inMemoryEvents
    .filter((ev) => {
      if (ev.status !== 'ENCERRADO' && ev.status !== 'CANCELADO') return false;
      if (!ev.status_alterado_em) return false;
      const ts = new Date(ev.status_alterado_em).getTime();
      return Number.isFinite(ts) && now - ts >= SEVEN_DAYS_MS;
    })
    .map((ev) => ev.id_evento);

  for (const id of expiredIds) {
    removeInMemoryEventCascade(id);
  }
}

async function appendEventLog(params: {
  id_evento: number;
  autor_id?: number | null;
  autor_nome: string;
  acao: string;
  detalhes?: string | null;
}): Promise<EventoAuditLog> {
  if (isConfiguredWithRealDatabase) {
    const res = await query(
      `INSERT INTO evento_log (id_evento, autor_id, autor_nome, acao, detalhes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_log, id_evento, autor_id, autor_nome, acao, detalhes, created_at::text AS created_at`,
      [
        params.id_evento,
        params.autor_id || null,
        params.autor_nome.slice(0, 120),
        params.acao.slice(0, 80),
        params.detalhes || null,
      ]
    );
    return toAuditLog(res.rows[0]);
  }

  const nextId =
    inMemoryEventLogs.length > 0 ? Math.max(...inMemoryEventLogs.map((l) => l.id_log)) + 1 : 1;
  const created: EventoAuditLog = {
    id_log: nextId,
    id_evento: params.id_evento,
    autor_id: params.autor_id ?? null,
    autor_nome: params.autor_nome,
    acao: params.acao,
    detalhes: params.detalhes ?? null,
    created_at: new Date().toISOString(),
  };
  inMemoryEventLogs.unshift(created);
  return created;
}

export async function getEventLogs(
  staffUser: Omit<Usuario, 'senha_hash'>,
  eventoId: number
): Promise<EventoAuditLog[]> {
  await ensurePostgresSchema();
  await purgeExpiredClosedEvents();

  if (isConfiguredWithRealDatabase) {
    const evRes = await query(
      `SELECT id_evento, id_organizador, co_organizadores_ids FROM evento WHERE id_evento = $1 LIMIT 1`,
      [eventoId]
    );
    if (evRes.rows.length === 0) {
      const err = new Error('Evento não encontrado.');
      (err as any).statusCode = 404;
      throw err;
    }
    if (!canManageEvento(staffUser, evRes.rows[0])) {
      const err = new Error('Sem permissão para visualizar logs deste evento.');
      (err as any).statusCode = 403;
      throw err;
    }
    const res = await query(
      `SELECT id_log, id_evento, autor_id, autor_nome, acao, detalhes, created_at::text AS created_at
       FROM evento_log
       WHERE id_evento = $1
       ORDER BY created_at DESC, id_log DESC
       LIMIT 150`,
      [eventoId]
    );
    return res.rows.map(toAuditLog);
  }

  const ev = inMemoryEvents.find((e) => e.id_evento === eventoId);
  if (!ev) {
    const err = new Error('Evento não encontrado.');
    (err as any).statusCode = 404;
    throw err;
  }
  if (!canManageEvento(staffUser, ev)) {
    const err = new Error('Sem permissão para visualizar logs deste evento.');
    (err as any).statusCode = 403;
    throw err;
  }
  return inMemoryEventLogs
    .filter((l) => l.id_evento === eventoId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((l) => ({ ...l }));
}

function hydrateCoOrganizerNames(
  coIds: number[],
  userNameMap: Map<number, string>
): string[] {
  return coIds.map((id) => userNameMap.get(id)).filter((n): n is string => Boolean(n));
}

export interface WorkspaceSnapshot {
  eventos: Evento[];
  atividades: Atividade[];
  inscricoes: Inscricao[];
  frequencias: Frequencia[];
  certificados: Certificado[];
  favoritos: number[];
  solicitacoesCertificado: SolicitacaoCertificadoModeracao[];
  feedbacks: EventoFeedback[];
  logs: EventoAuditLog[];
}

export async function getWorkspaceDataForUser(
  user: Omit<Usuario, 'senha_hash'>
): Promise<WorkspaceSnapshot> {
  await ensurePostgresSchema();
  await purgeExpiredClosedEvents();

  if (isConfiguredWithRealDatabase) {
    const staffNamesRes = await query<{ id_usuario: number; nome: string }>(
      `SELECT id_usuario, nome FROM usuario WHERE perfil IN ('PROFESSOR', 'ADMINISTRADOR')`
    );
    const staffNameMap = new Map(staffNamesRes.rows.map((r) => [Number(r.id_usuario), r.nome]));

    const eventsRes = await query(
      `SELECT
         e.id_evento,
         e.id_organizador,
         COALESCE(u.nome, 'Coordenação IFCE') AS organizador_nome,
         e.co_organizadores_ids,
         e.titulo,
         COALESCE(e.descricao, '') AS descricao,
         e.banner_url,
         e.data_inicio::text AS data_inicio,
         e.data_fim::text AS data_fim,
         e.inicio_inscricoes::text AS inicio_inscricoes,
         e.fim_inscricoes::text AS fim_inscricoes,
         e.status,
         e.status_alterado_em::text AS status_alterado_em,
         COALESCE(e.emite_certificado, TRUE) AS emite_certificado,
         COALESCE(e.percentual_minimo_presenca, 75) AS percentual_minimo_presenca,
         e.local,
         e.modalidade,
         e.categoria,
         e.tipo_evento,
         e.carga_horaria,
         COALESCE(
           e.limite_vagas,
           (SELECT MAX(a.limite_vagas) FROM atividade a WHERE a.id_evento = e.id_evento),
           100
         ) AS limite_vagas,
         e.horario_formatado,
         e.data_formatada,
         e.created_at::text AS created_at,
         COALESCE((
           SELECT COUNT(*)::int
           FROM inscricao i
           JOIN atividade a ON a.id_atividade = i.id_atividade
           WHERE a.id_evento = e.id_evento AND i.status = 'CONFIRMADA'
         ), 0) AS inscritos_count
       FROM evento e
       LEFT JOIN usuario u ON u.id_usuario = e.id_organizador
       ORDER BY e.created_at DESC, e.id_evento DESC`
    );

    const activitiesRes = await query(
      `SELECT
         a.id_atividade,
         a.id_evento,
         a.titulo,
         a.descricao,
         a.tipo,
         a.dia,
         a.horario,
         COALESCE(a.conta_percentual, TRUE) AS conta_percentual,
         a.data_hora_inicio::text AS data_hora_inicio,
         a.data_hora_fim::text AS data_hora_fim,
         a.local,
         a.limite_vagas,
         a.carga_horaria,
         a.created_at::text AS created_at,
         COALESCE((
           SELECT COUNT(*)::int FROM inscricao i WHERE i.id_atividade = a.id_atividade AND i.status = 'CONFIRMADA'
         ), 0) AS vagas_ocupadas
       FROM atividade a
       ORDER BY a.id_atividade ASC`
    );

    const isStaff = user.perfil === 'PROFESSOR' || user.perfil === 'ADMINISTRADOR';
    const inscRes = await query(
      `SELECT
         i.id_inscricao,
         i.id_usuario,
         i.id_atividade,
         i.data_inscricao::text AS data_inscricao,
         i.status,
         u.nome AS usuario_nome,
         u.email AS usuario_email,
         u.matricula AS usuario_matricula,
         u.perfil AS usuario_perfil,
         a.titulo AS atividade_titulo,
         e.titulo AS evento_titulo,
         e.id_evento AS evento_id,
         e.local AS evento_local,
         e.modalidade AS evento_modalidade,
         COALESCE(e.data_formatada, e.data_inicio::text) AS evento_data,
         lat.presente AS presente,
         lat.status_presenca AS status_presenca,
         lat.data_registro::text AS frequencia_registrada_em
       FROM inscricao i
       JOIN usuario u ON u.id_usuario = i.id_usuario
       JOIN atividade a ON a.id_atividade = i.id_atividade
       JOIN evento e ON e.id_evento = a.id_evento
       LEFT JOIN LATERAL (
         SELECT f.presente, f.status_presenca, f.data_registro
         FROM frequencia f
         WHERE f.id_inscricao = i.id_inscricao
         ORDER BY CASE WHEN f.status_presenca = 'P' THEN 0 ELSE 1 END, f.data_registro DESC
         LIMIT 1
       ) lat ON TRUE
       WHERE ($1::boolean = TRUE OR i.id_usuario = $2)
       ORDER BY i.data_inscricao DESC`,
      [isStaff, user.id_usuario]
    );

    const freqRes = await query(
      `SELECT f.id_frequencia, f.id_inscricao, COALESCE(f.id_atividade, i.id_atividade) AS id_atividade,
              f.presente, COALESCE(f.status_presenca, CASE WHEN f.presente THEN 'P' ELSE 'F' END) AS status_presenca,
              f.data_registro::text AS data_registro
       FROM frequencia f
       JOIN inscricao i ON i.id_inscricao = f.id_inscricao
       WHERE ($1::boolean = TRUE OR i.id_usuario = $2)`,
      [isStaff, user.id_usuario]
    );

    const certRes = await query(
      `SELECT
         id_certificado,
         COALESCE(id_frequencia, 0) AS id_frequencia,
         id_usuario,
         id_evento,
         codigo_validacao,
         data_emissao::text AS data_emissao,
         status_aprovacao,
         participante_nome,
         participante_matricula,
         evento_titulo,
         atividade_titulo,
         organizador_nome,
         carga_horaria,
         data_evento
       FROM certificado
       WHERE ($1::boolean = TRUE OR id_usuario = $2 OR LOWER(COALESCE(participante_nome, '')) = LOWER($3))
       ORDER BY data_emissao DESC`,
      [isStaff, user.id_usuario, user.nome]
    );

    const favRes = await query<{ id_evento: number }>(
      `SELECT id_evento FROM favorito WHERE id_usuario = $1`,
      [user.id_usuario]
    );

    const isAdmin = user.perfil === 'ADMINISTRADOR';
    const fbRes = await query(
      `SELECT
         fb.id_feedback,
         fb.id_evento,
         fb.id_usuario,
         fb.nota,
         fb.comentario,
         fb.check_in_confirmado,
         fb.created_at::text AS created_at,
         e.titulo AS evento_titulo,
         e.id_organizador AS organizador_id,
         u.nome AS usuario_nome,
         u.email AS usuario_email
       FROM feedback_evento fb
       LEFT JOIN evento e ON e.id_evento = fb.id_evento
       LEFT JOIN usuario u ON u.id_usuario = fb.id_usuario
       WHERE (
         $1::boolean = TRUE
         OR fb.id_usuario = $2
         OR e.id_organizador = $2
         OR COALESCE(e.co_organizadores_ids, '[]'::jsonb) @> to_jsonb($2::int)
       )
       ORDER BY fb.created_at DESC`,
      [isAdmin, user.id_usuario]
    );

    let logs: EventoAuditLog[] = [];
    if (isStaff) {
      const logsRes = await query(
        `SELECT l.id_log, l.id_evento, l.autor_id, l.autor_nome, l.acao, l.detalhes, l.created_at::text AS created_at
         FROM evento_log l
         JOIN evento e ON e.id_evento = l.id_evento
         WHERE (
           $1::boolean = TRUE
           OR e.id_organizador = $2
           OR COALESCE(e.co_organizadores_ids, '[]'::jsonb) @> to_jsonb($2::int)
         )
         ORDER BY l.created_at DESC, l.id_log DESC
         LIMIT 300`,
        [isAdmin, user.id_usuario]
      );
      logs = logsRes.rows.map(toAuditLog);
    }

    const allCerts: Certificado[] = certRes.rows.map(toCertificado);

    const solicitacoesCertificado: SolicitacaoCertificadoModeracao[] = allCerts.map((c) => ({
      id_certificado: c.id_certificado,
      evento_titulo: c.evento_titulo || 'Evento IFCE',
      organizador_nome: c.organizador_nome || 'Coordenação IFCE',
      data_solicitacao: new Date(c.data_emissao).toLocaleDateString('pt-BR'),
      status_moderacao: c.status_aprovacao || 'PENDENTE',
      participante_nome: c.participante_nome || 'Participante IFCE',
      participante_matricula: c.participante_matricula || null,
      codigo_validacao: c.codigo_validacao,
      carga_horaria: c.carga_horaria,
    }));

    return {
      eventos: eventsRes.rows.map((r) => {
        const ownerId = Number(r.id_organizador);
        const coIds = parseCoOrganizerIds(r.co_organizadores_ids, ownerId);
        return {
          ...r,
          id_evento: Number(r.id_evento),
          id_organizador: ownerId,
          co_organizadores_ids: coIds,
          co_organizadores_nomes: hydrateCoOrganizerNames(coIds, staffNameMap),
          status_alterado_em: r.status_alterado_em ?? null,
          emite_certificado: r.emite_certificado !== false,
          percentual_minimo_presenca: Number(r.percentual_minimo_presenca ?? 75),
          categoria: inferEventCategory({ categoria: r.categoria, titulo: r.titulo, descricao: r.descricao }),
          tipo_evento: inferEventType({
            tipo_evento: r.tipo_evento,
            categoria: r.categoria,
            titulo: r.titulo,
            descricao: r.descricao,
          }),
          carga_horaria: Number(r.carga_horaria || 20),
          limite_vagas: Number(r.limite_vagas || 100),
          inscritos_count: Number(r.inscritos_count || 0),
        };
      }),
      atividades: activitiesRes.rows.map((r) => ({
        ...r,
        id_atividade: Number(r.id_atividade),
        id_evento: Number(r.id_evento),
        dia: r.dia ?? undefined,
        horario: r.horario ?? undefined,
        conta_percentual: r.conta_percentual !== false,
        limite_vagas: Number(r.limite_vagas),
        vagas_ocupadas: Number(r.vagas_ocupadas || 0),
        carga_horaria: Number(r.carga_horaria || 20),
      })),
      inscricoes: inscRes.rows.map((r) => ({
        ...r,
        id_inscricao: Number(r.id_inscricao),
        id_usuario: Number(r.id_usuario),
        id_atividade: Number(r.id_atividade),
        evento_id: Number(r.evento_id),
        presente: r.presente === null || r.presente === undefined ? null : Boolean(r.presente),
        status_presenca:
          r.status_presenca === 'P' || r.status_presenca === 'F' || r.status_presenca === 'J'
            ? r.status_presenca
            : null,
      })),
      frequencias: freqRes.rows.map((r) => ({
        id_frequencia: Number(r.id_frequencia),
        id_inscricao: Number(r.id_inscricao),
        id_atividade: r.id_atividade ? Number(r.id_atividade) : undefined,
        presente: Boolean(r.presente),
        status_presenca: normalizeStatusPresenca(r.status_presenca, r.presente),
        data_registro: r.data_registro,
      })),
      certificados: allCerts.filter((c) => c.status_aprovacao === 'APROVADO'),
      favoritos: favRes.rows.map((r) => Number(r.id_evento)),
      solicitacoesCertificado,
      feedbacks: fbRes.rows.map((r) => ({
        id_feedback: Number(r.id_feedback),
        id_evento: Number(r.id_evento),
        id_usuario: Number(r.id_usuario),
        nota: Number(r.nota),
        comentario: r.comentario || null,
        check_in_confirmado: Boolean(r.check_in_confirmado),
        created_at: r.created_at,
        evento_titulo: r.evento_titulo || undefined,
        organizador_id: r.organizador_id ? Number(r.organizador_id) : undefined,
        usuario_nome: r.usuario_nome || undefined,
        usuario_email: r.usuario_email || undefined,
      })),
      logs,
    };
  }

  // Non-production preview fallback
  const staffNameMap = new Map(
    inMemoryUsers
      .filter((u) => u.perfil === 'PROFESSOR' || u.perfil === 'ADMINISTRADOR')
      .map((u) => [u.id_usuario, u.nome])
  );

  const eventos: Evento[] = inMemoryEvents.map((e) => {
    const coIds = parseCoOrganizerIds(e.co_organizadores_ids, e.id_organizador);
    return {
      ...e,
      co_organizadores_ids: coIds,
      co_organizadores_nomes: hydrateCoOrganizerNames(coIds, staffNameMap),
      status_alterado_em: e.status_alterado_em ?? null,
      emite_certificado: e.emite_certificado !== false,
      percentual_minimo_presenca: e.percentual_minimo_presenca ?? 75,
      inscritos_count: inMemoryInscriptions.filter(
        (i) => i.id_evento === e.id_evento && i.status === 'CONFIRMADA'
      ).length,
    };
  });

  const atividades: Atividade[] = inMemoryActivities.map((a) => ({
    ...a,
    conta_percentual: a.conta_percentual !== false,
    vagas_ocupadas: inMemoryInscriptions.filter(
      (i) => i.id_atividade === a.id_atividade && i.status === 'CONFIRMADA'
    ).length,
  }));

  const isStaff = user.perfil === 'PROFESSOR' || user.perfil === 'ADMINISTRADOR';
  const inscricoes: Inscricao[] = inMemoryInscriptions
    .filter((i) => isStaff || i.id_usuario === user.id_usuario)
    .map((i) => {
      const u = inMemoryUsers.find((usr) => usr.id_usuario === i.id_usuario);
      const ev = inMemoryEvents.find((evt) => evt.id_evento === i.id_evento);
      const act = inMemoryActivities.find((a) => a.id_atividade === i.id_atividade);
      const freqs = inMemoryAttendances.filter((f) => f.id_inscricao === i.id_inscricao);
      const presentFreq = freqs.find((f) => f.status_presenca === 'P' || f.presente) || freqs[0];
      return {
        id_inscricao: i.id_inscricao,
        id_usuario: i.id_usuario,
        id_atividade: i.id_atividade,
        data_inscricao: i.data_inscricao,
        status: i.status,
        usuario_nome: u?.nome || 'Participante',
        usuario_email: u?.email || undefined,
        usuario_matricula: u?.matricula || undefined,
        usuario_perfil: u?.perfil,
        atividade_titulo: act?.titulo,
        evento_titulo: ev?.titulo,
        evento_id: ev?.id_evento,
        evento_local: ev?.local,
        evento_modalidade: ev?.modalidade,
        evento_data: ev?.data_formatada || ev?.data_inicio,
        presente: presentFreq ? Boolean(presentFreq.presente) : null,
        status_presenca: presentFreq
          ? normalizeStatusPresenca(presentFreq.status_presenca, presentFreq.presente)
          : null,
        frequencia_registrada_em: presentFreq ? presentFreq.data_registro : null,
      };
    });

  const certificados: Certificado[] = inMemoryCertificates
    .filter((c) => c.status_aprovacao === 'APROVADO')
    .map(toCertificado);

  const solicitacoesCertificado: SolicitacaoCertificadoModeracao[] = inMemoryCertificates.map((c) => ({
    id_certificado: c.id_certificado,
    evento_titulo: c.evento_titulo,
    organizador_nome: c.organizador_nome,
    data_solicitacao: new Date(c.data_emissao).toLocaleDateString('pt-BR'),
    status_moderacao: c.status_aprovacao,
    participante_nome: c.participante_nome,
    participante_matricula: c.participante_matricula || null,
    codigo_validacao: c.codigo_validacao,
    carga_horaria: c.carga_horaria,
  }));

  const demoFeedbacks: EventoFeedback[] = inMemoryFeedbacks
    .filter((fb) => {
      if (user.perfil === 'ADMINISTRADOR') return true;
      if (fb.id_usuario === user.id_usuario) return true;
      const ev = inMemoryEvents.find((evt) => evt.id_evento === fb.id_evento);
      return ev ? canManageEvento(user, ev) : false;
    })
    .map((fb) => {
      const ev = inMemoryEvents.find((evt) => evt.id_evento === fb.id_evento);
      const author = inMemoryUsers.find((usr) => usr.id_usuario === fb.id_usuario);
      return {
        ...fb,
        evento_titulo: ev?.titulo,
        organizador_id: ev?.id_organizador,
        usuario_nome: author?.nome,
        usuario_email: author?.email,
      };
    });

  const logs: EventoAuditLog[] = isStaff
    ? inMemoryEventLogs
        .filter((l) => {
          if (user.perfil === 'ADMINISTRADOR') return true;
          const ev = inMemoryEvents.find((e) => e.id_evento === l.id_evento);
          return ev ? canManageEvento(user, ev) : false;
        })
        .map((l) => ({ ...l }))
    : [];

  return {
    eventos: eventos.map((e) => ({
      ...e,
      categoria: inferEventCategory(e),
      tipo_evento: inferEventType(e),
      carga_horaria: e.carga_horaria || 20,
      limite_vagas:
        e.limite_vagas ||
        inMemoryActivities.find((a) => a.id_evento === e.id_evento)?.limite_vagas ||
        100,
    })),
    atividades,
    inscricoes,
    frequencias: inMemoryAttendances.map((f) => ({
      id_frequencia: f.id_frequencia,
      id_inscricao: f.id_inscricao,
      id_atividade: f.id_atividade,
      presente: f.presente,
      status_presenca: normalizeStatusPresenca(f.status_presenca, f.presente),
      data_registro: f.data_registro,
    })),
    certificados,
    favoritos: inMemoryFavorites.get(user.id_usuario) || [],
    solicitacoesCertificado,
    feedbacks: demoFeedbacks,
    logs,
  };
}

export async function createEvent(
  user: Omit<Usuario, 'senha_hash'>,
  input: {
    titulo: string;
    descricao?: string;
    banner_url?: string | null;
    data_inicio?: string;
    data_fim?: string;
    inicio_inscricoes?: string;
    fim_inscricoes?: string;
    status?: StatusEvento;
    local: string;
    modalidade?: ModalidadeEvento;
    categoria?: CategoriaEvento | string | null;
    tipo_evento?: string | null;
    carga_horaria?: number;
    limite_vagas?: number | null;
    data_formatada?: string;
    horario_formatado?: string;
    co_organizadores_ids?: number[];
    emite_certificado?: boolean;
    percentual_minimo_presenca?: number;
    subatividades?: SubatividadeInput[];
  }
): Promise<{
  evento: Evento;
  atividade: Atividade;
  atividades: Atividade[];
  logs: EventoAuditLog[];
}> {
  await ensurePostgresSchema();

  const titulo = input.titulo ? input.titulo.trim() : '';
  const local = input.local ? input.local.trim() : '';
  if (titulo.length < 3 || !local) {
    const err = new Error('Informe o nome e o local do evento.');
    (err as any).statusCode = 400;
    throw err;
  }

  const sanitizedBanner =
    input.banner_url !== undefined ? sanitizeImageUrlOrDataUri(input.banner_url) : null;
  const status: StatusEvento =
    input.status && ['RASCUNHO', 'PUBLICADO', 'ENCERRADO', 'CANCELADO'].includes(input.status)
      ? input.status
      : 'PUBLICADO';
  const statusAlteradoEm =
    status === 'ENCERRADO' || status === 'CANCELADO' ? new Date().toISOString() : null;
  const modalidade: ModalidadeEvento = input.modalidade === 'Online' ? 'Online' : 'Presencial';
  const descricao =
    input.descricao?.trim() || 'Descrição oficial do evento acadêmico no IFCE.';
  const categoria: CategoriaEvento =
    normalizeCategoryValue(input.categoria) ||
    inferEventCategory({ titulo, descricao });
  const tipoEvento =
    normalizeEventTypeValue(input.tipo_evento) ||
    inferEventType({ titulo, descricao, categoria });
  const rawHours = Number(input.carga_horaria);
  const cargaHoraria =
    Number.isFinite(rawHours) && rawHours >= 1
      ? Math.min(200, Math.round(rawHours))
      : 20;
  const rawVagas = Number(input.limite_vagas);
  const limiteVagas =
    Number.isFinite(rawVagas) && rawVagas >= 5
      ? Math.min(5000, Math.round(rawVagas))
      : 100;
  const dataInicio = input.data_inicio || new Date(Date.now() + 7 * 86400000).toISOString();
  const dataFim = input.data_fim || new Date(Date.now() + 8 * 86400000).toISOString();
  const inicioInsc = input.inicio_inscricoes || new Date().toISOString();
  const fimInsc = input.fim_inscricoes || dataInicio;
  const dataFormatada = input.data_formatada?.trim() || 'A definir';
  const horarioFormatado = input.horario_formatado?.trim() || '08:00h - 18:00h';
  const coOrganizadoresIds = parseCoOrganizerIds(input.co_organizadores_ids, user.id_usuario);
  const emiteCertificado = input.emite_certificado !== false;
  const rawMinPercent = Number(input.percentual_minimo_presenca);
  const percentualMinimoPresenca = Number.isFinite(rawMinPercent)
    ? Math.max(0, Math.min(100, Math.round(rawMinPercent)))
    : 75;

  const cleanSubatividades = Array.isArray(input.subatividades)
    ? input.subatividades
        .map((s) => ({
          titulo: String(s?.titulo || '').trim(),
          dia: String(s?.dia || '').trim() || dataFormatada,
          horario: String(s?.horario || '').trim() || horarioFormatado,
          conta_percentual: s?.conta_percentual !== false,
        }))
        .filter((s) => s.titulo.length >= 2)
    : [];

  const subatividadesToInsert =
    cleanSubatividades.length > 0
      ? cleanSubatividades
      : [
          {
            titulo: `Sessão Principal - ${titulo}`,
            dia: dataFormatada,
            horario: horarioFormatado,
            conta_percentual: true,
          },
        ];

  if (isConfiguredWithRealDatabase) {
    const evRes = await query(
      `INSERT INTO evento (
        id_organizador, co_organizadores_ids, titulo, descricao, banner_url,
        data_inicio, data_fim, inicio_inscricoes, fim_inscricoes,
        local, modalidade, status, status_alterado_em, emite_certificado, percentual_minimo_presenca,
        categoria, tipo_evento, carga_horaria, limite_vagas, horario_formatado, data_formatada
      ) VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
      RETURNING *`,
      [
        user.id_usuario,
        JSON.stringify(coOrganizadoresIds),
        titulo,
        descricao,
        sanitizedBanner,
        dataInicio,
        dataFim,
        inicioInsc,
        fimInsc,
        local,
        modalidade,
        status,
        statusAlteradoEm,
        emiteCertificado,
        percentualMinimoPresenca,
        categoria,
        tipoEvento,
        cargaHoraria,
        limiteVagas,
        horarioFormatado,
        dataFormatada,
      ]
    );
    const createdEv = evRes.rows[0];

    const createdActivities: Atividade[] = [];
    for (const sub of subatividadesToInsert) {
      const actRes = await query(
        `INSERT INTO atividade (
          id_evento, titulo, descricao, tipo, dia, horario, conta_percentual,
          data_hora_inicio, data_hora_fim, local, limite_vagas, carga_horaria
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *`,
        [
          createdEv.id_evento,
          sub.titulo,
          descricao,
          tipoEvento,
          sub.dia,
          sub.horario,
          sub.conta_percentual,
          dataInicio,
          dataFim,
          local,
          limiteVagas,
          Math.max(1, Math.round(cargaHoraria / subatividadesToInsert.length)),
        ]
      );
      const a = actRes.rows[0];
      createdActivities.push({
        ...a,
        id_atividade: Number(a.id_atividade),
        id_evento: Number(a.id_evento),
        dia: a.dia ?? undefined,
        horario: a.horario ?? undefined,
        conta_percentual: a.conta_percentual !== false,
        carga_horaria: Number(a.carga_horaria || cargaHoraria),
        limite_vagas: Number(a.limite_vagas || limiteVagas),
        vagas_ocupadas: 0,
      });
    }

    const staffRes = await query<{ id_usuario: number; nome: string }>(
      `SELECT id_usuario, nome FROM usuario WHERE id_usuario = ANY($1::int[])`,
      [coOrganizadoresIds]
    );
    const nameMap = new Map(staffRes.rows.map((r) => [Number(r.id_usuario), r.nome]));

    const logEntry = await appendEventLog({
      id_evento: Number(createdEv.id_evento),
      autor_id: user.id_usuario,
      autor_nome: user.nome,
      acao: 'Evento Criado',
      detalhes: `Status ${status} · ${createdActivities.length} subatividade(s)${
        coOrganizadoresIds.length > 0 ? ` · ${coOrganizadoresIds.length} co-organizador(es)` : ''
      }.`,
    });

    return {
      evento: {
        ...createdEv,
        id_evento: Number(createdEv.id_evento),
        id_organizador: Number(createdEv.id_organizador),
        organizador_nome: user.nome,
        co_organizadores_ids: coOrganizadoresIds,
        co_organizadores_nomes: hydrateCoOrganizerNames(coOrganizadoresIds, nameMap),
        status_alterado_em: createdEv.status_alterado_em ?? statusAlteradoEm,
        emite_certificado: emiteCertificado,
        percentual_minimo_presenca: percentualMinimoPresenca,
        categoria,
        tipo_evento: tipoEvento,
        carga_horaria: Number(createdEv.carga_horaria || cargaHoraria),
        limite_vagas: Number(createdEv.limite_vagas || limiteVagas),
        inscritos_count: 0,
      },
      atividade: createdActivities[0],
      atividades: createdActivities,
      logs: [logEntry],
    };
  }

  const nextEvId =
    inMemoryEvents.length > 0 ? Math.max(...inMemoryEvents.map((e) => e.id_evento)) + 1 : 1;
  let nextActId =
    inMemoryActivities.length > 0
      ? Math.max(...inMemoryActivities.map((a) => a.id_atividade)) + 1
      : 1;

  const newEvent = {
    id_evento: nextEvId,
    id_organizador: user.id_usuario,
    organizador_nome: user.nome,
    co_organizadores_ids: coOrganizadoresIds,
    titulo,
    descricao,
    banner_url: sanitizedBanner,
    data_inicio: dataInicio,
    data_fim: dataFim,
    inicio_inscricoes: inicioInsc,
    fim_inscricoes: fimInsc,
    local,
    modalidade,
    status,
    status_alterado_em: statusAlteradoEm,
    emite_certificado: emiteCertificado,
    percentual_minimo_presenca: percentualMinimoPresenca,
    categoria,
    tipo_evento: tipoEvento,
    carga_horaria: cargaHoraria,
    limite_vagas: limiteVagas,
    horario_formatado: horarioFormatado,
    data_formatada: dataFormatada,
    created_at: new Date().toISOString(),
  };
  inMemoryEvents.unshift(newEvent);

  const createdActivities: Atividade[] = subatividadesToInsert.map((sub) => {
    const act = {
      id_atividade: nextActId++,
      id_evento: nextEvId,
      titulo: sub.titulo,
      descricao,
      tipo: tipoEvento,
      dia: sub.dia,
      horario: sub.horario,
      conta_percentual: sub.conta_percentual,
      data_hora_inicio: dataInicio,
      data_hora_fim: dataFim,
      local,
      limite_vagas: limiteVagas,
      carga_horaria: Math.max(1, Math.round(cargaHoraria / subatividadesToInsert.length)),
      created_at: new Date().toISOString(),
    };
    inMemoryActivities.push(act);
    return { ...act, vagas_ocupadas: 0 };
  });

  const nameMap = new Map(inMemoryUsers.map((u) => [u.id_usuario, u.nome]));
  const logEntry = await appendEventLog({
    id_evento: nextEvId,
    autor_id: user.id_usuario,
    autor_nome: user.nome,
    acao: 'Evento Criado',
    detalhes: `Status ${status} · ${createdActivities.length} subatividade(s)${
      coOrganizadoresIds.length > 0 ? ` · ${coOrganizadoresIds.length} co-organizador(es)` : ''
    }.`,
  });

  return {
    evento: {
      ...newEvent,
      co_organizadores_nomes: hydrateCoOrganizerNames(coOrganizadoresIds, nameMap),
      inscritos_count: 0,
    },
    atividade: createdActivities[0],
    atividades: createdActivities,
    logs: [logEntry],
  };
}

export async function updateEvent(
  user: Omit<Usuario, 'senha_hash'>,
  eventoId: number,
  updates: Partial<{
    titulo: string;
    descricao: string;
    local: string;
    data_inicio: string;
    data_fim: string;
    fim_inscricoes: string;
    data_formatada: string;
    horario_formatado: string;
    status: StatusEvento;
    banner_url: string | null;
    modalidade: ModalidadeEvento;
    categoria: CategoriaEvento;
    tipo_evento: string | null;
    carga_horaria: number;
    limite_vagas: number | null;
    co_organizadores_ids: number[];
    emite_certificado: boolean;
    percentual_minimo_presenca: number;
    subatividades: SubatividadeInput[];
  }>
): Promise<{ evento: Evento; atividades: Atividade[]; logs: EventoAuditLog[] }> {
  await ensurePostgresSchema();
  await purgeExpiredClosedEvents();

  const sanitizedBanner =
    updates.banner_url !== undefined ? sanitizeImageUrlOrDataUri(updates.banner_url) : undefined;
  const normalizedCategory = updates.categoria ? normalizeCategoryValue(updates.categoria) : null;
  const normalizedEventType = updates.tipo_evento ? normalizeEventTypeValue(updates.tipo_evento) : null;
  const normalizedHours =
    updates.carga_horaria && Number.isFinite(Number(updates.carga_horaria))
      ? Math.max(1, Math.min(200, Math.round(Number(updates.carga_horaria))))
      : null;
  const normalizedVagas =
    updates.limite_vagas && Number.isFinite(Number(updates.limite_vagas))
      ? Math.max(5, Math.min(5000, Math.round(Number(updates.limite_vagas))))
      : null;

  if (isConfiguredWithRealDatabase) {
    const existingRes = await query('SELECT * FROM evento WHERE id_evento = $1', [eventoId]);
    if (existingRes.rows.length === 0) {
      const err = new Error('Evento não encontrado.');
      (err as any).statusCode = 404;
      throw err;
    }
    const existing = existingRes.rows[0];

    if (!canManageEvento(user, existing)) {
      const err = new Error('Você só pode editar eventos criados ou co-organizados por você.');
      (err as any).statusCode = 403;
      throw err;
    }

    const ownerId = Number(existing.id_organizador);
    const prevStatus: StatusEvento = existing.status;
    const nextStatus: StatusEvento =
      updates.status && ['RASCUNHO', 'PUBLICADO', 'ENCERRADO', 'CANCELADO'].includes(updates.status)
        ? updates.status
        : existing.status;

    let nextStatusAlteradoEm: string | null = existing.status_alterado_em || null;
    if (nextStatus !== prevStatus) {
      if (nextStatus === 'ENCERRADO' || nextStatus === 'CANCELADO') {
        nextStatusAlteradoEm = new Date().toISOString();
      } else {
        nextStatusAlteradoEm = null;
      }
    } else if ((nextStatus === 'ENCERRADO' || nextStatus === 'CANCELADO') && !nextStatusAlteradoEm) {
      nextStatusAlteradoEm = new Date().toISOString();
    }

    const prevCoIds = parseCoOrganizerIds(existing.co_organizadores_ids, ownerId);
    const nextCoIds =
      updates.co_organizadores_ids !== undefined
        ? parseCoOrganizerIds(updates.co_organizadores_ids, ownerId)
        : prevCoIds;

    const nextEmiteCert =
      typeof updates.emite_certificado === 'boolean'
        ? updates.emite_certificado
        : existing.emite_certificado !== false;
    const nextMinPercent =
      updates.percentual_minimo_presenca !== undefined &&
      Number.isFinite(Number(updates.percentual_minimo_presenca))
        ? Math.max(0, Math.min(100, Math.round(Number(updates.percentual_minimo_presenca))))
        : Number(existing.percentual_minimo_presenca ?? 75);

    const updatedRes = await query(
      `UPDATE evento
       SET titulo = COALESCE($1, titulo),
           descricao = COALESCE($2, descricao),
           local = COALESCE($3, local),
           data_formatada = COALESCE($4, data_formatada),
           horario_formatado = COALESCE($5, horario_formatado),
           status = $6,
           status_alterado_em = $7,
           co_organizadores_ids = $8::jsonb,
           emite_certificado = $9,
           percentual_minimo_presenca = $10,
           banner_url = CASE WHEN $11::boolean THEN $12 ELSE banner_url END,
           modalidade = COALESCE($13, modalidade),
           categoria = COALESCE($14, categoria),
           tipo_evento = COALESCE($15, tipo_evento),
           carga_horaria = COALESCE($16, carga_horaria),
           limite_vagas = COALESCE($17, limite_vagas),
           data_inicio = COALESCE($18, data_inicio),
           data_fim = COALESCE($19, data_fim),
           fim_inscricoes = COALESCE($20, fim_inscricoes)
       WHERE id_evento = $21
       RETURNING *`,
      [
        updates.titulo?.trim() || null,
        updates.descricao?.trim() || null,
        updates.local?.trim() || null,
        updates.data_formatada?.trim() || null,
        updates.horario_formatado?.trim() || null,
        nextStatus,
        nextStatusAlteradoEm,
        JSON.stringify(nextCoIds),
        nextEmiteCert,
        nextMinPercent,
        sanitizedBanner !== undefined,
        sanitizedBanner ?? null,
        updates.modalidade || null,
        normalizedCategory,
        normalizedEventType,
        normalizedHours,
        normalizedVagas,
        updates.data_inicio?.trim() || null,
        updates.data_fim?.trim() || null,
        updates.fim_inscricoes?.trim() || updates.data_inicio?.trim() || null,
        eventoId,
      ]
    );
    const updated = updatedRes.rows[0];

    if (normalizedVagas) {
      await query(`UPDATE atividade SET limite_vagas = $1 WHERE id_evento = $2`, [
        normalizedVagas,
        eventoId,
      ]);
    }
    if (updates.data_inicio || updates.data_fim) {
      await query(
        `UPDATE atividade
         SET data_hora_inicio = COALESCE($1, data_hora_inicio),
             data_hora_fim = COALESCE($2, data_hora_fim)
         WHERE id_evento = $3`,
        [updates.data_inicio?.trim() || null, updates.data_fim?.trim() || null, eventoId]
      );
    }

    let scheduleChanged = false;
    if (Array.isArray(updates.subatividades)) {
      const cleanSubs = updates.subatividades
        .map((s) => ({
          id_atividade: s.id_atividade ? Number(s.id_atividade) : undefined,
          titulo: String(s?.titulo || '').trim(),
          dia: String(s?.dia || '').trim() || updated.data_formatada || 'A definir',
          horario: String(s?.horario || '').trim() || updated.horario_formatado || '08:00h - 18:00h',
          conta_percentual: s?.conta_percentual !== false,
        }))
        .filter((s) => s.titulo.length >= 2);

      if (cleanSubs.length > 0) {
        scheduleChanged = true;
        const currentActsRes = await query<{ id_atividade: number }>(
          `SELECT id_atividade FROM atividade WHERE id_evento = $1 ORDER BY id_atividade ASC`,
          [eventoId]
        );
        const existingActIds = new Set(currentActsRes.rows.map((r) => Number(r.id_atividade)));
        const keptActIds: number[] = [];

        for (const sub of cleanSubs) {
          if (sub.id_atividade && existingActIds.has(sub.id_atividade)) {
            await query(
              `UPDATE atividade SET titulo = $1, dia = $2, horario = $3, conta_percentual = $4
               WHERE id_atividade = $5 AND id_evento = $6`,
              [sub.titulo, sub.dia, sub.horario, sub.conta_percentual, sub.id_atividade, eventoId]
            );
            keptActIds.push(sub.id_atividade);
          } else {
            const insAct = await query<{ id_atividade: number }>(
              `INSERT INTO atividade (
                id_evento, titulo, descricao, tipo, dia, horario, conta_percentual,
                data_hora_inicio, data_hora_fim, local, limite_vagas, carga_horaria
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
              RETURNING id_atividade`,
              [
                eventoId,
                sub.titulo,
                updated.descricao || '',
                updated.tipo_evento || 'Palestra',
                sub.dia,
                sub.horario,
                sub.conta_percentual,
                updated.data_inicio,
                updated.data_fim,
                updated.local,
                Number(updated.limite_vagas || 100),
                Math.max(1, Math.round(Number(updated.carga_horaria || 20) / cleanSubs.length)),
              ]
            );
            keptActIds.push(Number(insAct.rows[0].id_atividade));
          }
        }

        const primarySurvivingId = keptActIds[0];
        const toDeleteIds = Array.from(existingActIds).filter((id) => !keptActIds.includes(id));
        if (toDeleteIds.length > 0 && primarySurvivingId) {
          // Safely migrate any inscriptions before deleting removed subactivities
          await query(
            `UPDATE inscricao i
             SET id_atividade = $1
             WHERE i.id_atividade = ANY($2::int[])
               AND NOT EXISTS (
                 SELECT 1 FROM inscricao i2
                 WHERE i2.id_usuario = i.id_usuario AND i2.id_atividade = $1
               )`,
            [primarySurvivingId, toDeleteIds]
          );
          await query(`DELETE FROM atividade WHERE id_evento = $1 AND id_atividade = ANY($2::int[])`, [
            eventoId,
            toDeleteIds,
          ]);
        }
      }
    }

    const actsAfterRes = await query(
      `SELECT a.*, COALESCE((SELECT COUNT(*)::int FROM inscricao i WHERE i.id_atividade = a.id_atividade AND i.status = 'CONFIRMADA'), 0) AS vagas_ocupadas
       FROM atividade a WHERE a.id_evento = $1 ORDER BY a.id_atividade ASC`,
      [eventoId]
    );
    const updatedActivities: Atividade[] = actsAfterRes.rows.map((a) => ({
      ...a,
      id_atividade: Number(a.id_atividade),
      id_evento: Number(a.id_evento),
      dia: a.dia ?? undefined,
      horario: a.horario ?? undefined,
      conta_percentual: a.conta_percentual !== false,
      limite_vagas: Number(a.limite_vagas || 100),
      vagas_ocupadas: Number(a.vagas_ocupadas || 0),
      carga_horaria: Number(a.carga_horaria || 20),
    }));

    const coChanged =
      JSON.stringify([...prevCoIds].sort()) !== JSON.stringify([...nextCoIds].sort());
    if (nextStatus !== prevStatus) {
      await appendEventLog({
        id_evento: eventoId,
        autor_id: user.id_usuario,
        autor_nome: user.nome,
        acao: 'Status Alterado',
        detalhes: `Status alterado de ${prevStatus} para ${nextStatus}.`,
      });
    }
    if (coChanged) {
      await appendEventLog({
        id_evento: eventoId,
        autor_id: user.id_usuario,
        autor_nome: user.nome,
        acao: 'Co-organizadores Atualizados',
        detalhes: `Lista de co-organizadores definida com ${nextCoIds.length} docente(s).`,
      });
    }
    if (scheduleChanged) {
      await appendEventLog({
        id_evento: eventoId,
        autor_id: user.id_usuario,
        autor_nome: user.nome,
        acao: 'Cronograma Atualizado',
        detalhes: `${updatedActivities.length} subatividade(s) oficial(is) configurada(s).`,
      });
    }
    if (nextStatus === prevStatus && !coChanged && !scheduleChanged) {
      await appendEventLog({
        id_evento: eventoId,
        autor_id: user.id_usuario,
        autor_nome: user.nome,
        acao: 'Dados Atualizados',
        detalhes: `Informações gerais de "${updated.titulo}" editadas.`,
      });
    }

    const staffRes = await query<{ id_usuario: number; nome: string }>(
      `SELECT id_usuario, nome FROM usuario WHERE id_usuario = ANY($1::int[])`,
      [nextCoIds]
    );
    const nameMap = new Map(staffRes.rows.map((r) => [Number(r.id_usuario), r.nome]));
    const logs = await getEventLogs(user, eventoId);

    return {
      evento: {
        ...updated,
        id_evento: Number(updated.id_evento),
        id_organizador: ownerId,
        co_organizadores_ids: nextCoIds,
        co_organizadores_nomes: hydrateCoOrganizerNames(nextCoIds, nameMap),
        status_alterado_em: updated.status_alterado_em ?? nextStatusAlteradoEm,
        emite_certificado: nextEmiteCert,
        percentual_minimo_presenca: nextMinPercent,
        categoria: inferEventCategory({
          categoria: updated.categoria,
          titulo: updated.titulo,
          descricao: updated.descricao,
        }),
        tipo_evento: inferEventType({
          tipo_evento: updated.tipo_evento,
          categoria: updated.categoria,
          titulo: updated.titulo,
          descricao: updated.descricao,
        }),
        carga_horaria: Number(updated.carga_horaria || 20),
        limite_vagas: Number(updated.limite_vagas || 100),
      },
      atividades: updatedActivities,
      logs,
    };
  }

  const idx = inMemoryEvents.findIndex((e) => e.id_evento === eventoId);
  if (idx === -1) {
    const err = new Error('Evento não encontrado.');
    (err as any).statusCode = 404;
    throw err;
  }
  const ev = inMemoryEvents[idx];
  if (!canManageEvento(user, ev)) {
    const err = new Error('Você só pode editar eventos criados ou co-organizados por você.');
    (err as any).statusCode = 403;
    throw err;
  }

  const prevStatus = ev.status;
  const prevCoIds = parseCoOrganizerIds(ev.co_organizadores_ids, ev.id_organizador);

  if (updates.titulo !== undefined) ev.titulo = updates.titulo.trim();
  if (updates.descricao !== undefined) ev.descricao = updates.descricao.trim();
  if (updates.local !== undefined) ev.local = updates.local.trim();
  if (updates.data_inicio !== undefined && updates.data_inicio.trim()) {
    ev.data_inicio = updates.data_inicio.trim();
    inMemoryActivities
      .filter((a) => a.id_evento === eventoId)
      .forEach((a) => {
        a.data_hora_inicio = ev.data_inicio;
      });
  }
  if (updates.data_fim !== undefined && updates.data_fim.trim()) {
    ev.data_fim = updates.data_fim.trim();
    inMemoryActivities
      .filter((a) => a.id_evento === eventoId)
      .forEach((a) => {
        a.data_hora_fim = ev.data_fim;
      });
  }
  if (updates.fim_inscricoes !== undefined && updates.fim_inscricoes.trim()) {
    ev.fim_inscricoes = updates.fim_inscricoes.trim();
  }
  if (updates.data_formatada !== undefined) ev.data_formatada = updates.data_formatada.trim();
  if (updates.horario_formatado !== undefined) ev.horario_formatado = updates.horario_formatado.trim();
  if (updates.status !== undefined) {
    ev.status = updates.status;
    if (updates.status !== prevStatus) {
      if (updates.status === 'ENCERRADO' || updates.status === 'CANCELADO') {
        ev.status_alterado_em = new Date().toISOString();
      } else {
        ev.status_alterado_em = null;
      }
    } else if (
      (updates.status === 'ENCERRADO' || updates.status === 'CANCELADO') &&
      !ev.status_alterado_em
    ) {
      ev.status_alterado_em = new Date().toISOString();
    }
  }
  if (updates.co_organizadores_ids !== undefined) {
    ev.co_organizadores_ids = parseCoOrganizerIds(updates.co_organizadores_ids, ev.id_organizador);
  }
  if (typeof updates.emite_certificado === 'boolean') {
    ev.emite_certificado = updates.emite_certificado;
  }
  if (
    updates.percentual_minimo_presenca !== undefined &&
    Number.isFinite(Number(updates.percentual_minimo_presenca))
  ) {
    ev.percentual_minimo_presenca = Math.max(
      0,
      Math.min(100, Math.round(Number(updates.percentual_minimo_presenca)))
    );
  }
  if (normalizedCategory) ev.categoria = normalizedCategory;
  if (normalizedEventType) ev.tipo_evento = normalizedEventType;
  if (normalizedHours) ev.carga_horaria = normalizedHours;
  if (normalizedVagas) {
    ev.limite_vagas = normalizedVagas;
    inMemoryActivities
      .filter((a) => a.id_evento === eventoId)
      .forEach((a) => {
        a.limite_vagas = normalizedVagas;
      });
  }
  if (sanitizedBanner !== undefined) ev.banner_url = sanitizedBanner;

  let scheduleChanged = false;
  if (Array.isArray(updates.subatividades)) {
    const cleanSubs = updates.subatividades
      .map((s) => ({
        id_atividade: s.id_atividade ? Number(s.id_atividade) : undefined,
        titulo: String(s?.titulo || '').trim(),
        dia: String(s?.dia || '').trim() || ev.data_formatada,
        horario: String(s?.horario || '').trim() || ev.horario_formatado,
        conta_percentual: s?.conta_percentual !== false,
      }))
      .filter((s) => s.titulo.length >= 2);

    if (cleanSubs.length > 0) {
      scheduleChanged = true;
      const keptIds: number[] = [];
      let nextActId =
        inMemoryActivities.length > 0
          ? Math.max(...inMemoryActivities.map((a) => a.id_atividade)) + 1
          : 1;

      for (const sub of cleanSubs) {
        const existingAct = sub.id_atividade
          ? inMemoryActivities.find(
              (a) => a.id_atividade === sub.id_atividade && a.id_evento === eventoId
            )
          : undefined;
        if (existingAct) {
          existingAct.titulo = sub.titulo;
          existingAct.dia = sub.dia;
          existingAct.horario = sub.horario;
          existingAct.conta_percentual = sub.conta_percentual;
          keptIds.push(existingAct.id_atividade);
        } else {
          const newAct = {
            id_atividade: nextActId++,
            id_evento: eventoId,
            titulo: sub.titulo,
            descricao: ev.descricao,
            tipo: ev.tipo_evento || 'Palestra',
            dia: sub.dia,
            horario: sub.horario,
            conta_percentual: sub.conta_percentual,
            data_hora_inicio: ev.data_inicio,
            data_hora_fim: ev.data_fim,
            local: ev.local,
            limite_vagas: ev.limite_vagas || 100,
            carga_horaria: Math.max(1, Math.round((ev.carga_horaria || 20) / cleanSubs.length)),
            created_at: new Date().toISOString(),
          };
          inMemoryActivities.push(newAct);
          keptIds.push(newAct.id_atividade);
        }
      }

      const primaryId = keptIds[0];
      for (let i = inMemoryActivities.length - 1; i >= 0; i--) {
        const act = inMemoryActivities[i];
        if (act.id_evento === eventoId && !keptIds.includes(act.id_atividade)) {
          inMemoryInscriptions.forEach((ins) => {
            if (ins.id_atividade === act.id_atividade) ins.id_atividade = primaryId;
          });
          inMemoryActivities.splice(i, 1);
        }
      }
    }
  }

  const nextCoIds = parseCoOrganizerIds(ev.co_organizadores_ids, ev.id_organizador);
  const coChanged =
    JSON.stringify([...prevCoIds].sort()) !== JSON.stringify([...nextCoIds].sort());

  if (ev.status !== prevStatus) {
    await appendEventLog({
      id_evento: eventoId,
      autor_id: user.id_usuario,
      autor_nome: user.nome,
      acao: 'Status Alterado',
      detalhes: `Status alterado de ${prevStatus} para ${ev.status}.`,
    });
  }
  if (coChanged) {
    await appendEventLog({
      id_evento: eventoId,
      autor_id: user.id_usuario,
      autor_nome: user.nome,
      acao: 'Co-organizadores Atualizados',
      detalhes: `Lista de co-organizadores definida com ${nextCoIds.length} docente(s).`,
    });
  }
  if (scheduleChanged) {
    await appendEventLog({
      id_evento: eventoId,
      autor_id: user.id_usuario,
      autor_nome: user.nome,
      acao: 'Cronograma Atualizado',
      detalhes: `Cronograma oficial atualizado.`,
    });
  }
  if (ev.status === prevStatus && !coChanged && !scheduleChanged) {
    await appendEventLog({
      id_evento: eventoId,
      autor_id: user.id_usuario,
      autor_nome: user.nome,
      acao: 'Dados Atualizados',
      detalhes: `Informações gerais de "${ev.titulo}" editadas.`,
    });
  }

  const nameMap = new Map(inMemoryUsers.map((u) => [u.id_usuario, u.nome]));
  const updatedActivities = inMemoryActivities
    .filter((a) => a.id_evento === eventoId)
    .map((a) => ({
      ...a,
      conta_percentual: a.conta_percentual !== false,
      vagas_ocupadas: inMemoryInscriptions.filter(
        (i) => i.id_atividade === a.id_atividade && i.status === 'CONFIRMADA'
      ).length,
    }));

  const logs = await getEventLogs(user, eventoId);

  return {
    evento: {
      ...ev,
      co_organizadores_ids: nextCoIds,
      co_organizadores_nomes: hydrateCoOrganizerNames(nextCoIds, nameMap),
      tipo_evento: inferEventType(ev),
    },
    atividades: updatedActivities,
    logs,
  };
}

export async function deleteEvent(
  user: Omit<Usuario, 'senha_hash'>,
  eventoId: number
): Promise<{ success: boolean; deletedEventId: number; message: string }> {
  await ensurePostgresSchema();
  await purgeExpiredClosedEvents();

  if (isConfiguredWithRealDatabase) {
    const existingRes = await query(
      'SELECT id_evento, id_organizador, co_organizadores_ids, titulo FROM evento WHERE id_evento = $1 LIMIT 1',
      [eventoId]
    );
    if (existingRes.rows.length === 0) {
      const err = new Error('Evento não encontrado.');
      (err as any).statusCode = 404;
      throw err;
    }
    const existing = existingRes.rows[0];
    if (user.perfil !== 'ADMINISTRADOR' && Number(existing.id_organizador) !== user.id_usuario) {
      const err = new Error('Apenas o organizador criador ou um administrador pode excluir este evento.');
      (err as any).statusCode = 403;
      throw err;
    }

    await query('DELETE FROM evento WHERE id_evento = $1', [eventoId]);
    return {
      success: true,
      deletedEventId: eventoId,
      message: `Evento "${existing.titulo}" excluído permanentemente.`,
    };
  }

  const idx = inMemoryEvents.findIndex((e) => e.id_evento === eventoId);
  if (idx === -1) {
    const err = new Error('Evento não encontrado.');
    (err as any).statusCode = 404;
    throw err;
  }

  const ev = inMemoryEvents[idx];
  if (user.perfil !== 'ADMINISTRADOR' && ev.id_organizador !== user.id_usuario) {
    const err = new Error('Apenas o organizador criador ou um administrador pode excluir este evento.');
    (err as any).statusCode = 403;
    throw err;
  }

  removeInMemoryEventCascade(eventoId);

  return {
    success: true,
    deletedEventId: eventoId,
    message: `Evento "${ev.titulo}" excluído permanentemente.`,
  };
}

export async function inscribeInEvent(
  user: Omit<Usuario, 'senha_hash'>,
  eventoId: number
): Promise<{ inscricao: Inscricao; message: string }> {
  await ensurePostgresSchema();
  await purgeExpiredClosedEvents();

  if (isConfiguredWithRealDatabase) {
    const evRes = await query('SELECT * FROM evento WHERE id_evento = $1', [eventoId]);
    if (evRes.rows.length === 0) {
      const err = new Error('Evento não encontrado.');
      (err as any).statusCode = 404;
      throw err;
    }
    const ev = evRes.rows[0];
    if (ev.status !== 'PUBLICADO') {
      const err = new Error('Este evento não está aberto para novas inscrições.');
      (err as any).statusCode = 400;
      throw err;
    }

    let actRes = await query('SELECT * FROM atividade WHERE id_evento = $1 ORDER BY id_atividade ASC LIMIT 1', [
      eventoId,
    ]);
    if (actRes.rows.length === 0) {
      actRes = await query(
        `INSERT INTO atividade (id_evento, titulo, tipo, dia, horario, conta_percentual, data_hora_inicio, data_hora_fim, local, limite_vagas, carga_horaria)
         VALUES ($1, $2, 'Geral', $3, $4, TRUE, $5, $6, $7, 100, 20) RETURNING *`,
        [eventoId, ev.titulo, ev.data_formatada || 'A definir', ev.horario_formatado || '08:00h - 18:00h', ev.data_inicio, ev.data_fim, ev.local]
      );
    }
    const act = actRes.rows[0];

    const existingInsc = await query(
      `SELECT id_inscricao, status
       FROM inscricao i
       JOIN atividade a ON a.id_atividade = i.id_atividade
       WHERE i.id_usuario = $1 AND a.id_evento = $2
       LIMIT 1`,
      [user.id_usuario, eventoId]
    );

    if (existingInsc.rows.length > 0 && existingInsc.rows[0].status === 'CONFIRMADA') {
      const err = new Error('Você já possui inscrição confirmada para este evento.');
      (err as any).statusCode = 409;
      throw err;
    }

    let inscRow: any;
    if (existingInsc.rows.length > 0) {
      const reactivated = await query(
        `UPDATE inscricao SET status = 'CONFIRMADA', data_inscricao = CURRENT_TIMESTAMP
         WHERE id_inscricao = $1 RETURNING *`,
        [existingInsc.rows[0].id_inscricao]
      );
      inscRow = reactivated.rows[0];
    } else {
      const inserted = await query(
        `INSERT INTO inscricao (id_usuario, id_atividade, status)
         VALUES ($1, $2, 'CONFIRMADA') RETURNING *`,
        [user.id_usuario, act.id_atividade]
      );
      inscRow = inserted.rows[0];
    }

    return {
      message: 'Inscrição confirmada e salva com sucesso no IFCE Iventus!',
      inscricao: {
        id_inscricao: Number(inscRow.id_inscricao),
        id_usuario: Number(inscRow.id_usuario),
        id_atividade: Number(inscRow.id_atividade),
        data_inscricao: inscRow.data_inscricao,
        status: 'CONFIRMADA',
        usuario_nome: user.nome,
        usuario_matricula: user.matricula || undefined,
        evento_titulo: ev.titulo,
        evento_id: Number(ev.id_evento),
        evento_local: ev.local,
        evento_modalidade: ev.modalidade,
        evento_data: ev.data_formatada || ev.data_inicio,
      },
    };
  }

  const evento = inMemoryEvents.find((e) => e.id_evento === eventoId);
  if (!evento) {
    const err = new Error('Evento não encontrado.');
    (err as any).statusCode = 404;
    throw err;
  }

  let atividade = inMemoryActivities.find((a) => a.id_evento === eventoId);
  if (!atividade) {
    atividade = {
      id_atividade: inMemoryActivities.length + 10,
      id_evento: eventoId,
      titulo: evento.titulo,
      tipo: 'Geral',
      dia: evento.data_formatada,
      horario: evento.horario_formatado,
      conta_percentual: true,
      data_hora_inicio: evento.data_inicio,
      data_hora_fim: evento.data_fim,
      local: evento.local,
      limite_vagas: 100,
      carga_horaria: 20,
      created_at: new Date().toISOString(),
    };
    inMemoryActivities.push(atividade);
  }

  const already = inMemoryInscriptions.find(
    (i) => i.id_usuario === user.id_usuario && i.id_evento === eventoId && i.status === 'CONFIRMADA'
  );
  if (already) {
    const err = new Error('Você já possui inscrição confirmada para este evento.');
    (err as any).statusCode = 409;
    throw err;
  }

  const nextId =
    inMemoryInscriptions.length > 0
      ? Math.max(...inMemoryInscriptions.map((i) => i.id_inscricao)) + 1
      : 1;
  const created = {
    id_inscricao: nextId,
    id_usuario: user.id_usuario,
    id_atividade: atividade.id_atividade,
    id_evento: eventoId,
    status: 'CONFIRMADA' as const,
    data_inscricao: new Date().toISOString(),
  };
  inMemoryInscriptions.push(created);

  return {
    message: 'Inscrição confirmada com sucesso no IFCE Iventus!',
    inscricao: {
      ...created,
      usuario_nome: user.nome,
      usuario_matricula: user.matricula || undefined,
      evento_titulo: evento.titulo,
      evento_id: evento.id_evento,
      evento_local: evento.local,
      evento_modalidade: evento.modalidade,
      evento_data: evento.data_formatada || evento.data_inicio,
    },
  };
}

export async function cancelEventInscription(
  user: Omit<Usuario, 'senha_hash'>,
  inscricaoId: number
): Promise<{ success: boolean }> {
  await ensurePostgresSchema();

  if (isConfiguredWithRealDatabase) {
    const res = await query('SELECT * FROM inscricao WHERE id_inscricao = $1', [inscricaoId]);
    if (res.rows.length === 0) {
      const err = new Error('Inscrição não encontrada.');
      (err as any).statusCode = 404;
      throw err;
    }
    const row = res.rows[0];
    if (user.perfil !== 'ADMINISTRADOR' && Number(row.id_usuario) !== user.id_usuario) {
      const err = new Error('Você não tem permissão para cancelar esta inscrição.');
      (err as any).statusCode = 403;
      throw err;
    }
    await query(`UPDATE inscricao SET status = 'CANCELADA' WHERE id_inscricao = $1`, [inscricaoId]);
    return { success: true };
  }

  const insc = inMemoryInscriptions.find((i) => i.id_inscricao === inscricaoId);
  if (!insc) {
    const err = new Error('Inscrição não encontrada.');
    (err as any).statusCode = 404;
    throw err;
  }
  if (user.perfil !== 'ADMINISTRADOR' && insc.id_usuario !== user.id_usuario) {
    const err = new Error('Sem permissão para cancelar esta inscrição.');
    (err as any).statusCode = 403;
    throw err;
  }
  insc.status = 'CANCELADA';
  return { success: true };
}

export async function toggleUserFavorite(
  userId: number,
  eventoId: number
): Promise<{ favoritos: number[] }> {
  await ensurePostgresSchema();

  if (isConfiguredWithRealDatabase) {
    const existing = await query(
      `SELECT 1 FROM favorito WHERE id_usuario = $1 AND id_evento = $2`,
      [userId, eventoId]
    );
    if (existing.rows.length > 0) {
      await query(`DELETE FROM favorito WHERE id_usuario = $1 AND id_evento = $2`, [userId, eventoId]);
    } else {
      await query(
        `INSERT INTO favorito (id_usuario, id_evento) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [userId, eventoId]
      );
    }
    const all = await query<{ id_evento: number }>(
      `SELECT id_evento FROM favorito WHERE id_usuario = $1`,
      [userId]
    );
    return { favoritos: all.rows.map((r) => Number(r.id_evento)) };
  }

  const current = inMemoryFavorites.get(userId) || [];
  const next = current.includes(eventoId)
    ? current.filter((id) => id !== eventoId)
    : [...current, eventoId];
  inMemoryFavorites.set(userId, next);
  return { favoritos: next };
}

export async function getEventInscriptionsForAttendance(
  staffUser: Omit<Usuario, 'senha_hash'>,
  eventoId: number
): Promise<{
  evento: Evento;
  inscriptions: Inscricao[];
  frequencias: Frequencia[];
  canManageAttendance: boolean;
}> {
  await ensurePostgresSchema();
  await purgeExpiredClosedEvents();

  if (isConfiguredWithRealDatabase) {
    const evRes = await query(
      `SELECT
         e.id_evento,
         e.id_organizador,
         COALESCE(u.nome, 'Coordenação IFCE') AS organizador_nome,
         e.co_organizadores_ids,
         e.titulo,
         COALESCE(e.descricao, '') AS descricao,
         e.banner_url,
         e.data_inicio::text AS data_inicio,
         e.data_fim::text AS data_fim,
         e.inicio_inscricoes::text AS inicio_inscricoes,
         e.fim_inscricoes::text AS fim_inscricoes,
         e.status,
         e.status_alterado_em::text AS status_alterado_em,
         COALESCE(e.emite_certificado, TRUE) AS emite_certificado,
         COALESCE(e.percentual_minimo_presenca, 75) AS percentual_minimo_presenca,
         e.local,
         e.modalidade,
         e.categoria,
         e.horario_formatado,
         e.data_formatada,
         e.created_at::text AS created_at
       FROM evento e
       LEFT JOIN usuario u ON u.id_usuario = e.id_organizador
       WHERE e.id_evento = $1
       LIMIT 1`,
      [eventoId]
    );

    if (evRes.rows.length === 0) {
      const err = new Error('Evento não encontrado.');
      (err as any).statusCode = 404;
      throw err;
    }

    const evRow = evRes.rows[0];
    const canManageAttendance = canManageEvento(staffUser, evRow);

    const inscRes = await query(
      `SELECT
         i.id_inscricao,
         i.id_usuario,
         i.id_atividade,
         i.data_inscricao::text AS data_inscricao,
         i.status,
         u.nome AS usuario_nome,
         u.email AS usuario_email,
         u.matricula AS usuario_matricula,
         u.perfil AS usuario_perfil,
         a.titulo AS atividade_titulo,
         e.titulo AS evento_titulo,
         e.id_evento AS evento_id,
         e.local AS evento_local,
         e.modalidade AS evento_modalidade,
         COALESCE(e.data_formatada, e.data_inicio::text) AS evento_data
       FROM inscricao i
       JOIN usuario u ON u.id_usuario = i.id_usuario
       JOIN atividade a ON a.id_atividade = i.id_atividade
       JOIN evento e ON e.id_evento = a.id_evento
       WHERE e.id_evento = $1 AND i.status = 'CONFIRMADA'
       ORDER BY u.nome ASC, i.data_inscricao ASC`,
      [eventoId]
    );

    const freqRes = await query(
      `SELECT f.id_frequencia, f.id_inscricao, COALESCE(f.id_atividade, i.id_atividade) AS id_atividade,
              f.presente, COALESCE(f.status_presenca, CASE WHEN f.presente THEN 'P' ELSE 'F' END) AS status_presenca,
              f.data_registro::text AS data_registro
       FROM frequencia f
       JOIN inscricao i ON i.id_inscricao = f.id_inscricao
       JOIN atividade a ON a.id_atividade = i.id_atividade
       WHERE a.id_evento = $1`,
      [eventoId]
    );

    const frequencias: Frequencia[] = freqRes.rows.map((r) => ({
      id_frequencia: Number(r.id_frequencia),
      id_inscricao: Number(r.id_inscricao),
      id_atividade: r.id_atividade ? Number(r.id_atividade) : undefined,
      presente: Boolean(r.presente),
      status_presenca: normalizeStatusPresenca(r.status_presenca, r.presente),
      data_registro: r.data_registro || new Date().toISOString(),
    }));

    const inscriptions: Inscricao[] = inscRes.rows.map((r) => {
      const fList = frequencias.filter((f) => f.id_inscricao === Number(r.id_inscricao));
      const pFreq = fList.find((f) => f.status_presenca === 'P' || f.presente) || fList[0];
      return {
        id_inscricao: Number(r.id_inscricao),
        id_usuario: Number(r.id_usuario),
        id_atividade: Number(r.id_atividade),
        data_inscricao: r.data_inscricao,
        status: r.status,
        usuario_nome: r.usuario_nome,
        usuario_email: r.usuario_email,
        usuario_matricula: r.usuario_matricula || undefined,
        usuario_perfil: r.usuario_perfil,
        atividade_titulo: r.atividade_titulo,
        evento_titulo: r.evento_titulo,
        evento_id: Number(r.evento_id),
        evento_local: r.evento_local,
        evento_modalidade: r.evento_modalidade,
        evento_data: r.evento_data,
        presente: pFreq ? Boolean(pFreq.presente) : null,
        status_presenca: pFreq ? pFreq.status_presenca : null,
        frequencia_registrada_em: pFreq ? pFreq.data_registro : null,
      };
    });

    const ownerId = Number(evRow.id_organizador);
    return {
      evento: {
        ...evRow,
        id_evento: Number(evRow.id_evento),
        id_organizador: ownerId,
        co_organizadores_ids: parseCoOrganizerIds(evRow.co_organizadores_ids, ownerId),
        emite_certificado: evRow.emite_certificado !== false,
        percentual_minimo_presenca: Number(evRow.percentual_minimo_presenca ?? 75),
        inscritos_count: inscriptions.length,
      },
      inscriptions,
      frequencias,
      canManageAttendance,
    };
  }

  const ev = inMemoryEvents.find((e) => e.id_evento === eventoId);
  if (!ev) {
    const err = new Error('Evento não encontrado.');
    (err as any).statusCode = 404;
    throw err;
  }

  const canManageAttendance = canManageEvento(staffUser, ev);

  const evInsc = inMemoryInscriptions.filter(
    (i) => i.id_evento === eventoId && i.status === 'CONFIRMADA'
  );

  const inscriptions: Inscricao[] = evInsc
    .map((i) => {
      const u = inMemoryUsers.find((usr) => usr.id_usuario === i.id_usuario);
      const act = inMemoryActivities.find((a) => a.id_atividade === i.id_atividade);
      const freqs = inMemoryAttendances.filter((f) => f.id_inscricao === i.id_inscricao);
      const freq = freqs.find((f) => f.status_presenca === 'P' || f.presente) || freqs[0];
      return {
        id_inscricao: i.id_inscricao,
        id_usuario: i.id_usuario,
        id_atividade: i.id_atividade,
        data_inscricao: i.data_inscricao,
        status: i.status,
        usuario_nome: u?.nome || 'Participante',
        usuario_email: u?.email || undefined,
        usuario_matricula: u?.matricula || undefined,
        usuario_perfil: u?.perfil,
        atividade_titulo: act?.titulo,
        evento_titulo: ev.titulo,
        evento_id: ev.id_evento,
        evento_local: ev.local,
        evento_modalidade: ev.modalidade,
        evento_data: ev.data_formatada || ev.data_inicio,
        presente: freq ? freq.presente : null,
        status_presenca: freq ? normalizeStatusPresenca(freq.status_presenca, freq.presente) : null,
        frequencia_registrada_em: freq ? freq.data_registro : null,
      };
    })
    .sort((a, b) => (a.usuario_nome || '').localeCompare(b.usuario_nome || '', 'pt-BR'));

  const inscIds = new Set(inscriptions.map((i) => i.id_inscricao));
  const frequencias: Frequencia[] = inMemoryAttendances
    .filter((f) => inscIds.has(f.id_inscricao))
    .map((f) => ({
      id_frequencia: f.id_frequencia,
      id_inscricao: f.id_inscricao,
      id_atividade: f.id_atividade,
      presente: f.presente,
      status_presenca: normalizeStatusPresenca(f.status_presenca, f.presente),
      data_registro: f.data_registro,
    }));

  return {
    evento: {
      ...ev,
      co_organizadores_ids: parseCoOrganizerIds(ev.co_organizadores_ids, ev.id_organizador),
      emite_certificado: ev.emite_certificado !== false,
      percentual_minimo_presenca: ev.percentual_minimo_presenca ?? 75,
      inscritos_count: inscriptions.length,
    },
    inscriptions,
    frequencias,
    canManageAttendance,
  };
}

export async function setOrToggleAttendance(
  staffUser: Omit<Usuario, 'senha_hash'>,
  inscricaoId: number,
  explicitOrOptions?:
    | boolean
    | {
        explicitPresente?: boolean;
        statusPresenca?: StatusPresenca;
        atividadeId?: number;
      }
): Promise<{ frequencia: Frequencia; eventoId: number; log: EventoAuditLog }> {
  await ensurePostgresSchema();

  const opts =
    typeof explicitOrOptions === 'boolean'
      ? { explicitPresente: explicitOrOptions }
      : explicitOrOptions || {};

  if (isConfiguredWithRealDatabase) {
    const inscLookup = await query(
      `SELECT
         i.id_inscricao,
         i.id_atividade AS default_atividade_id,
         i.status,
         u.nome AS participante_nome,
         e.id_evento,
         e.id_organizador,
         e.co_organizadores_ids,
         e.data_inicio,
         e.data_formatada,
         e.horario_formatado
       FROM inscricao i
       JOIN usuario u ON u.id_usuario = i.id_usuario
       JOIN atividade a ON a.id_atividade = i.id_atividade
       JOIN evento e ON e.id_evento = a.id_evento
       WHERE i.id_inscricao = $1
       LIMIT 1`,
      [inscricaoId]
    );

    if (inscLookup.rows.length === 0) {
      const err = new Error('Inscrição não encontrada para registro de frequência.');
      (err as any).statusCode = 404;
      throw err;
    }

    const row = inscLookup.rows[0];
    if (row.status !== 'CONFIRMADA') {
      const err = new Error('Não é possível registrar frequência para uma inscrição cancelada.');
      (err as any).statusCode = 400;
      throw err;
    }

    if (!canManageEvento(staffUser, row)) {
      const err = new Error(
        'Apenas o organizador, co-organizador ou administrador pode registrar frequências neste evento.'
      );
      (err as any).statusCode = 403;
      throw err;
    }

    const startLock = getEventStartLockInfo({
      data_inicio: row.data_inicio,
      data_formatada: row.data_formatada,
      horario_formatado: row.horario_formatado,
    });
    if (startLock.isLocked) {
      const err = new Error(
        `Ainda não é possível registrar frequência: o evento inicia apenas em ${startLock.formattedStart} (Horário de Brasília/Fortaleza).`
      );
      (err as any).statusCode = 400;
      (err as any).errorCode = 'ATTENDANCE_BEFORE_EVENT_START';
      throw err;
    }

    let targetAtividadeId = Number(opts.atividadeId || row.default_atividade_id);
    const actCheck = await query<{ id_atividade: number; titulo: string }>(
      `SELECT id_atividade, titulo FROM atividade WHERE id_atividade = $1 AND id_evento = $2 LIMIT 1`,
      [targetAtividadeId, row.id_evento]
    );
    if (actCheck.rows.length === 0) {
      const err = new Error('Subatividade informada não pertence a este evento.');
      (err as any).statusCode = 400;
      throw err;
    }
    const sessaoTitulo = actCheck.rows[0].titulo;

    const currentFreqRes = await query(
      `SELECT id_frequencia, presente, status_presenca
       FROM frequencia
       WHERE id_inscricao = $1 AND COALESCE(id_atividade, 0) = $2
       LIMIT 1`,
      [inscricaoId, targetAtividadeId]
    );

    let nextStatus: StatusPresenca;
    if (opts.statusPresenca && ['P', 'F', 'J'].includes(opts.statusPresenca)) {
      nextStatus = opts.statusPresenca;
    } else if (typeof opts.explicitPresente === 'boolean') {
      nextStatus = opts.explicitPresente ? 'P' : 'F';
    } else {
      const curr = currentFreqRes.rows[0];
      const wasP = curr ? curr.status_presenca === 'P' || Boolean(curr.presente) : false;
      nextStatus = wasP ? 'F' : 'P';
    }
    const nextPresente = nextStatus === 'P';

    let saved: any;
    const upd = await query(
      `UPDATE frequencia
       SET presente = $1, status_presenca = $2, data_registro = CURRENT_TIMESTAMP
       WHERE id_inscricao = $3 AND COALESCE(id_atividade, 0) = $4
       RETURNING id_frequencia, id_inscricao, id_atividade, presente, status_presenca, data_registro::text AS data_registro`,
      [nextPresente, nextStatus, inscricaoId, targetAtividadeId]
    );

    if (upd.rows.length > 0) {
      saved = upd.rows[0];
    } else {
      const ins = await query(
        `INSERT INTO frequencia (id_inscricao, id_atividade, presente, status_presenca, data_registro)
         VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
         RETURNING id_frequencia, id_inscricao, id_atividade, presente, status_presenca, data_registro::text AS data_registro`,
        [inscricaoId, targetAtividadeId, nextPresente, nextStatus]
      );
      saved = ins.rows[0];
    }

    const label = nextStatus === 'P' ? 'Presente' : nextStatus === 'J' ? 'Justificada' : 'Falta';
    const log = await appendEventLog({
      id_evento: Number(row.id_evento),
      autor_id: staffUser.id_usuario,
      autor_nome: staffUser.nome,
      acao: 'Frequência Registrada',
      detalhes: `${row.participante_nome}: ${label} (${nextStatus}) na sessão "${sessaoTitulo}".`,
    });

    return {
      frequencia: {
        id_frequencia: Number(saved.id_frequencia),
        id_inscricao: Number(saved.id_inscricao),
        id_atividade: Number(saved.id_atividade || targetAtividadeId),
        presente: Boolean(saved.presente),
        status_presenca: normalizeStatusPresenca(saved.status_presenca, saved.presente),
        data_registro: saved.data_registro,
      },
      eventoId: Number(row.id_evento),
      log,
    };
  }

  const insc = inMemoryInscriptions.find((i) => i.id_inscricao === inscricaoId);
  if (!insc) {
    const err = new Error('Inscrição não encontrada para registro de frequência.');
    (err as any).statusCode = 404;
    throw err;
  }
  if (insc.status !== 'CONFIRMADA') {
    const err = new Error('Não é possível registrar frequência para uma inscrição cancelada.');
    (err as any).statusCode = 400;
    throw err;
  }

  const ev = inMemoryEvents.find((e) => e.id_evento === insc.id_evento);
  if (!ev) {
    const err = new Error('Evento associado à inscrição não encontrado.');
    (err as any).statusCode = 404;
    throw err;
  }

  if (!canManageEvento(staffUser, ev)) {
    const err = new Error(
      'Apenas o organizador, co-organizador ou administrador pode registrar frequências neste evento.'
    );
    (err as any).statusCode = 403;
    throw err;
  }

  const startLock = getEventStartLockInfo(ev);
  if (startLock.isLocked) {
    const err = new Error(
      `Ainda não é possível registrar frequência: o evento inicia apenas em ${startLock.formattedStart} (Horário de Brasília/Fortaleza).`
    );
    (err as any).statusCode = 400;
    (err as any).errorCode = 'ATTENDANCE_BEFORE_EVENT_START';
    throw err;
  }

  const targetAtividadeId = Number(opts.atividadeId || insc.id_atividade);
  const actObj = inMemoryActivities.find(
    (a) => a.id_atividade === targetAtividadeId && a.id_evento === ev.id_evento
  );
  if (!actObj) {
    const err = new Error('Subatividade informada não pertence a este evento.');
    (err as any).statusCode = 400;
    throw err;
  }

  const freq = inMemoryAttendances.find(
    (f) => f.id_inscricao === inscricaoId && (f.id_atividade ?? insc.id_atividade) === targetAtividadeId
  );

  let nextStatus: StatusPresenca;
  if (opts.statusPresenca && ['P', 'F', 'J'].includes(opts.statusPresenca)) {
    nextStatus = opts.statusPresenca;
  } else if (typeof opts.explicitPresente === 'boolean') {
    nextStatus = opts.explicitPresente ? 'P' : 'F';
  } else {
    const wasP = freq ? freq.status_presenca === 'P' || freq.presente : false;
    nextStatus = wasP ? 'F' : 'P';
  }
  const nextPresente = nextStatus === 'P';

  let resultFreq: Frequencia;
  if (freq) {
    freq.id_atividade = targetAtividadeId;
    freq.presente = nextPresente;
    freq.status_presenca = nextStatus;
    freq.data_registro = new Date().toISOString();
    resultFreq = {
      id_frequencia: freq.id_frequencia,
      id_inscricao: freq.id_inscricao,
      id_atividade: targetAtividadeId,
      presente: nextPresente,
      status_presenca: nextStatus,
      data_registro: freq.data_registro,
    };
  } else {
    const nextFreqId =
      inMemoryAttendances.length > 0
        ? Math.max(...inMemoryAttendances.map((f) => f.id_frequencia)) + 1
        : 1;
    const created = {
      id_frequencia: nextFreqId,
      id_inscricao: inscricaoId,
      id_atividade: targetAtividadeId,
      presente: nextPresente,
      status_presenca: nextStatus,
      data_registro: new Date().toISOString(),
    };
    inMemoryAttendances.push(created);
    resultFreq = created;
  }

  const participant = inMemoryUsers.find((u) => u.id_usuario === insc.id_usuario);
  const label = nextStatus === 'P' ? 'Presente' : nextStatus === 'J' ? 'Justificada' : 'Falta';
  const log = await appendEventLog({
    id_evento: ev.id_evento,
    autor_id: staffUser.id_usuario,
    autor_nome: staffUser.nome,
    acao: 'Frequência Registrada',
    detalhes: `${participant?.nome || 'Participante'}: ${label} (${nextStatus}) na sessão "${actObj.titulo}".`,
  });

  return { frequencia: resultFreq, eventoId: ev.id_evento, log };
}

export async function issueCertificate(
  staffUser: Omit<Usuario, 'senha_hash'>,
  input: {
    participante_nome: string;
    participante_matricula?: string | null;
    evento_titulo: string;
    carga_horaria?: number;
    id_inscricao?: number;
  }
): Promise<{ certificado: Certificado; log?: EventoAuditLog }> {
  await ensurePostgresSchema();
  await purgeExpiredClosedEvents();

  const nome = input.participante_nome?.trim();
  const eventoTitulo = input.evento_titulo?.trim();
  if (!nome || !eventoTitulo) {
    const err = new Error('Dados insuficientes para emissão de certificado.');
    (err as any).statusCode = 400;
    throw err;
  }

  let cargaHoraria = Number(input.carga_horaria || 20);
  const matricula = input.participante_matricula?.trim() || null;

  if (isConfiguredWithRealDatabase) {
    let idFrequencia: number | null = null;
    let idUsuario: number | null = null;
    let idEvento: number | null = null;
    let dataEventoFormatada = new Date().toLocaleDateString('pt-BR');
    let organizadorNome = staffUser.nome || 'Coordenação Geral IFCE';
    let atividadeTitulo = 'Participação Geral e Aproveitamento nas Atividades Acadêmicas';

    if (input.id_inscricao) {
      const fRes = await query(
        `SELECT i.id_inscricao, i.id_usuario, i.id_atividade,
                e.id_evento, e.id_organizador, e.co_organizadores_ids,
                COALESCE(e.emite_certificado, TRUE) AS emite_certificado,
                COALESCE(e.percentual_minimo_presenca, 75) AS percentual_minimo_presenca,
                e.titulo, e.data_inicio, e.data_formatada, e.horario_formatado,
                a.titulo AS atividade_titulo, e.carga_horaria,
                COALESCE(org.nome, 'Coordenação Geral IFCE') AS organizador_nome
         FROM inscricao i
         JOIN atividade a ON a.id_atividade = i.id_atividade
         JOIN evento e ON e.id_evento = a.id_evento
         LEFT JOIN usuario org ON org.id_usuario = e.id_organizador
         WHERE i.id_inscricao = $1 LIMIT 1`,
        [input.id_inscricao]
      );
      if (fRes.rows.length === 0) {
        const err = new Error('Inscrição informada para emissão não encontrada.');
        (err as any).statusCode = 404;
        throw err;
      }
      const row = fRes.rows[0];
      if (!canManageEvento(staffUser, row)) {
        const err = new Error('Você só pode emitir certificados para eventos sob sua coordenação.');
        (err as any).statusCode = 403;
        throw err;
      }

      if (row.emite_certificado === false) {
        const err = new Error('Este evento está configurado para não emitir certificados.');
        (err as any).statusCode = 400;
        throw err;
      }

      const startLock = getEventStartLockInfo({
        data_inicio: row.data_inicio,
        data_formatada: row.data_formatada,
        horario_formatado: row.horario_formatado,
      });
      if (startLock.isLocked) {
        const err = new Error(
          `A emissão de certificados só é permitida a partir do início do evento em ${startLock.formattedStart} (Horário de Brasília/Fortaleza).`
        );
        (err as any).statusCode = 400;
        (err as any).errorCode = 'CERTIFICATE_BEFORE_EVENT_START';
        throw err;
      }

      // Compute accumulated attendance across countable sessions
      const countableActsRes = await query<{ id_atividade: number }>(
        `SELECT id_atividade FROM atividade WHERE id_evento = $1 AND COALESCE(conta_percentual, TRUE) = TRUE`,
        [row.id_evento]
      );
      const countableIds = countableActsRes.rows.map((r) => Number(r.id_atividade));
      const freqRowsRes = await query<{
        id_frequencia: number;
        id_atividade: number | null;
        presente: boolean;
        status_presenca: string | null;
      }>(
        `SELECT id_frequencia, id_atividade, presente, status_presenca
         FROM frequencia WHERE id_inscricao = $1`,
        [input.id_inscricao]
      );

      const minPercent = Number(row.percentual_minimo_presenca ?? 75);
      const totalCountable = Math.max(1, countableIds.length);
      let presentSessions = 0;

      if (countableIds.length <= 1) {
        const hasP = freqRowsRes.rows.some(
          (f) => f.status_presenca === 'P' || Boolean(f.presente)
        );
        if (hasP) presentSessions = 1;
      } else {
        const countableSet = new Set(countableIds);
        const presentActSet = new Set<number>();
        for (const f of freqRowsRes.rows) {
          const isP = f.status_presenca === 'P' || Boolean(f.presente);
          const aid = f.id_atividade ? Number(f.id_atividade) : Number(row.id_atividade);
          if (isP && countableSet.has(aid)) {
            presentActSet.add(aid);
          }
        }
        presentSessions = presentActSet.size;
      }

      const accumulatedPercent = Math.round((presentSessions / totalCountable) * 100);
      if (accumulatedPercent < minPercent) {
        const err = new Error(
          `Frequência acumulada (${accumulatedPercent}%) inferior ao mínimo exigido de ${minPercent}% para emissão de certificado.`
        );
        (err as any).statusCode = 400;
        throw err;
      }

      const firstPresentFreq = freqRowsRes.rows.find(
        (f) => f.status_presenca === 'P' || Boolean(f.presente)
      );
      idFrequencia = firstPresentFreq?.id_frequencia || null;
      idUsuario = row.id_usuario || null;
      idEvento = row.id_evento || null;
      if (row.data_formatada) dataEventoFormatada = String(row.data_formatada);
      if (row.organizador_nome) organizadorNome = String(row.organizador_nome);
      if (row.atividade_titulo) atividadeTitulo = String(row.atividade_titulo);
      if (!input.carga_horaria && row.carga_horaria) {
        cargaHoraria = Number(row.carga_horaria);
      }
    }

    if (!idEvento) {
      const evMatchRes = await query<{
        id_evento: number;
        emite_certificado: boolean;
        data_inicio: string;
        data_formatada: string;
        horario_formatado: string;
      }>(
        `SELECT id_evento, COALESCE(emite_certificado, TRUE) AS emite_certificado, data_inicio, data_formatada, horario_formatado
         FROM evento WHERE LOWER(TRIM(titulo)) = LOWER(TRIM($1)) LIMIT 1`,
        [eventoTitulo]
      );
      if (evMatchRes.rows[0]?.id_evento) {
        const matchedEv = evMatchRes.rows[0];
        if (matchedEv.emite_certificado === false) {
          const err = new Error('Este evento está configurado para não emitir certificados.');
          (err as any).statusCode = 400;
          throw err;
        }
        const startLock = getEventStartLockInfo(matchedEv);
        if (startLock.isLocked) {
          const err = new Error(
            `A emissão de certificados só é permitida a partir do início do evento em ${startLock.formattedStart} (Horário de Brasília/Fortaleza).`
          );
          (err as any).statusCode = 400;
          (err as any).errorCode = 'CERTIFICATE_BEFORE_EVENT_START';
          throw err;
        }
        idEvento = Number(matchedEv.id_evento);
      }
    }

    if (!idUsuario) {
      const userMatchRes = await query<{ id_usuario: number }>(
        `SELECT id_usuario
         FROM usuario
         WHERE ($1::text IS NOT NULL AND TRIM($1) <> '' AND LOWER(TRIM(COALESCE(matricula, ''))) = LOWER(TRIM($1)))
            OR LOWER(TRIM(nome)) = LOWER(TRIM($2))
         LIMIT 1`,
        [matricula, nome]
      );
      if (userMatchRes.rows[0]?.id_usuario) {
        idUsuario = Number(userMatchRes.rows[0].id_usuario);
      }
    }

    const existing = await query(
      `SELECT * FROM certificado
       WHERE ($1::int IS NOT NULL AND id_usuario = $1 AND $2::int IS NOT NULL AND id_evento = $2)
          OR (LOWER(participante_nome) = LOWER($3) AND LOWER(evento_titulo) = LOWER($4))
       LIMIT 1`,
      [idUsuario, idEvento, nome, eventoTitulo]
    );
    if (existing.rows.length > 0) {
      const currentRow = existing.rows[0];
      const updated = await query(
        `UPDATE certificado
         SET status_aprovacao = 'APROVADO',
             id_frequencia = COALESCE(id_frequencia, $1),
             id_usuario = COALESCE(id_usuario, $2),
             id_evento = COALESCE(id_evento, $3),
             participante_matricula = COALESCE(participante_matricula, $4),
             data_evento = COALESCE(NULLIF(data_evento, ''), $5)
         WHERE id_certificado = $6
         RETURNING *`,
        [idFrequencia, idUsuario, idEvento, matricula, dataEventoFormatada, currentRow.id_certificado]
      );
      const cert = toCertificado(updated.rows[0]);
      const log = idEvento
        ? await appendEventLog({
            id_evento: idEvento,
            autor_id: staffUser.id_usuario,
            autor_nome: staffUser.nome,
            acao: 'Certificado Emitido',
            detalhes: `Certificado ${cert.codigo_validacao} confirmado para ${nome}.`,
          })
        : undefined;
      return { certificado: cert, log };
    }

    const prefix = eventoTitulo.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'EVNT';
    const rand1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const rand2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const rand3 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const codigo = `IFCE-${prefix}-${rand1}-${rand2}-${rand3}`;

    const ins = await query(
      `INSERT INTO certificado (
        id_frequencia, id_usuario, id_evento, codigo_validacao, status_aprovacao,
        participante_nome, participante_matricula, evento_titulo, atividade_titulo,
        organizador_nome, carga_horaria, data_evento
      ) VALUES ($1, $2, $3, $4, 'APROVADO', $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        idFrequencia,
        idUsuario,
        idEvento,
        codigo,
        nome,
        matricula,
        eventoTitulo,
        atividadeTitulo,
        organizadorNome,
        cargaHoraria,
        dataEventoFormatada,
      ]
    );

    const cert = toCertificado(ins.rows[0]);
    const log = idEvento
      ? await appendEventLog({
          id_evento: idEvento,
          autor_id: staffUser.id_usuario,
          autor_nome: staffUser.nome,
          acao: 'Certificado Emitido',
          detalhes: `Certificado ${cert.codigo_validacao} emitido para ${nome}.`,
        })
      : undefined;

    return { certificado: cert, log };
  }

  let evForInMem: (typeof inMemoryEvents)[number] | undefined;
  let inscForInMem: (typeof inMemoryInscriptions)[number] | undefined;
  if (input.id_inscricao) {
    inscForInMem = inMemoryInscriptions.find((i) => i.id_inscricao === input.id_inscricao);
    evForInMem = inscForInMem
      ? inMemoryEvents.find((e) => e.id_evento === inscForInMem!.id_evento)
      : undefined;
    if (evForInMem && !canManageEvento(staffUser, evForInMem)) {
      const err = new Error('Você só pode emitir certificados para eventos sob sua coordenação.');
      (err as any).statusCode = 403;
      throw err;
    }
    if (evForInMem && evForInMem.emite_certificado === false) {
      const err = new Error('Este evento está configurado para não emitir certificados.');
      (err as any).statusCode = 400;
      throw err;
    }
    if (evForInMem) {
      const startLock = getEventStartLockInfo(evForInMem);
      if (startLock.isLocked) {
        const err = new Error(
          `A emissão de certificados só é permitida a partir do início do evento em ${startLock.formattedStart} (Horário de Brasília/Fortaleza).`
        );
        (err as any).statusCode = 400;
        (err as any).errorCode = 'CERTIFICATE_BEFORE_EVENT_START';
        throw err;
      }
    }

    const evId = evForInMem?.id_evento;
    const countableActs = evId
      ? inMemoryActivities.filter((a) => a.id_evento === evId && a.conta_percentual !== false)
      : [];
    const freqRows = inMemoryAttendances.filter((f) => f.id_inscricao === input.id_inscricao);
    const minPercent = evForInMem?.percentual_minimo_presenca ?? 75;
    const totalCountable = Math.max(1, countableActs.length);
    let presentSessions = 0;

    if (countableActs.length <= 1) {
      if (freqRows.some((f) => f.status_presenca === 'P' || f.presente)) {
        presentSessions = 1;
      }
    } else {
      const countableSet = new Set(countableActs.map((a) => a.id_atividade));
      const presentActSet = new Set<number>();
      for (const f of freqRows) {
        const isP = f.status_presenca === 'P' || f.presente;
        const aid = f.id_atividade ?? inscForInMem?.id_atividade;
        if (isP && aid && countableSet.has(aid)) {
          presentActSet.add(aid);
        }
      }
      presentSessions = presentActSet.size;
    }

    const accumulatedPercent = Math.round((presentSessions / totalCountable) * 100);
    if (accumulatedPercent < minPercent) {
      const err = new Error(
        `Frequência acumulada (${accumulatedPercent}%) inferior ao mínimo exigido de ${minPercent}% para emissão de certificado.`
      );
      (err as any).statusCode = 400;
      throw err;
    }
  }

  if (!evForInMem) {
    evForInMem = inMemoryEvents.find(
      (e) => e.titulo.trim().toLowerCase() === eventoTitulo.toLowerCase()
    );
    if (evForInMem && evForInMem.emite_certificado === false) {
      const err = new Error('Este evento está configurado para não emitir certificados.');
      (err as any).statusCode = 400;
      throw err;
    }
    if (evForInMem) {
      const startLock = getEventStartLockInfo(evForInMem);
      if (startLock.isLocked) {
        const err = new Error(
          `A emissão de certificados só é permitida a partir do início do evento em ${startLock.formattedStart} (Horário de Brasília/Fortaleza).`
        );
        (err as any).statusCode = 400;
        (err as any).errorCode = 'CERTIFICATE_BEFORE_EVENT_START';
        throw err;
      }
    }
  }

  const matchedInMemUser = inscForInMem
    ? inMemoryUsers.find((u) => u.id_usuario === inscForInMem!.id_usuario)
    : inMemoryUsers.find(
        (u) =>
          (matricula && u.matricula && u.matricula.trim().toLowerCase() === matricula.toLowerCase()) ||
          u.nome.trim().toLowerCase() === nome.toLowerCase()
      );
  const resolvedInMemUserId = inscForInMem?.id_usuario ?? matchedInMemUser?.id_usuario ?? null;

  const existing = inMemoryCertificates.find(
    (c) =>
      c.participante_nome.toLowerCase() === nome.toLowerCase() &&
      c.evento_titulo.toLowerCase() === eventoTitulo.toLowerCase()
  );
  if (existing) {
    existing.status_aprovacao = 'APROVADO';
    if (!existing.id_usuario && resolvedInMemUserId) {
      existing.id_usuario = resolvedInMemUserId;
    }
    if (!existing.id_evento && evForInMem?.id_evento) {
      existing.id_evento = evForInMem.id_evento;
    }
    const cert = toCertificado(existing);
    const log = evForInMem
      ? await appendEventLog({
          id_evento: evForInMem.id_evento,
          autor_id: staffUser.id_usuario,
          autor_nome: staffUser.nome,
          acao: 'Certificado Emitido',
          detalhes: `Certificado ${cert.codigo_validacao} confirmado para ${nome}.`,
        })
      : undefined;
    return { certificado: cert, log };
  }

  const nextId =
    inMemoryCertificates.length > 0
      ? Math.max(...inMemoryCertificates.map((c) => c.id_certificado)) + 1
      : 1;
  const rand1 = crypto.randomBytes(2).toString('hex').toUpperCase();
  const rand2 = crypto.randomBytes(2).toString('hex').toUpperCase();
  const codigo = `IFCE-${eventoTitulo.slice(0, 3).toUpperCase()}-${rand1}-${rand2}-CERT`;

  const created = {
    id_certificado: nextId,
    id_frequencia: input.id_inscricao || nextId,
    id_usuario: resolvedInMemUserId,
    id_evento: evForInMem?.id_evento ?? null,
    codigo_validacao: codigo,
    data_emissao: new Date().toISOString(),
    status_aprovacao: 'APROVADO' as const,
    participante_nome: nome,
    participante_matricula: matricula,
    evento_titulo: eventoTitulo,
    atividade_titulo: 'Participação Geral e Aproveitamento nas Atividades Acadêmicas',
    organizador_nome: evForInMem?.organizador_nome || staffUser.nome || 'Coordenação Geral IFCE',
    carga_horaria: cargaHoraria,
    data_evento: evForInMem?.data_formatada || new Date().toLocaleDateString('pt-BR'),
  };
  inMemoryCertificates.unshift(created);
  const cert = toCertificado(created);
  const log = evForInMem
    ? await appendEventLog({
        id_evento: evForInMem.id_evento,
        autor_id: staffUser.id_usuario,
        autor_nome: staffUser.nome,
        acao: 'Certificado Emitido',
        detalhes: `Certificado ${cert.codigo_validacao} emitido para ${nome}.`,
      })
    : undefined;

  return { certificado: cert, log };
}

export async function moderateCertificate(
  certId: number,
  decision: 'APROVAR' | 'RECUSAR'
): Promise<{ success: boolean; status_aprovacao: 'APROVADO' | 'RECUSADO' }> {
  await ensurePostgresSchema();

  const nextStatus = decision === 'APROVAR' ? 'APROVADO' : 'RECUSADO';

  if (isConfiguredWithRealDatabase) {
    const res = await query(
      `UPDATE certificado SET status_aprovacao = $1 WHERE id_certificado = $2 RETURNING id_certificado`,
      [nextStatus, certId]
    );
    if (res.rows.length === 0) {
      const err = new Error('Certificado não encontrado.');
      (err as any).statusCode = 404;
      throw err;
    }
    return { success: true, status_aprovacao: nextStatus };
  }

  const cert = inMemoryCertificates.find((c) => c.id_certificado === certId);
  if (!cert) {
    const err = new Error('Certificado não encontrado.');
    (err as any).statusCode = 404;
    throw err;
  }
  cert.status_aprovacao = nextStatus;
  return { success: true, status_aprovacao: nextStatus };
}

export async function validateCertificateCode(code: string): Promise<Certificado | null> {
  await ensurePostgresSchema();

  const clean = code ? code.trim().toUpperCase() : '';
  if (!clean || clean.length < 4) return null;

  if (isConfiguredWithRealDatabase) {
    const res = await query(
      `SELECT
         id_certificado,
         COALESCE(id_frequencia, 0) AS id_frequencia,
         codigo_validacao,
         data_emissao::text AS data_emissao,
         status_aprovacao,
         participante_nome,
         participante_matricula,
         evento_titulo,
         atividade_titulo,
         organizador_nome,
         carga_horaria,
         data_evento
       FROM certificado
       WHERE UPPER(codigo_validacao) = $1 AND status_aprovacao = 'APROVADO'
       LIMIT 1`,
      [clean]
    );
    return res.rows[0] || null;
  }

  const found = inMemoryCertificates.find(
    (c) => c.codigo_validacao.toUpperCase() === clean && c.status_aprovacao === 'APROVADO'
  );
  return found ? toCertificado(found) : null;
}

export async function submitEventFeedback(
  user: Omit<Usuario, 'senha_hash'>,
  eventoId: number,
  input: {
    nota: number;
    comentario?: string | null;
    check_in_confirmado?: boolean;
  }
): Promise<{ feedback: EventoFeedback; xpBonusEarned: number }> {
  await ensurePostgresSchema();

  const nota = Math.round(Number(input.nota));
  if (!Number.isFinite(nota) || nota < 1 || nota > 5) {
    const err = new Error('Informe uma nota de avaliação válida entre 1 e 5 estrelas.');
    (err as any).statusCode = 400;
    throw err;
  }

  const comentario = input.comentario ? input.comentario.trim().slice(0, 600) : null;
  const checkInConfirmado = input.check_in_confirmado !== false;

  if (isConfiguredWithRealDatabase) {
    const evRes = await query<{ id_evento: number; titulo: string; status: string }>(
      `SELECT id_evento, titulo, status FROM evento WHERE id_evento = $1 LIMIT 1`,
      [eventoId]
    );
    if (evRes.rows.length === 0) {
      const err = new Error('Evento não encontrado para avaliação.');
      (err as any).statusCode = 404;
      throw err;
    }
    const ev = evRes.rows[0];

    const eligRes = await query<{ eligible: boolean }>(
      `SELECT (
         EXISTS (
           SELECT 1
           FROM inscricao i
           JOIN atividade a ON a.id_atividade = i.id_atividade
           JOIN frequencia f ON f.id_inscricao = i.id_inscricao
           WHERE i.id_usuario = $1
             AND a.id_evento = $2
             AND i.status = 'CONFIRMADA'
             AND (f.presente = TRUE OR f.status_presenca = 'P')
         )
         OR EXISTS (
           SELECT 1
           FROM certificado c
           WHERE COALESCE(c.status_aprovacao, 'APROVADO') = 'APROVADO'
             AND (
               c.id_evento = $2
               OR LOWER(TRIM(COALESCE(c.evento_titulo, ''))) = LOWER(TRIM($3))
             )
             AND (
               c.id_usuario = $1
               OR LOWER(TRIM(COALESCE(c.participante_nome, ''))) = LOWER(TRIM($4))
             )
         )
       ) AS eligible`,
      [user.id_usuario, eventoId, ev.titulo, user.nome]
    );

    if (!eligRes.rows[0]?.eligible) {
      const err = new Error(
        'Apenas participantes com presença validada pelo organizador ou certificado aprovado podem avaliar este evento.'
      );
      (err as any).statusCode = 403;
      throw err;
    }

    const existingFb = await query<{ id_feedback: number }>(
      `SELECT id_feedback FROM feedback_evento WHERE id_usuario = $1 AND id_evento = $2 LIMIT 1`,
      [user.id_usuario, eventoId]
    );
    const isFirstEvaluation = existingFb.rows.length === 0;

    const upserted = await query(
      `INSERT INTO feedback_evento (id_usuario, id_evento, nota, comentario, check_in_confirmado)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id_usuario, id_evento)
       DO UPDATE SET nota = EXCLUDED.nota,
                     comentario = COALESCE(EXCLUDED.comentario, feedback_evento.comentario),
                     check_in_confirmado = EXCLUDED.check_in_confirmado
       RETURNING id_feedback, id_evento, id_usuario, nota, comentario, check_in_confirmado, created_at::text AS created_at`,
      [user.id_usuario, eventoId, nota, comentario, checkInConfirmado]
    );

    const row = upserted.rows[0];

    return {
      feedback: {
        id_feedback: Number(row.id_feedback),
        id_evento: Number(row.id_evento),
        id_usuario: Number(row.id_usuario),
        nota: Number(row.nota),
        comentario: row.comentario || null,
        check_in_confirmado: Boolean(row.check_in_confirmado),
        created_at: row.created_at,
        evento_titulo: ev.titulo,
        usuario_nome: user.nome,
        usuario_email: user.email,
      },
      xpBonusEarned: isFirstEvaluation ? XP_PER_FEEDBACK : 0,
    };
  }

  const ev = inMemoryEvents.find((e) => e.id_evento === eventoId);
  if (!ev) {
    const err = new Error('Evento não encontrado para avaliação.');
    (err as any).statusCode = 404;
    throw err;
  }

  const hasPresentInscription = inMemoryInscriptions.some((i) => {
    if (i.id_usuario !== user.id_usuario || i.id_evento !== eventoId || i.status !== 'CONFIRMADA') {
      return false;
    }
    return inMemoryAttendances.some(
      (f) => f.id_inscricao === i.id_inscricao && (f.presente || f.status_presenca === 'P')
    );
  });

  const hasCertificate = inMemoryCertificates.some(
    (c) =>
      (c.status_aprovacao || 'APROVADO') === 'APROVADO' &&
      (c.id_evento === eventoId ||
        c.evento_titulo.trim().toLowerCase() === ev.titulo.trim().toLowerCase()) &&
      (c.id_usuario === user.id_usuario ||
        c.participante_nome.trim().toLowerCase() === user.nome.trim().toLowerCase())
  );

  if (!hasPresentInscription && !hasCertificate) {
    const err = new Error(
      'Apenas participantes com presença validada pelo organizador ou certificado aprovado podem avaliar este evento.'
    );
    (err as any).statusCode = 403;
    throw err;
  }

  const existingIdx = inMemoryFeedbacks.findIndex(
    (f) => f.id_usuario === user.id_usuario && f.id_evento === eventoId
  );
  const isFirstEvaluation = existingIdx === -1;

  let savedFeedback: EventoFeedback;
  if (existingIdx >= 0) {
    inMemoryFeedbacks[existingIdx] = {
      ...inMemoryFeedbacks[existingIdx],
      nota,
      comentario: comentario ?? inMemoryFeedbacks[existingIdx].comentario,
      check_in_confirmado: checkInConfirmado,
    };
    savedFeedback = {
      ...inMemoryFeedbacks[existingIdx],
      evento_titulo: ev.titulo,
      organizador_id: ev.id_organizador,
      usuario_nome: user.nome,
      usuario_email: user.email,
    };
  } else {
    const nextId =
      inMemoryFeedbacks.length > 0
        ? Math.max(...inMemoryFeedbacks.map((f) => f.id_feedback)) + 1
        : 1;
    const created = {
      id_feedback: nextId,
      id_evento: eventoId,
      id_usuario: user.id_usuario,
      nota,
      comentario,
      check_in_confirmado: checkInConfirmado,
      created_at: new Date().toISOString(),
    };
    inMemoryFeedbacks.unshift(created);
    savedFeedback = {
      ...created,
      evento_titulo: ev.titulo,
      organizador_id: ev.id_organizador,
      usuario_nome: user.nome,
      usuario_email: user.email,
    };
  }

  return {
    feedback: savedFeedback,
    xpBonusEarned: isFirstEvaluation ? XP_PER_FEEDBACK : 0,
  };
}
