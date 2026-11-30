// QR de invitación a un grupo. Lleva un enlace propio (hueckoapp://unirse/CÓDIGO) para que no se confunda con otros QR;
// al leer también se acepta el código solo, por si alguien lo genera aparte.
const PREFIX = 'hueckoapp://unirse/';
// El backend genera 8 símbolos (groups/invite-code.ts), pero al unirse acepta de 1 a 32 (la semilla usa PROY2026 y
// HUECKO123). Con el enlace propio vale cualquiera de esos; un texto suelto solo si parece un código (6 a 12
// letras y números), para no tomar por invitación cualquier palabra de otro QR.
const LINK_CODE_RE = /^[A-Z0-9]{1,32}$/;
const BARE_CODE_RE = /^[A-Z0-9]{6,12}$/;

export const inviteQrValue = (code: string) => `${PREFIX}${code}`;

/** El código de invitación que contiene un QR, o null si no es una invitación de HueckoApp. */
export function parseInviteQr(data: string): string | null {
  const text = data.trim();
  const isLink = text.toLowerCase().startsWith(PREFIX);
  const code = (isLink ? text.slice(PREFIX.length) : text).toUpperCase();
  return (isLink ? LINK_CODE_RE : BARE_CODE_RE).test(code) ? code : null;
}
