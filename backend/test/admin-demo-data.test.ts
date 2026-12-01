import { describe, expect, it } from 'vitest';

import { clearAdminDemo, DEMO_EMAIL_DOMAIN, seedAdminDemo, seededRandom } from '../src/admin/admin-demo-data';
import { adminStats } from '../src/admin/stats';
import { instant } from '../src/common/zone';
import type { Db } from '../src/db/db';
import { insertGroup, insertUser } from './admin-fixtures';
import { makeTestDb, NOW } from './helpers';

const seed = (db: Db, n = 7) => seedAdminDemo(db, NOW, seededRandom(n));
const count = async (db: Db, sql: string, params: unknown[] = []) => (await db.one<{ n: number }>(sql, params as never))!.n;
const TIMED = ['users.created_at', 'groups.created_at', 'group_members.joined_at', 'time_blocks.created_at', 'proposals.created_at',
  'votes.created_at', 'incidences.created_at', 'ai_calls.created_at', 'express_votes.closed_at', 'express_vote_voters.voted_at'];

describe('muestra del panel de Administración', () => {
  it('llena todas las secciones del panel', async () => {
    const db = await makeTestDb();
    const c = await seed(db);
    expect(c.users).toBe(24);
    expect(c.groups).toBe(6);
    expect(c.proposals).toBe(38);
    for (const n of [c.timeBlocks, c.votes, c.incidences, c.aiCalls]) expect(n).toBeGreaterThan(0);

    const stats = await adminStats(db);
    expect(stats.users).toMatchObject({ total: 24, suspended: 2, admins: 0 });
    expect(stats.proposals.CONFIRMADO).toBeGreaterThan(0);
    expect(stats.proposals.PROPUESTO).toBeGreaterThan(0);
    expect(stats.ai.byTask.every((t) => t.calls > 0)).toBe(true);
  });

  it('nadie puede entrar con estas cuentas: sin contraseña, sin Google y en un dominio que no recibe correo', async () => {
    const db = await makeTestDb();
    await seed(db);
    expect(await count(db, `SELECT COUNT(*) AS n FROM users WHERE email NOT LIKE '%@${DEMO_EMAIL_DOMAIN}'`)).toBe(0);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM users WHERE password_hash IS NOT NULL OR google_sub IS NOT NULL')).toBe(0);
    expect(await count(db, "SELECT COUNT(*) AS n FROM users WHERE role <> 'USER'")).toBe(0);
  });

  it('no encola avisos ni inventa acciones de administración', async () => {
    const db = await makeTestDb();
    await seed(db);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM notifications')).toBe(0);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM admin_audit_log')).toBe(0);
  });

  it('es coherente: nada en el futuro, ninguna votación vencida sin cerrar y los planes con su franja', async () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const db = await makeTestDb();
      await seed(db, n);
      for (const column of TIMED) {
        const [table] = column.split('.');
        expect(await count(db, `SELECT COUNT(*) AS n FROM ${table} WHERE ${column} > $1`, [NOW.toISOString()]), column).toBe(0);
      }
      expect(await count(db, "SELECT COUNT(*) AS n FROM proposals WHERE state = 'PROPUESTO' AND voting_deadline <= $1", [NOW.toISOString()])).toBe(0);
      // Las franjas empiezan después del plazo de votación.
      const windows = await db.many<{ date: string; start_time: string; voting_deadline: string }>(
        'SELECT w.date, w.start_time, p.voting_deadline FROM proposal_windows w JOIN proposals p ON p.id = w.proposal_id',
      );
      for (const w of windows) expect(instant(w.date, w.start_time).getTime()).toBeGreaterThan(new Date(w.voting_deadline).getTime());

      const confirmed = await db.many<{ scheduled_at: string; date: string; start_time: string }>(
        `SELECT p.scheduled_at, w.date, w.start_time FROM proposals p JOIN proposal_windows w ON w.id = p.chosen_window_id AND w.proposal_id = p.id
         WHERE p.state = 'CONFIRMADO'`,
      );
      expect(confirmed.length).toBe(await count(db, "SELECT COUNT(*) AS n FROM proposals WHERE state = 'CONFIRMADO'"));
      for (const p of confirmed) expect(p.scheduled_at).toBe(instant(p.date, p.start_time).toISOString());
      expect(await count(db, "SELECT COUNT(*) AS n FROM proposals WHERE state <> 'CONFIRMADO' AND (chosen_window_id IS NOT NULL OR scheduled_at IS NOT NULL)")).toBe(0);

      // Re-coordinándose solo tras una votación exprés cerrada con REAGENDAR.
      expect(
        await count(
          db,
          `SELECT COUNT(*) AS n FROM proposals p WHERE p.state = 'EN_RECOORDINACION'
           AND NOT EXISTS (SELECT 1 FROM express_votes e WHERE e.proposal_id = p.id AND e.status = 'CERRADA' AND e.result = 'REAGENDAR')`,
        ),
      ).toBe(0);
      // Votan solo miembros que ya estaban en el grupo.
      expect(
        await count(
          db,
          `SELECT COUNT(*) AS n FROM votes v JOIN proposals p ON p.id = v.proposal_id
           LEFT JOIN group_members m ON m.group_id = p.group_id AND m.user_id = v.user_id
           WHERE m.user_id IS NULL OR m.joined_at > v.created_at`,
        ),
      ).toBe(0);
      await db.close();
    }
  });

  it('repetirla no duplica y --clear la quita sin tocar los datos reales', async () => {
    const db = await makeTestDb();
    const realUser = await insertUser(db, { email: 'real@correo.com' });
    const realGroup = await insertGroup(db, { inviteCode: 'HUECKO23', ownerId: realUser });
    await db.query("INSERT INTO ai_calls (user_id, task, ok, duration_ms, created_at) VALUES ($1, 'proposal-draft', true, 900, $2)", [realUser, NOW.toISOString()]);

    await seed(db, 1);
    await seed(db, 2);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM users')).toBe(25);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM groups')).toBe(7);

    expect(await clearAdminDemo(db)).toEqual({ users: 24, groups: 6 });
    for (const table of ['proposals', 'votes', 'incidences', 'express_votes', 'time_blocks']) {
      expect(await count(db, `SELECT COUNT(*) AS n FROM ${table}`), table).toBe(0);
    }
    expect(await db.many('SELECT id FROM users')).toEqual([{ id: realUser }]);
    expect(await db.many('SELECT id FROM groups')).toEqual([{ id: realGroup }]);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM ai_calls')).toBe(1);
    expect(await count(db, 'SELECT COUNT(*) AS n FROM group_members')).toBe(1);
  });
});
