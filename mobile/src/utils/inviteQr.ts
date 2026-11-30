// QR de invitación a un grupo. Lleva un enlace propio (hueckoapp://unirse/CÓDIGO) para que no se confunda con otros QR;
// al leer también se acepta el código solo, por si alguien lo genera aparte.
const PREFIX = 'hueckoapp://unirse/';
// El backend genera 8 símbolos (groups/invite-code.ts) pero al unirse no exige el alfabeto: con el enlace propio se
// acepta cualquier código alfanumérico razonable; un texto suelto solo si parece un código (8 caracteres).
const LINK_CODE_RE = /^[A-Z0-9]{4,32}$/;
const BARE_CODE_RE = /^[A-Z0-9]{8}$/;

export const inviteQrValue = (code: string) => `${PREFIX}${code}`;

/** El código de invitación que contiene un QR, o null si no es una invitación de HueckoApp. */
export function parseInviteQr(data: string): string | null {
  const text = data.trim();
  const isLink = text.toLowerCase().startsWith(PREFIX);
  const code = (isLink ? text.slice(PREFIX.length) : text).toUpperCase();
  return (isLink ? LINK_CODE_RE : BARE_CODE_RE).test(code) ? code : null;
}
