// Datos de muestra para el panel de Administración (npm run demo-admin -w backend): usuarios, grupos, horarios,
// propuestas con votos e incidencias y llamadas a la IA repartidos en las últimas semanas, para que Estadísticas,
// Informes, Usuarios y Grupos tengan algo que mostrar.
//
// Pensado también para producción, así que:
// - Nadie puede entrar con estas cuentas: correo en @demo.invalid (dominio reservado, RFC 2606, nunca recibe correo),
//   sin contraseña ni Google.
// - Todo se reconoce y se borra junto (`clearAdminDemo`): las cuentas por su dominio y los grupos por el prefijo DEMO
//   de su código de invitación (los códigos reales nunca llevan O, así que no coinciden). Lo demás cae por cascada.
// - Solo inserta con SQL directo: no encola avisos push ni escribe en el registro de acciones de administración
//   (ese registro solo guarda lo que de verdad hizo alguien).
// - Ninguna votación queda con el plazo vencido sin cerrar: el cierre automático del servidor no tiene nada que hacer.
// Repetirlo borra la muestra anterior y la crea de nuevo con fechas relativas a `now`.
import { randomUUID } from 'node:crypto';

import type { AiTask, BlockType, ExpressOption, IncidenceType } from '@hueckoapp/shared';

import { addDays, instant, isoDay, today } from '../common/zone';
import type { Db, SqlParam } from '../db/db';
import { EXPRESS_VOTE_MINUTES_DEFAULT, expiresAtFor, tally } from '../proposals/express-rules';
import { criticalityFor } from '../proposals/rules';

export const DEMO_EMAIL_DOMAIN = 'demo.invalid';
export const DEMO_INVITE_PREFIX = 'DEMO';

export type AdminDemoCounts = {
  users: number;
  groups: number;
  timeBlocks: number;
  proposals: number;
  votes: number;
  incidences: number;
  expressVotes: number;
  aiCalls: number;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const PEOPLE = [
  'Lucía Ramírez', 'Mateo Fernández', 'Valeria Torres', 'Diego Castillo', 'Camila Rojas', 'Sebastián Vargas',
  'Daniela Mendoza', 'Joaquín Herrera', 'Mariana Flores', 'Nicolás Chávez', 'Gabriela Paredes', 'Andrés Quispe',
  'Sofía Salazar', 'Rodrigo Medina', 'Isabella Cruz', 'Gonzalo Ríos', 'Renata Navarro', 'Tomás Aguilar',
  'Fernanda Silva', 'Emilio Guerrero', 'Paula Cárdenas', 'Alonso Huamán', 'Ximena Delgado', 'Bruno Espinoza',
];
// Los primeros se registraron hace más de un mes; el resto, a lo largo de las últimas semanas.
const EARLY_USERS = 12;
const SUSPENDED_USERS = 2;

const GROUPS: { name: string; description: string; size: number; proposals: number; titles: string[]; places: string[] }[] = [
  {
    name: 'Proyecto Apps Móviles', description: 'Avances y entregas del curso de desarrollo móvil.', size: 7, proposals: 10,
    titles: ['Reunión de avance', 'Revisión del prototipo', 'Ensayo de la exposición', 'Integración del backend', 'Pruebas en celulares'],
    places: ['Laboratorio 3', 'Biblioteca central', 'Google Meet'],
  },
  {
    name: 'Equipo de Tesis', description: 'Reuniones con el asesor y revisión de capítulos.', size: 4, proposals: 6,
    titles: ['Reunión con el asesor', 'Revisión del capítulo 2', 'Preparar la sustentación'],
    places: ['Sala de posgrado', 'Zoom'],
  },
  {
    name: 'Fulbito de los jueves', description: 'Cancha, hora y quién lleva la pelota.', size: 9, proposals: 8,
    titles: ['Partido semanal', 'Revancha', 'Partido y parrilla'],
    places: ['Cancha sintética Miraflores', 'Losa del campus'],
  },
  {
    name: 'Club de Lectura', description: 'Un libro al mes y una tarde para comentarlo.', size: 6, proposals: 4,
    titles: ['Comentario del libro del mes', 'Elegir el próximo libro'],
    places: ['Café Tostado', 'Biblioteca municipal'],
  },
  {
    name: 'Estudio de Cálculo II', description: 'Repasos antes de cada práctica calificada.', size: 5, proposals: 5,
    titles: ['Repaso para la práctica', 'Resolver el solucionario', 'Dudas antes del parcial'],
    places: ['Aula 204', 'Discord'],
  },
  {
    name: 'Voluntariado Costa Verde', description: 'Limpiezas de playa y campañas del mes.', size: 8, proposals: 5,
    titles: ['Limpieza de playa', 'Coordinación de la campaña', 'Recojo de donaciones'],
    places: ['Playa Agua Dulce', 'Parque Kennedy'],
  },
];

const BLOCKS: { label: string; type: BlockType; start: string; end: string }[] = [
  { label: 'Clase de Redes', type: 'CLASE', start: '08:00', end: '10:00' },
  { label: 'Clase de Base de Datos', type: 'CLASE', start: '10:00', end: '12:00' },
  { label: 'Laboratorio de Física', type: 'CLASE', start: '14:00', end: '16:00' },
  { label: 'Turno en la oficina', type: 'TRABAJO', start: '09:00', end: '13:00' },
  { label: 'Prácticas preprofesionales', type: 'TRABAJO', start: '15:00', end: '19:00' },
  { label: 'Gimnasio', type: 'LIBRE', start: '18:00', end: '19:30' },
  { label: 'Clase de inglés', type: 'CLASE', start: '19:00', end: '21:00' },
];

// Horas de inicio de las franjas, repetidas según lo habituales que son (dan forma al gráfico de horas populares).
const START_HOURS = [8, 9, 10, 10, 11, 15, 16, 16, 17, 18, 18, 19, 19, 20];

const INCIDENCE_REASONS: Record<IncidenceType, string[]> = {
  TARDANZA: ['El tráfico en la Javier Prado está imposible.', 'Se me pasó el bus, llego un poco tarde.'],
  IMPREVISTO: ['Me cruzaron una reunión del trabajo.', 'Tengo que llevar a mi hermano al médico.'],
  FALTA: ['Me enfermé, no voy a poder ir.', 'Viaje familiar de último momento.'],
};

// Peso, % de éxito y duración típica (ms) de cada función de la IA.
const AI_PROFILE: Record<AiTask, { weight: number; okRate: number; ms: [number, number] }> = {
  'schedule-ocr': { weight: 30, okRate: 0.86, ms: [3500, 9000] },
  'proposal-draft': { weight: 28, okRate: 0.95, ms: [1200, 3500] },
  'plan-suggestions': { weight: 20, okRate: 0.93, ms: [1500, 4000] },
  'voting-summary': { weight: 15, okRate: 0.97, ms: [900, 2500] },
  'express-recommendation': { weight: 7, okRate: 0.9, ms: [1000, 3000] },
};
const AI_CALLS = 140;
const AI_DAYS = 30;

/** Generador pseudoaleatorio con semilla (mulberry32): la misma semilla da la misma muestra. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const emailFor = (name: string) =>
  `${name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, '.')}@${DEMO_EMAIL_DOMAIN}`;

const pad2 = (n: number) => String(n).padStart(2, '0');
const iso = (ms: number) => new Date(ms).toISOString();

type User = { id: string; createdAt: number };
type Member = { userId: string; role: 'ORGANIZER' | 'MEMBER'; joinedAt: number };
type Window = { id: string; date: string; start: string; end: string; votes: string[] };

/** INSERT de varias filas a la vez (pocas idas y vueltas a una base remota). */
async function insertRows(db: Db, table: string, columns: string[], rows: SqlParam[][]): Promise<void> {
  const CHUNK = 400;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const params: SqlParam[] = [];
    const values = chunk.map((row) => `(${row.map((value) => (params.push(value), `$${params.length}`)).join(', ')})`);
    await db.query(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${values.join(', ')}`, params);
  }
}

/** Borra la muestra: las cuentas @demo.invalid, los grupos DEMO… y todo lo que cuelga de ellos. Devuelve cuántos de cada uno. */
export function clearAdminDemo(db: Db): Promise<{ users: number; groups: number }> {
  return db.transaction(async () => {
    const ids = (await db.many<{ id: string }>('SELECT id FROM users WHERE email LIKE $1', [`%@${DEMO_EMAIL_DOMAIN}`])).map((r) => r.id);
    // ai_calls.user_id es ON DELETE SET NULL: sin esto las llamadas quedarían sueltas en las estadísticas.
    await db.query('DELETE FROM ai_calls WHERE user_id = ANY($1::text[])', [ids]);
    const groups = await db.query('DELETE FROM groups WHERE invite_code LIKE $1', [`${DEMO_INVITE_PREFIX}%`]);
    const users = await db.query('DELETE FROM users WHERE id = ANY($1::text[])', [ids]);
    return { users: users.rowCount, groups: groups.rowCount };
  });
}

/** Crea la muestra (antes borra la anterior), todo en una transacción. `random` permite repetirla en los tests. */
export function seedAdminDemo(db: Db, now: Date, random: () => number = Math.random): Promise<AdminDemoCounts> {
  const nowMs = now.getTime();
  const between = (from: number, to: number) => from + random() * (to - from);
  const int = (from: number, to: number) => Math.floor(between(from, to + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const shuffled = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  return db.transaction(async () => {
    await clearAdminDemo(db);
    const counts: AdminDemoCounts = { users: 0, groups: 0, timeBlocks: 0, proposals: 0, votes: 0, incidences: 0, expressVotes: 0, aiCalls: 0 };

    // ---- Usuarios ----
    const users: User[] = PEOPLE.map((_, i) => ({
      id: randomUUID(),
      createdAt: Math.floor(i < EARLY_USERS ? between(nowMs - 45 * DAY, nowMs - 32 * DAY) : between(nowMs - 30 * DAY, nowMs - 2 * HOUR)),
    }));
    const suspended = new Set(shuffled(users.slice(EARLY_USERS)).slice(0, SUSPENDED_USERS).map((u) => u.id));
    await insertRows(
      db,
      'users',
      ['id', 'name', 'email', 'password_hash', 'role', 'status', 'email_verified', 'created_at'],
      users.map((u, i) => [u.id, PEOPLE[i], emailFor(PEOPLE[i]), null, 'USER', suspended.has(u.id) ? 'SUSPENDED' : 'ACTIVE', true, iso(u.createdAt)]),
    );
    counts.users = users.length;

    // ---- Horarios: 1 a 3 bloques semanales por persona ----
    const blockRows: SqlParam[][] = [];
    for (const u of users) {
      const days = shuffled([1, 2, 3, 4, 5]);
      const blocks = shuffled(BLOCKS).slice(0, int(1, 3));
      blocks.forEach((b, k) =>
        blockRows.push([randomUUID(), u.id, b.label, b.type, b.start, b.end, true, days[k], null, iso(Math.min(u.createdAt + int(1, 48) * HOUR, nowMs - 60_000))]),
      );
    }
    await insertRows(db, 'time_blocks', ['id', 'user_id', 'label', 'type', 'start_time', 'end_time', 'is_recurring', 'day_of_week', 'date', 'created_at'], blockRows);
    counts.timeBlocks = blockRows.length;

    // ---- Grupos, miembros y propuestas ----
    const groupRows: SqlParam[][] = [];
    const memberRows: SqlParam[][] = [];
    const proposalRows: SqlParam[][] = [];
    const windowRows: SqlParam[][] = [];
    const voteRows: SqlParam[][] = [];
    const incidenceRows: SqlParam[][] = [];
    const expressRows: SqlParam[][] = [];
    const voterRows: SqlParam[][] = [];

    for (const [g, spec] of GROUPS.entries()) {
      const groupId = randomUUID();
      const createdAt = Math.floor(between(nowMs - 30 * DAY, nowMs - 8 * DAY));
      const founders = users.filter((u) => u.createdAt < createdAt - HOUR);
      const organizer = pick(founders.length > 0 ? founders : users.slice(0, EARLY_USERS));
      const groupCreated = Math.max(createdAt, organizer.createdAt + HOUR);
      groupRows.push([groupId, spec.name, spec.description, `${DEMO_INVITE_PREFIX}${pad2(g + 1)}${pad2(int(10, 99))}`, iso(groupCreated)]);

      const others = shuffled(users.filter((u) => u.id !== organizer.id)).slice(0, spec.size - 1);
      const members: Member[] = [
        { userId: organizer.id, role: 'ORGANIZER', joinedAt: groupCreated },
        ...others.map((u, k) => {
          const earliest = Math.max(groupCreated, u.createdAt) + HOUR;
          return { userId: u.id, role: (k === 0 ? 'ORGANIZER' : 'MEMBER') as Member['role'], joinedAt: Math.floor(between(earliest, Math.min(earliest + 4 * DAY, nowMs - HOUR))) };
        }),
      ];
      for (const m of members) memberRows.push([groupId, m.userId, m.role, false, iso(m.joinedAt)]);
      const membersAt = (t: number) => members.filter((m) => m.joinedAt < t);

      for (let p = 0; p < spec.proposals; p++) {
        const id = randomUUID();
        const created = Math.floor(between(groupCreated + DAY, nowMs - 3 * HOUR));
        const present = membersAt(created);
        const creator = pick(present);
        const deadline = created + int(12, 48) * HOUR;
        const firstDay = addDays(today(new Date(deadline)), 1);

        // 2 o 3 franjas en días distintos, a partir del día siguiente al plazo (siempre después de él).
        const windows: Window[] = shuffled([0, 1, 2, 3, 4, 5])
          .slice(0, int(2, 3))
          .sort((a, b) => a - b)
          .map((offset) => {
            const hour = pick(START_HOURS);
            return { id: randomUUID(), date: addDays(firstDay, offset), start: `${pad2(hour)}:00`, end: `${pad2(Math.min(hour + 2, 23))}:00`, votes: [] };
          });

        // Votan casi todos los que ya estaban en el grupo, antes del plazo y nunca en el futuro.
        const voteUntil = Math.min(deadline, nowMs);
        for (const m of present) {
          if (random() < 0.2) continue;
          const w = random() < 0.6 ? windows[0] : pick(windows);
          w.votes.push(m.userId);
          voteRows.push([id, m.userId, w.id, iso(Math.floor(between(created, voteUntil)))]);
        }

        let state = 'PROPUESTO';
        let chosen: Window | null = null;
        let autoClosed = false;
        if (deadline <= nowMs) {
          const roll = random();
          chosen = [...windows].sort((a, b) => b.votes.length - a.votes.length)[0];
          state = roll < 0.15 ? 'CANCELADO' : 'CONFIRMADO';
          autoClosed = state === 'CONFIRMADO' && random() < 0.5;
          if (state === 'CANCELADO') chosen = null;
        }
        const scheduledAt = chosen ? instant(chosen.date, chosen.start).getTime() : null;

        // Incidencias en planes confirmados: entre el cierre de la votación y el inicio del plan (o ahora).
        if (state === 'CONFIRMADO' && scheduledAt !== null) {
          const until = Math.min(scheduledAt, nowMs) - HOUR;
          const reporters = present.filter((m) => m.userId !== creator.userId);
          if (until > deadline && reporters.length > 0) {
            const reportedAt = Math.floor(between(deadline, until));
            if (random() < 0.12) {
              // Falta de quien propuso el plan: abre la votación exprés del grupo, que ya cerró. El resultado sale de
              // los votos con la misma regla del servidor (tally): REAGENDAR deja el plan re-coordinándose.
              const expires = expiresAtFor(new Date(reportedAt), iso(scheduledAt), EXPRESS_VOTE_MINUTES_DEFAULT);
              const expiresMs = new Date(expires).getTime();
              if (expiresMs < nowMs) {
                const reason = pick(INCIDENCE_REASONS.FALTA);
                incidenceRows.push([randomUUID(), id, creator.userId, 'FALTA', reason, null, 'ALTA', false, 'propuso este plan', iso(reportedAt)]);
                const voteId = randomUUID();
                const options: ExpressOption[] = [];
                for (const m of reporters) {
                  const option: ExpressOption | null = random() < 0.2 ? null : random() < 0.7 ? 'REAGENDAR' : pick(['MANTENER', 'CANCELAR'] as const);
                  if (option) options.push(option);
                  voterRows.push([voteId, m.userId, option, option ? iso(Math.floor(between(reportedAt, expiresMs))) : null]);
                }
                const { result, byDefault } = tally(options, reporters.length);
                expressRows.push([voteId, id, creator.userId, reason, 'propuso este plan', 'CERRADA', iso(reportedAt), expires, expires, result, byDefault]);
                if (result === 'REAGENDAR') state = 'EN_RECOORDINACION';
                if (result === 'CANCELAR') state = 'CANCELADO';
              }
            } else if (random() < 0.3) {
              // Incidencia de alguien sin rol especial: solo informa (no abre votación).
              const reporter = pick(reporters.filter((m) => m.role === 'MEMBER').length > 0 ? reporters.filter((m) => m.role === 'MEMBER') : reporters);
              const type = reporter.role === 'MEMBER' ? pick(['TARDANZA', 'TARDANZA', 'IMPREVISTO', 'FALTA'] as const) : 'TARDANZA';
              const delay = type === 'TARDANZA' ? pick([10, 15, 20, 30, 45]) : null;
              incidenceRows.push([
                randomUUID(), id, reporter.userId, type, pick(INCIDENCE_REASONS[type]), delay,
                criticalityFor(type, false, delay), random() < 0.5, null, iso(reportedAt),
              ]);
            }
          }
        }

        const live = state === 'CONFIRMADO';
        proposalRows.push([
          id, groupId, pick(spec.titles), pick(spec.places), creator.userId, iso(deadline), state,
          live ? chosen!.id : null, live ? iso(scheduledAt!) : null, live ? chosen!.date : null, random() < 0.3, autoClosed, iso(created),
        ]);
        for (const w of windows) windowRows.push([w.id, id, w.date, isoDay(w.date), w.start, w.end, 100 - 10 * int(0, 5)]);
      }
    }

    await insertRows(db, 'groups', ['id', 'name', 'description', 'invite_code', 'created_at'], groupRows);
    await insertRows(db, 'group_members', ['group_id', 'user_id', 'role', 'is_essential', 'joined_at'], memberRows);
    await insertRows(
      db,
      'proposals',
      ['id', 'group_id', 'title', 'location_name', 'created_by', 'voting_deadline', 'state', 'chosen_window_id', 'scheduled_at', 'scheduled_date', 'multiple_votes', 'auto_closed', 'created_at'],
      proposalRows,
    );
    await insertRows(db, 'proposal_windows', ['id', 'proposal_id', 'date', 'day_of_week', 'start_time', 'end_time', 'availability_percentage'], windowRows);
    await insertRows(db, 'votes', ['proposal_id', 'user_id', 'window_id', 'created_at'], voteRows);
    await insertRows(
      db,
      'incidences',
      ['id', 'proposal_id', 'user_id', 'type', 'reason', 'delay_minutes', 'criticality', 'resolved', 'critical_reason', 'created_at'],
      incidenceRows,
    );
    await insertRows(
      db,
      'express_votes',
      ['id', 'proposal_id', 'reporter_id', 'reason', 'critical_reason', 'status', 'opened_at', 'expires_at', 'closed_at', 'result', 'result_by_default'],
      expressRows,
    );
    await insertRows(db, 'express_vote_voters', ['vote_id', 'user_id', 'option', 'voted_at'], voterRows);
    counts.groups = groupRows.length;
    counts.proposals = proposalRows.length;
    counts.votes = voteRows.length;
    counts.incidences = incidenceRows.length;
    counts.expressVotes = expressRows.length;

    // ---- Llamadas a la IA: más en los últimos días, de cuentas ya registradas ----
    const tasks = Object.keys(AI_PROFILE) as AiTask[];
    const totalWeight = tasks.reduce((sum, t) => sum + AI_PROFILE[t].weight, 0);
    const pickTask = () => {
      let roll = random() * totalWeight;
      for (const t of tasks) if ((roll -= AI_PROFILE[t].weight) < 0) return t;
      return tasks[tasks.length - 1];
    };
    const aiRows: SqlParam[][] = [];
    for (let i = 0; i < AI_CALLS; i++) {
      const at = Math.floor(nowMs - random() ** 1.4 * AI_DAYS * DAY); // el exponente concentra más llamadas cerca de hoy
      const candidates = users.filter((u) => u.createdAt < at && !suspended.has(u.id));
      if (candidates.length === 0) continue;
      const task = pickTask();
      const profile = AI_PROFILE[task];
      aiRows.push([pick(candidates).id, task, random() < profile.okRate, int(profile.ms[0], profile.ms[1]), iso(Math.min(at, nowMs - 60_000))]);
    }
    await insertRows(db, 'ai_calls', ['user_id', 'task', 'ok', 'duration_ms', 'created_at'], aiRows);
    counts.aiCalls = aiRows.length;

    return counts;
  });
}
