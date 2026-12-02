import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authService } from '@/API/AuthService';
import {
  hydrateTokensFromCookie,
  setTokens as persistTokens,
  clearTokens,
  getAuthEpoch,
} from '@/API/authTokenStore';
import { normalizeAuthError, SESSION_INVALID_CODES } from '@/components/auth/utils/errors';

const initialTokens = hydrateTokensFromCookie();

const initialState = {
  tokens: initialTokens,
  user: null,
  status: initialTokens.accessToken || initialTokens.refreshToken ? 'restoring' : 'anonymous',
  error: null,
  submitError: null,
};

/** Restaura sessão via `/me`, ignorando respostas obsoletas e limpando sessões inválidas. */
export const bootstrapSession = createAsyncThunk(
  'auth/bootstrap',
  async (_, { rejectWithValue }) => {
    const tokens = hydrateTokensFromCookie();
    if (!tokens.accessToken && !tokens.refreshToken) return { anonymous: true };

    // Login/logout durante o /me tornam esta resposta obsoleta.
    const epoch = getAuthEpoch();

    try {
      const data = await authService.me();
      if (getAuthEpoch() !== epoch) return { stale: true };
      return { user: data.user };
    } catch (error) {
      if (getAuthEpoch() !== epoch) return { stale: true };
      const normalized = normalizeAuthError(error);
      if (SESSION_INVALID_CODES.has(normalized.code)) {
        clearTokens();
        return { anonymous: true };
      }
      return rejectWithValue(normalized);
    }
  }
);

/** Autentica, persiste tokens e publica o usuário no estado. */
export const login = createAsyncThunk(
  'auth/login',
  async ({ email, password, remember }, { dispatch, rejectWithValue }) => {
    try {
      const data = await authService.login({ email, password });
      persistTokens(data, { remember });
      dispatch(userReceived(data.user));
      return data.user;
    } catch (error) {
      return rejectWithValue(normalizeAuthError(error));
    }
  }
);

/** Registra usuário e normaliza erros para a UI. */
export const register = createAsyncThunk(
  'auth/register',
  async (payload, { rejectWithValue }) => {
    try {
      return await authService.register(payload);
    } catch (error) {
      return rejectWithValue(normalizeAuthError(error));
    }
  }
);

/** Solicita email de recuperação de senha. */
export const forgotPassword = createAsyncThunk(
  'auth/forgotPassword',
  async (email, { rejectWithValue }) => {
    try {
      return await authService.forgotPassword(email);
    } catch (error) {
      return rejectWithValue(normalizeAuthError(error));
    }
  }
);

/** Redefine a senha e descarta a sessão local (tokens são revogados no backend). */
export const resetPassword = createAsyncThunk(
  'auth/resetPassword',
  async ({ token, password }, { rejectWithValue }) => {
    try {
      const data = await authService.resetPassword({ token, password });
      // reset revoga todos os refresh tokens do usuário: descarta a sessão local.
      clearTokens();
      return data;
    } catch (error) {
      return rejectWithValue(normalizeAuthError(error));
    }
  }
);

/** Tenta revogar a sessão no backend e sempre limpa os tokens locais. */
export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    await authService.logout();
  } catch {
    // Falha de rede/401 não impede o logout local.
  } finally {
    // Sempre limpa local, mesmo em 401 ou erro de rede.
    clearTokens();
  }
  return true;
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** Espelha no Redux as mudanças de tokens feitas pelo authTokenStore. */
    credentialsChanged: (state, action) => {
      state.tokens = action.payload;
      if (action.payload?.accessToken || action.payload?.refreshToken) {
        if (state.status === 'anonymous') state.status = 'restoring';
      } else if (!action.payload?.refreshToken && !action.payload?.accessToken) {
        state.user = null;
        state.status = 'anonymous';
      }
    },
    /** Define o usuário autenticado (ou limpa quando recebe `null`). */
    userReceived: (state, action) => {
      state.user = action.payload ?? null;
      state.status = action.payload ? 'authenticated' : 'anonymous';
      state.error = null;
    },
    /** Zera usuário, tokens e status após logout/expiração. */
    sessionCleared: (state) => {
      state.user = null;
      state.tokens = {
        accessToken: null,
        refreshToken: null,
        expiresIn: null,
        expiresAt: null,
        remember: true,
      };
      state.status = 'anonymous';
      state.error = null;
    },
    /** Volta ao estado "restoring" para permitir nova tentativa. */
    bootstrapRetried: (state) => {
      state.status = 'restoring';
      state.error = null;
    },
    /** Limpa o último erro de submit. */
    clearSubmitError: (state) => {
      state.submitError = null;
    },
  },
  /** Reage às fases dos thunks de autenticação. */
  extraReducers: (builder) => {
    builder
      /** Limpa erro ao iniciar a restauração de sessão. */
      .addCase(bootstrapSession.pending, (state) => {
        state.error = null;
      })
      /** Aplica usuário restaurado ou encerra como anônimo. */
      .addCase(bootstrapSession.fulfilled, (state, action) => {
        if (action.payload?.stale) return;
        if (action.payload?.user) {
          state.user = action.payload.user;
          state.status = 'authenticated';
        } else {
          state.user = null;
          state.status = 'anonymous';
        }
      })
      /** Mantém usuário já carregado em erro de rede ou marca falha de bootstrap. */
      .addCase(bootstrapSession.rejected, (state, action) => {
        state.error = action.payload ?? normalizeAuthError(action.error);
        state.status = state.user ? 'authenticated' : 'error';
      })
      /** Limpa erro de submit ao tentar entrar. */
      .addCase(login.pending, (state) => {
        state.submitError = null;
      })
      /** Expõe erro de login para o formulário. */
      .addCase(login.rejected, (state, action) => {
        state.submitError = action.payload ?? normalizeAuthError(action.error);
      })
      /** Expõe erro de cadastro para o formulário. */
      .addCase(register.rejected, (state, action) => {
        state.submitError = action.payload ?? normalizeAuthError(action.error);
      })
      /** Expõe erro de recuperação para o formulário. */
      .addCase(forgotPassword.rejected, (state, action) => {
        state.submitError = action.payload ?? normalizeAuthError(action.error);
      })
      /** Expõe erro de redefinição para o formulário. */
      .addCase(resetPassword.rejected, (state, action) => {
        state.submitError = action.payload ?? normalizeAuthError(action.error);
      });
  },
});

export const {
  credentialsChanged,
  userReceived,
  sessionCleared,
  bootstrapRetried,
  clearSubmitError,
} = authSlice.actions;

/** Slice completo de autenticação. */
export const selectAuth = (state) => state.auth;
/** Usuário autenticado, ou `null`. */
export const selectUser = (state) => state.auth.user;
/** Status: `restoring`, `anonymous`, `authenticated` ou `error`. */
export const selectAuthStatus = (state) => state.auth.status;
/** Snapshot de tokens espelhado no Redux. */
export const selectTokens = (state) => state.auth.tokens;
/** Erro de bootstrap/validação de sessão. */
export const selectAuthError = (state) => state.auth.error;
/** Erro retornado pelos formulários de autenticação. */
export const selectSubmitError = (state) => state.auth.submitError;

export default authSlice.reducer;
