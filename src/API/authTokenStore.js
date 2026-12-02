/**
 * Persistência de tokens de autenticação.
 *
 * Decisão: tokens ficam no Redux (fonte reativa para UI/guards) e também em
 * cookies para sobreviver a F5. Cookies JS não são httpOnly; o backend já
 * entrega tokens em JSON, então o risco é equivalente ao storage local.
 *
 * O store em memória permite acesso síncrono pela camada HTTP sem depender do
 * Redux, evitando ciclos e facilitando single-flight.
 */

const COOKIE_NAME = 'redear.auth';
const MAX_AGE_DAYS = 30;

let memory = {
  accessToken: null,
  refreshToken: null,
  expiresIn: null,
  expiresAt: null,
  remember: true,
};

// Muda apenas em login/logout explícitos (não em rotação de refresh), para que
// o bootstrap ignore respostas de uma sessão que já foi substituída.
let epoch = 0;

const listeners = new Set();
const remoteListeners = new Set();
const CHANNEL_NAME = 'redear.auth';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
let applyingRemote = false;

/** Notifica listeners locais e outras abas sobre mudança de tokens. */
function notify(reason = 'update') {
  if (applyingRemote) return;
  const snapshot = getTokens();
  listeners.forEach((fn) => fn(snapshot));
  channel?.postMessage({ type: 'tokens', reason, at: Date.now() });
}

if (channel) {
  /** Sincroniza tokens recebidos de outra aba via BroadcastChannel. */
  channel.onmessage = (event) => {
    if (event?.data?.type !== 'tokens') return;
    applyingRemote = true;
    try {
      const stored = readCookie(COOKIE_NAME);
      if (!stored) {
        memory = { accessToken: null, refreshToken: null, expiresIn: null, expiresAt: null, remember: true };
      } else {
        hydrateTokensFromCookie();
      }
      // Login/logout em outra aba invalidam bootstraps em andamento aqui.
      if (event.data.reason !== 'rotation') epoch += 1;
      const snapshot = getTokens();
      listeners.forEach((fn) => fn(snapshot));
      remoteListeners.forEach((fn) => fn(snapshot, event.data.reason));
    } finally {
      applyingRemote = false;
    }
  };
}

/** Assina mudanças vindas de outras abas (não dispara na aba local). */
export function subscribeRemoteTokens(fn) {
  remoteListeners.add(fn);
  return () => remoteListeners.delete(fn);
}

/** Lê e desserializa cookie JSON; retorna `null` se ausente/inválido. */
function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      try {
        return JSON.parse(decodeURIComponent(part.slice(prefix.length)));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Persiste valor JSON em cookie; usa sessão ou max-age conforme `remember`. */
function writeCookie(name, value, { remember = true } = {}) {
  if (typeof document === 'undefined') return;
  const encoded = encodeURIComponent(JSON.stringify(value));
  const attrs = [`path=/`, `SameSite=Lax`];
  if (remember) attrs.push(`max-age=${MAX_AGE_DAYS * 24 * 60 * 60}`);
  // session cookie quando remember=false: sem max-age/expires
  if (window.location?.protocol === 'https:') attrs.push('Secure');
  document.cookie = `${name}=${encoded}; ${attrs.join('; ')}`;
}

/** Remove o cookie de autenticação. */
function deleteCookie(name) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

/** Retorna cópia do snapshot atual de tokens. */
export function getTokens() {
  return { ...memory };
}

/** Retorna o access token atual. */
export function getAccessToken() {
  return memory.accessToken;
}

/** Retorna o refresh token atual. */
export function getRefreshToken() {
  return memory.refreshToken;
}

/** Indica se há algum token que permita restaurar sessão. */
export function hasSession() {
  return Boolean(memory.refreshToken || memory.accessToken);
}

/** Identificador da sessão explícita atual (login/logout), não da rotação. */
export function getAuthEpoch() {
  return epoch;
}

/** Access token vencido (ou prestes a vencer). */
export function isAccessTokenExpired(skewMs = 5000) {
  if (!memory.accessToken) return true;
  if (!memory.expiresAt) return false;
  return Date.now() >= memory.expiresAt - skewMs;
}

/** Assina mudanças locais de tokens e retorna função de cleanup. */
export function subscribeTokens(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Atualiza tokens em memória/cookie e notifica; `rotation` preserva epoch. */
export function setTokens(tokens, { remember = memory.remember, rotation = false } = {}) {
  if (!rotation) epoch += 1;
  const expiresIn = Number(tokens?.expiresIn) || 900;
  memory = {
    accessToken: tokens?.accessToken ?? null,
    refreshToken: tokens?.refreshToken ?? null,
    expiresIn,
    expiresAt: tokens?.accessToken ? Date.now() + expiresIn * 1000 : null,
    remember: Boolean(remember),
  };
  if (memory.accessToken || memory.refreshToken) {
    writeCookie(COOKIE_NAME, memory, { remember: memory.remember });
  } else {
    deleteCookie(COOKIE_NAME);
  }
  notify(rotation ? 'rotation' : 'session');
  return getTokens();
}

/** Limpa tokens locais e notifica logout/encerramento. */
export function clearTokens() {
  epoch += 1;
  memory = { accessToken: null, refreshToken: null, expiresIn: null, expiresAt: null, remember: true };
  deleteCookie(COOKIE_NAME);
  notify('clear');
}

/** Hidrata memória a partir do cookie após reload/inicialização. */
export function hydrateTokensFromCookie() {
  const stored = readCookie(COOKIE_NAME);
  if (!stored || typeof stored !== 'object') return getTokens();
  memory = {
    accessToken: stored.accessToken ?? null,
    refreshToken: stored.refreshToken ?? null,
    expiresIn: stored.expiresIn ?? null,
    expiresAt: stored.expiresAt ?? null,
    remember: stored.remember !== false,
  };
  return getTokens();
}
