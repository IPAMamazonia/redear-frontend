import { configureStore } from '@reduxjs/toolkit';
import uiReducer from './slices/uiSlice';
import sensorsReducer from './slices/sensorsSlice';
import readingsReducer from './slices/readingsSlice';
import authReducer, { bootstrapSession, credentialsChanged } from './slices/authSlice';
import { subscribeTokens, subscribeRemoteTokens } from '@/API/authTokenStore';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    sensors: sensorsReducer,
    readings: readingsReducer,
    auth: authReducer,
  },
});

/** Mantém o slice auth espelhando o token store (login, rotação e limpeza). */
subscribeTokens((tokens) => {
  store.dispatch(credentialsChanged(tokens));
});

/** Em outra aba, refaz `/me` apenas em login/logout explícitos, não em rotação. */
subscribeRemoteTokens((tokens, reason) => {
  if (reason === 'session' && (tokens.accessToken || tokens.refreshToken)) {
    store.dispatch(bootstrapSession());
  }
});
