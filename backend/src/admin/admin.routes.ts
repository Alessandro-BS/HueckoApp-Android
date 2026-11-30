import type { PopularHours, Timeseries } from '@hueckoapp/shared';
import { Router, type Response } from 'express';

import type { ResolvedDeps } from '../app';
import { getUserId } from '../auth/require-auth';
import { logCloseError } from '../proposals/express-votes.repository';
import { closeDueProposals, closeProposalIfDue, VOTING } from '../proposals/voting-close';
import { adminGroups } from './admin-groups';
import { adminUsers, type AdminActor } from './admin-users';
import {
  auditQuerySchema, cancelProposalSchema, listQuerySchema, optionalRangeQuerySchema, rangeQuerySchema, timeseriesQuerySchema,
  userListQuerySchema,
  userRoleSchema, userStatusSchema,
} from './admin.schemas';
import { auditRepository } from './audit.repository';
import { adminReport, adminStats, popularHours, timeseries } from './stats';

// Montado en /api/admin detrás de requireAuth y requireAdmin: todo lo de aquí es solo para ADMIN.
export function adminRouter({ db, now }: ResolvedDeps) {
  const router = Router();
  const users = adminUsers(db);
  const audit = auditRepository(db);
  const groups = adminGroups(db);
  const actor = (res: Response): AdminActor => ({ adminId: getUserId(res), now: now() });

  // Antes de contar se cierran todas las votaciones de franjas vencidas (nunca lanza): un plan ya cerrado no cuenta como
  // «en votación».
  const closeAllDue = () => closeDueProposals(db, { all: true }, now());

  // Estadísticas e informes: todo se calcula aquí, en la zona del servidor; la app solo lo muestra y lo exporta.
  router.get('/stats', async (_req, res) => {
    await closeAllDue();
    res.json(await adminStats(db));
  });

  router.get('/stats/timeseries', async (req, res) => {
    const { range, fromDate, toDate, bucket } = timeseriesQuerySchema.parse(req.query);
    await closeAllDue();
    const body: Timeseries = { from: fromDate, to: toDate, bucket, points: await timeseries(db, range, bucket) };
    res.json(body);
  });

  router.get('/stats/popular-hours', async (req, res) => {
    const period = optionalRangeQuerySchema.parse(req.query);
    await closeAllDue();
    const body: PopularHours = {
      from: period?.fromDate ?? null,
      to: period?.toDate ?? null,
      hours: await popularHours(db, period?.range ?? null),
    };
    res.json(body);
  });

  router.get('/reports', async (req, res) => {
    const { range } = rangeQuerySchema.parse(req.query);
    await closeAllDue();
    res.json(await adminReport(db, range, now()));
  });

  router.get('/users', async (req, res) => {
    const { search, page, filter } = userListQuerySchema.parse(req.query);
    res.json(await users.list(search, page, filter));
  });

  router.get('/users/:id', async (req, res) => {
    res.json(await users.detail(req.params.id));
  });

  // Validación antes que existencia: un cuerpo inválido es 400 aunque la cuenta no exista.
  router.patch('/users/:id/status', async (req, res) => {
    const { status } = userStatusSchema.parse(req.body);
    await users.setStatus(actor(res), req.params.id, status);
    res.json(await users.detail(req.params.id));
  });

  router.patch('/users/:id/role', async (req, res) => {
    const { role } = userRoleSchema.parse(req.body);
    await users.setRole(actor(res), req.params.id, role);
    res.json(await users.detail(req.params.id));
  });

  router.get('/groups', async (req, res) => {
    const { search, page } = listQuerySchema.parse(req.query);
    res.json(await groups.list(search, page));
  });

  router.get('/groups/:id', async (req, res) => {
    await closeDueProposals(db, { groupId: req.params.id }, now());
    res.json(await groups.detail(req.params.id));
  });

  router.delete('/groups/:id', async (req, res) => {
    await groups.remove(actor(res), req.params.id);
    res.status(204).end();
  });

  // Moderación: cancelar la propuesta de cualquier grupo (D7). Cuerpo { reason } obligatorio (3-200 caracteres).
  // Antes se cierra su votación si venció (como al cancelar quien gestiona): el resultado no depende de si alguien la
  // consultó antes. Un plan que se confirma solo aquí se cancela igual (y queda con autoClosed false).
  router.post('/proposals/:id/cancel', async (req, res) => {
    const { reason } = cancelProposalSchema.parse(req.body ?? {});
    await closeProposalIfDue(db, req.params.id, now()).catch((error: unknown) => logCloseError(req.params.id, error, VOTING));
    res.json(await groups.cancelProposal(actor(res), req.params.id, reason));
  });

  router.get('/audit', async (req, res) => {
    const { page, action } = auditQuerySchema.parse(req.query);
    res.json(await audit.list(page, action));
  });

  return router;
}
