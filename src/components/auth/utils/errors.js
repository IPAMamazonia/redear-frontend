import { ApiError } from '@/API/apiError';

/** Códigos de autenticação considerados "sessão inválida" no bootstrap. */
export const SESSION_INVALID_CODES = new Set([
  'UNAUTHORIZED',
  'INVALID_ACCESS_TOKEN',
  'TOKEN_EXPIRED',
  'INVALID_REFRESH_TOKEN',
  'EXPIRED_REFRESH_TOKEN',
  'REFRESH_TOKEN_REUSE_DETECTED',
]);

/** Normaliza qualquer erro para o formato usado pelas telas. */
export function normalizeAuthError(error) {
  if (error instanceof ApiError) {
    return {
      code: error.code,
      message: error.message,
      status: error.status,
      details: error.details,
      retryAfter: error.retryAfter,
      field: typeof error.details?.field === 'string' ? error.details.field : null,
    };
  }

  return {
    code: error?.code ?? 'NETWORK_ERROR',
    message: error?.message ?? '',
    status: error?.status ?? 0,
    details: error?.details ?? null,
    retryAfter: error?.retryAfter ?? null,
    field: null,
  };
}

/** Converte `error.code` em chave i18n (`auth.errors.*`). */
export function authErrorKey(code) {
  const known = new Set([
    'INVALID_BODY',
    'WEAK_PASSWORD',
    'EMAIL_ALREADY_EXISTS',
    'INVALID_CREDENTIALS',
    'UNAUTHORIZED',
    'INVALID_ACCESS_TOKEN',
    'TOKEN_EXPIRED',
    'INVALID_REFRESH_TOKEN',
    'EXPIRED_REFRESH_TOKEN',
    'REFRESH_TOKEN_REUSE_DETECTED',
    'INVALID_OR_EXPIRED_TOKEN',
    'RATE_LIMITED',
    'INTERNAL_ERROR',
    'INVALID_JSON',
    'NETWORK_ERROR',
  ]);
  return `auth.errors.${known.has(code) ? code : 'UNKNOWN'}`;
}
