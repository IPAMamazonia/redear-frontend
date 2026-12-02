import { getAccessToken, getRefreshToken, isAccessTokenExpired } from './authTokenStore';
import { authRequest, authFetch, publicRequest, refreshTokens } from './authFetch';
import { ApiError, parseApiError } from './apiError';

/** Fachada das rotas `/v1/auth` usadas pelas telas e pelo slice. */
class AuthService {
  /** Registra novo usuário. */
  register(payload) {
    return publicRequest('/register', { method: 'POST', body: payload });
  }

  /** Autentica usuário e retorna tokens + perfil. */
  login(payload) {
    return publicRequest('/login', { method: 'POST', body: payload });
  }

  /** Busca perfil do usuário autenticado. */
  me() {
    return authRequest('/me');
  }

  /** Revoga refresh token no backend, renovando access se necessário. */
  async logout() {
    // Garante access válido e refresh atual (pode ter rotacionado) antes de revogar.
    if (getRefreshToken() && (!getAccessToken() || isAccessTokenExpired())) {
      await refreshTokens();
    }

    const refreshToken = getRefreshToken();

    if (!refreshToken || !getAccessToken()) {
      // Sem refresh não há sessão específica para revogar; evita revogar todas.
      return { message: 'Logged out locally' };
    }

    /** Envia logout para revogar o refresh token informado. */
    const send = (token) =>
      authFetch(
        '/logout',
        {
          method: 'POST',
          body: JSON.stringify({ refreshToken: token }),
        },
        { retry: false }
      );

    let response = await send(refreshToken);

    // Access pode ter sido invalidado antes de expirar: renova e tenta de novo
    // com o refresh rotacionado, sem repetir indefinidamente.
    if (response.status === 401) {
      const tokens = await refreshTokens();
      const nextRefresh = getRefreshToken();
      if (tokens && nextRefresh) response = await send(nextRefresh);
    }

    if (!response.ok) {
      // logout falhando não impede a limpeza local; o chamador trata no finally.
      throw await parseApiError(response);
    }
    return response.json();
  }

  /** Solicita email de recuperação de senha. */
  forgotPassword(email) {
    return publicRequest('/forgot-password', { method: 'POST', body: { email } });
  }

  /** Redefine senha usando token de recuperação. */
  resetPassword({ token, password }) {
    return publicRequest('/reset-password', { method: 'POST', body: { token, password } });
  }
}

export const authService = new AuthService();
export { AuthService, ApiError };
