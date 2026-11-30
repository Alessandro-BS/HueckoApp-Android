import { inviteQrValue, parseInviteQr } from '../inviteQr';

it('inviteQrValue: enlace hueckoapp://unirse/CÓDIGO', () => {
  expect(inviteQrValue('PROY2026')).toBe('hueckoapp://unirse/PROY2026');
});

it('parseInviteQr acepta el enlace de HueckoApp y el código solo, sin distinguir mayúsculas ni espacios', () => {
  expect(parseInviteQr('hueckoapp://unirse/PROY2026')).toBe('PROY2026');
  expect(parseInviteQr('  HUECKOAPP://UNIRSE/proy2026 ')).toBe('PROY2026');
  expect(parseInviteQr('abcd2345')).toBe('ABCD2345');
  // Códigos de la semilla y cortos: el backend acepta de 1 a 32 caracteres.
  expect(parseInviteQr('HUECKO123')).toBe('HUECKO123');
  expect(parseInviteQr('hueckoapp://unirse/AB1')).toBe('AB1');
});

it('parseInviteQr rechaza lo que no es una invitación', () => {
  expect(parseInviteQr('https://example.com')).toBeNull();
  expect(parseInviteQr('hueckoapp://otra/PROY2026')).toBeNull();
  expect(parseInviteQr('HOLA')).toBeNull(); // texto suelto demasiado corto para ser un código
  expect(parseInviteQr('hueckoapp://unirse/' + 'A'.repeat(33))).toBeNull();
  expect(parseInviteQr('PROY-026')).toBeNull();
  expect(parseInviteQr('hueckoapp://unirse/')).toBeNull();
  expect(parseInviteQr('')).toBeNull();
});
