const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

export const PASSWORD_MIN_BYTES = 8;
export const PASSWORD_MAX_BYTES = 72;

/** Tamanho em bytes UTF-8 (não caracteres), conforme contrato do backend. */
export function passwordBytes(value) {
  if (!encoder) return String(value ?? '').length;
  return encoder.encode(String(value ?? '')).length;
}

/** Valida força da senha pelo contrato: 8–72 bytes, sem trim. */
export function validatePassword(value) {
  const bytes = passwordBytes(value);
  if (bytes < PASSWORD_MIN_BYTES || bytes > PASSWORD_MAX_BYTES) return 'auth.validation.passwordBytes';
  return null;
}

/** Valida presença e formato básico do email. */
export function validateEmail(value) {
  const email = String(value ?? '').trim();
  if (!email) return 'auth.validation.emailRequired';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'auth.validation.invalidEmail';
  return null;
}

/** Exige nome não vazio (sem espaços nas pontas). */
export function validateName(value) {
  if (!String(value ?? '').trim()) return 'auth.validation.nameRequired';
  return null;
}

/** Confere se a confirmação de senha coincide com a senha. */
export function validateConfirm(password, confirm) {
  if (password !== confirm) return 'auth.validation.passwordMismatch';
  return null;
}
