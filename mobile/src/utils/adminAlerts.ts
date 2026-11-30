import type { AdminStats } from '@hueckoapp/shared';

export type AdminAlert = { level: 'warning' | 'info' | 'ok'; text: string };

// Umbrales del resumen de Administración. Con pocos datos un % no dice nada, así que hace falta un mínimo.
const AI_MIN_CALLS = 10;
const AI_MIN_SUCCESS = 80;
const CANCEL_MIN_PROPOSALS = 5;
const CANCEL_MAX_SHARE = 30;

/**
 * Los avisos del resumen, calculados con las cifras de GET /admin/stats: primero lo que conviene revisar
 * (warning), luego lo informativo; si no hay nada, un único «todo en orden».
 */
export function adminAlerts(stats: AdminStats): AdminAlert[] {
  const warnings: AdminAlert[] = [];
  const infos: AdminAlert[] = [];

  const { calls, successRate } = stats.ai;
  if (calls >= AI_MIN_CALLS && successRate !== null && successRate < AI_MIN_SUCCESS) {
    warnings.push({ level: 'warning', text: `La IA solo respondió bien el ${successRate} % de las veces (${calls} llamadas).` });
  }

  const totalProposals = Object.values(stats.proposals).reduce((sum, n) => sum + n, 0);
  const cancelled = stats.proposals.CANCELADO;
  const share = totalProposals > 0 ? Math.round((cancelled * 100) / totalProposals) : 0;
  if (totalProposals >= CANCEL_MIN_PROPOSALS && share >= CANCEL_MAX_SHARE) {
    warnings.push({ level: 'warning', text: `El ${share} % de las propuestas se cancelaron (${cancelled} de ${totalProposals}).` });
  }

  const { suspended, admins } = stats.users;
  if (suspended > 0) {
    const accounts = suspended === 1 ? '1 cuenta suspendida' : `${suspended} cuentas suspendidas`;
    infos.push({ level: 'info', text: `${accounts}: revisa si alguna debe volver.` });
  }
  if (admins === 1) infos.push({ level: 'info', text: 'Solo hay 1 administrador: nombra otro por si pierde el acceso.' });

  const all = [...warnings, ...infos];
  return all.length > 0 ? all : [{ level: 'ok', text: 'Todo en orden: nada que revisar.' }];
}
