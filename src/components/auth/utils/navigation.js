const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password'];

/** Aceita apenas caminhos internos que não sejam telas de autenticação. */
function isSafeInternal(target, fallback) {
  if (!target.startsWith('/') || target.startsWith('//')) return fallback;
  if (AUTH_ROUTES.some((route) => target === route || target.startsWith(`${route}?`))) return fallback;
  return target;
}

/** Extrai um destino interno seguro de `location.state.from`. */
export function safeRedirect(from, fallback = '/') {
  if (!from) return fallback;
  if (typeof from === 'string') return isSafeInternal(from, fallback);
  if (typeof from.pathname === 'string') {
    const target = `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
    return isSafeInternal(target, fallback);
  }
  return fallback;
}

/** Converte o local atual em `from` para preservar após login. */
export function toLocationState(location) {
  return {
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
  };
}
