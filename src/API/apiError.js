/**
 * Erro estruturado da API.
 *
 * Normaliza o envelope `{ error: { code, message, details, timestamp } }`
 * para que a UI mapeie `code` → chave i18n, sem exibir mensagem crua do backend.
 */
export class ApiError extends Error {
  /** Cria erro padronizado com code, status e metadados opcionais. */
  constructor({
    code = 'UNKNOWN',
    message = '',
    status = 0,
    details = null,
    timestamp = null,
    retryAfter = null,
  } = {}) {
    super(message || code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.timestamp = timestamp;
    this.retryAfter = retryAfter;
  }

  /** Indica falha de rede (sem resposta HTTP). */
  get isNetwork() {
    return this.code === 'NETWORK_ERROR';
  }

  /** Indica resposta 429 ou código RATE_LIMITED. */
  get isRateLimited() {
    return this.status === 429 || this.code === 'RATE_LIMITED';
  }
}

/** Converte `Retry-After` (segundos ou data) em segundos; ignora valores passados. */
export function parseRetryAfter(value) {
  if (!value) return null;

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;

  const date = Date.parse(value);
  if (Number.isNaN(date)) return null;
  
  const delta = Math.ceil((date - Date.now()) / 1000);
  return delta > 0 ? delta : null;
}

/** Lê o envelope de erro da resposta e devolve `ApiError` com `Retry-After`. */
export async function parseApiError(response) {
  let body = null;

  const retryAfter = parseRetryAfter(response.headers?.get?.('Retry-After'));

  try {
    body = await response.clone().json();
  } catch {
    // resposta não-JSON
  }

  const err = body?.error ?? {};
  return new ApiError({
    code: err.code ?? (response.status === 429 ? 'RATE_LIMITED' : 'UNKNOWN'),
    message: err.message ?? '',
    status: response.status,
    details: err.details ?? null,
    timestamp: err.timestamp ?? null,
    retryAfter,
  });
}

/** Normaliza erros de fetch/AbortError para `ApiError` com código de fallback. */
export function toApiError(error, fallbackCode = 'NETWORK_ERROR') {
  if (error instanceof ApiError) return error;

  if (error?.name === 'AbortError') {
    return new ApiError({ code: 'ABORTED', message: error.message, status: 0 });
  }

  return new ApiError({ code: fallbackCode, message: error?.message ?? '', status: 0 });
}
