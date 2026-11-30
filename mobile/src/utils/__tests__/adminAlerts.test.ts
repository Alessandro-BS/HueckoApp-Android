import { makeAiUsage, makeStats } from '../../testing/adminFixtures';
import { adminAlerts } from '../adminAlerts';

const texts = (stats = makeStats()) => adminAlerts(stats).map((a) => `${a.level}: ${a.text}`);

it('sin nada raro: un único aviso de que todo está en orden', () => {
  const stats = makeStats({
    users: { total: 10, active: 10, suspended: 0, admins: 2, activeAdmins: 2 },
    proposals: { PROPUESTO: 3, CONFIRMADO: 5, EN_RECOORDINACION: 0, CANCELADO: 1 },
    ai: { ...makeAiUsage(), calls: 20, ok: 19, successRate: 95 },
  });
  expect(texts(stats)).toEqual(['ok: Todo en orden: nada que revisar.']);
});

it('la IA falla mucho (con suficientes llamadas para fiarse del %)', () => {
  const stats = makeStats({ ai: { ...makeAiUsage(), calls: 20, ok: 12, successRate: 60 } });
  expect(texts(stats)).toContain('warning: La IA solo respondió bien el 60 % de las veces (20 llamadas).');
  // Con pocas llamadas no avisa: 3 de 4 no es una tendencia.
  expect(texts(makeStats()).some((t) => t.includes('La IA'))).toBe(false);
});

it('muchas propuestas canceladas', () => {
  const stats = makeStats({ proposals: { PROPUESTO: 1, CONFIRMADO: 2, EN_RECOORDINACION: 0, CANCELADO: 3 } });
  expect(texts(stats)).toContain('warning: El 50 % de las propuestas se cancelaron (3 de 6).');
  // Con menos de 5 propuestas no avisa.
  expect(texts(makeStats()).some((t) => t.includes('cancelaron'))).toBe(false);
});

it('cuentas suspendidas y un único administrador', () => {
  const list = texts(makeStats({ users: { total: 4, active: 2, suspended: 2, admins: 1, activeAdmins: 1 } }));
  expect(list).toContain('info: 2 cuentas suspendidas: revisa si alguna debe volver.');
  expect(list).toContain('info: Solo hay 1 administrador activo: nombra otro por si pierde el acceso.');
  expect(texts(makeStats({ users: { total: 4, active: 3, suspended: 1, admins: 2, activeAdmins: 2 } }))).toContain(
    'info: 1 cuenta suspendida: revisa si alguna debe volver.',
  );
});

it('los avisos importantes van primero', () => {
  const stats = makeStats({
    users: { total: 4, active: 3, suspended: 1, admins: 1, activeAdmins: 1 },
    ai: { ...makeAiUsage(), calls: 10, ok: 5, successRate: 50 },
  });
  expect(adminAlerts(stats).map((a) => a.level)).toEqual(['warning', 'info', 'info']);
});

it('cuenta solo los administradores activos: uno activo y otro suspendido también avisa', () => {
  const list = texts(makeStats({ users: { total: 5, active: 4, suspended: 1, admins: 2, activeAdmins: 1 } }));
  expect(list).toContain('info: Solo hay 1 administrador activo: nombra otro por si pierde el acceso.');
});

it('los umbrales usan las cifras exactas, no el % redondeado', () => {
  // 79,6 % de éxito (se redondearía a 80): sí avisa.
  const ai = texts(makeStats({ ai: { ...makeAiUsage(), calls: 1000, ok: 796, successRate: 80 } }));
  expect(ai.some((t) => t.startsWith('warning: La IA'))).toBe(true);
  // 29,6 % canceladas (se redondearía a 30): no avisa.
  const proposals = texts(makeStats({ proposals: { PROPUESTO: 0, CONFIRMADO: 495, EN_RECOORDINACION: 9, CANCELADO: 212 } }));
  expect(proposals.some((t) => t.includes('cancelaron'))).toBe(false);
});
