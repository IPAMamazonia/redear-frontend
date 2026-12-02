import { baseBackEnd } from './baseBackend';
import { ApiError, parseApiError, toApiError } from './apiError';
import {
  getAccessToken,
  getRefreshToken,
  getTokens,
  setTokens,
  clearTokens,
  hydrateTokensFromCookie,
  isAccessTokenExpired,
} from './authTokenStore';

const AUTH_BASE = `${baseBackEnd}/v1/auth`;
const REFRESH_LOCK = 'redear-auth-refresh';
const REFRESHABLE_CODES = new Set(['TOKEN_EXPIRED', 'INVALID_ACCESS_TOKEN']);
const CLEAR_SESSION_CODES = new Set(['UNAUTHORIZED', 'REFRESH_TOKEN_REUSE_DETECTED']);

/** Promise compartilhada por chamadas concorrentes (single-flight). */
let refreshPromise = null;

/** Monta URL absoluta para um caminho de `/v1/auth`. */
function buildUrl(path) {
  return `${AUTH_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Anexa Bearer e Content-Type ao `init` da requisição. */
function withAuth(init, token) {
  const headers = new Headers(init.headers ?? {});
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return { ...init, headers };
}

/** Executa fetch de auth e converte erro de rede em `ApiError`. */
async function request(path, init) {
  try {
    return await fetch(buildUrl(path), init);
  } catch (error) {
    throw toApiError(error);
  }
}

/** Chamadas públicas nunca recebem Bearer e nunca tentam refresh. */
export async function publicRequest(path, { method = 'GET', body, signal, headers } = {}) {
  const finalHeaders = new Headers(headers ?? {});
  const init = { method, signal, headers: finalHeaders };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    if (!finalHeaders.has('Content-Type')) finalHeaders.set('Content-Type', 'application/json');
  }

  const response = await request(path, init);
  if (!response.ok) throw await parseApiError(response);
  return response.json();
}

/** Serializa o refresh entre abas quando Web Locks está disponível. */
async function withRefreshLock(task) {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(REFRESH_LOCK, task);
  }
  return task();
}

/** Renova tokens, persiste a rotação e limpa sessão se o backend recusar. */
async function performRefresh() {
  const stored = getRefreshToken();
  if (!stored) return null;

  const response = await request('/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: stored }),
  });

  if (!response.ok) {
    // Qualquer falha de renovação encerra a sessão local, inclusive reuse.
    clearTokens();
    return null;
  }

  const tokens = await response.json();
  // Persistir o novo refresh antes de qualquer outra ação (rotação não é
  // considerada uma nova sessão para o bootstrap).
  setTokens(tokens, { rotation: true });
  return tokens;
}

/** Renova tokens uma única vez, mesmo com várias requisições 401 simultâneas. */
export function refreshTokens() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = withRefreshLock(async () => {
    const previousAccess = getAccessToken();
    // Outra aba pode ter rotacionado enquanto esperávamos o lock.
    hydrateTokensFromCookie();
    if (!getRefreshToken()) return null;

    // Se outra aba já renovou, reaproveita o access novo sem rotacionar de novo.
    const currentAccess = getAccessToken();
    if (currentAccess && currentAccess !== previousAccess && !isAccessTokenExpired()) {
      return getTokens();
    }

    try {
      return await performRefresh();
    } catch {
      clearTokens();
      return null;
    }
  }).finally(() => {
    /** Libera o single-flight para a próxima renovação. */
    refreshPromise = null;
  });

  return refreshPromise;
}

/**
 * Fetch para uma URL absoluta que preserva `AbortError`.
 *
 * Diferente de `request`, não converte cancelamento em `ApiError`: fluxos com
 * stream (como a exportação) dependem de `error.name === 'AbortError'`.
 */
async function requestUrl(url, init) {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw toApiError(error);
  }
}

/**
 * Núcleo do fetch autenticado: anexa Bearer, renova em 401 elegíveis e repete
 * uma vez. Recebe a URL já montada.
 */
async function sendAuthenticated(url, init, { retry = true } = {}) {
  const usedToken = getAccessToken();
  const first = await requestUrl(url, withAuth(init, usedToken));
  if (first.status !== 401 || !retry) return first;

  const error = await parseApiError(first).catch(() => new ApiError({ code: 'UNKNOWN', status: 401 }));

  // Sessão explicitamente inválida: limpa o estado local sem tentar refresh.
  if (CLEAR_SESSION_CODES.has(error.code)) {
    clearTokens();
    return first;
  }

  // Outra aba pode ter renovado enquanto esta requisição falhava: só repete.
  const currentToken = getAccessToken();
  if (currentToken && currentToken !== usedToken && !isAccessTokenExpired()) {
    return requestUrl(url, withAuth(init, currentToken));
  }
  if (!REFRESHABLE_CODES.has(error.code)) return first;

  const tokens = await refreshTokens();
  if (!tokens) return first;

  return requestUrl(url, withAuth(init, tokens.accessToken));
}

/** Fetch autenticado para caminhos de `/v1/auth`. */
export function authFetch(path, init = {}, options) {
  return sendAuthenticated(buildUrl(path), init, options);
}

/**
 * Fetch autenticado para uma URL absoluta (ex.: `/v1/sensor-readings/export`).
 * Aplica o mesmo Bearer, refresh e retry de `authFetch`.
 */
export function authFetchUrl(url, init = {}, options) {
  return sendAuthenticated(url, init, options);
}

/** Wrapper que já converte respostas não-OK em ApiError. */
export async function authRequest(path, init, options) {
  const response = await authFetch(path, init, options);
  if (!response.ok) throw await parseApiError(response);
  return response.json();
}
