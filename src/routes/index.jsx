import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { bootstrapSession, selectAuthStatus } from '@/store/slices/authSlice';
import { HomePage } from '@/pages/Home';
import { AuthModal } from '@/components/auth';

/** Mantém a Home montada e renderiza os modais de autenticação via `Outlet`. */
function HomeWithModal() {
  return (
    <>
      <HomePage />
      <Outlet />
    </>
  );
}

/** `/conta` é protegida; sem sessão redireciona para o login e volta depois. */
function AccountModal() {
  const status = useSelector(selectAuthStatus);

  if (status === 'anonymous') {
    return <Navigate to="/login" state={{ from: { pathname: '/conta' } }} replace />;
  }

  return <AuthModal view="account" />;
}

/** Define as rotas dos modais e inicia a restauração de sessão uma única vez. */
export function AppRouter() {
  const dispatch = useDispatch();
  const started = useRef(false);

  /** Restaura a sessão a partir do cookie, sobrevivendo ao F5. */
  useEffect(() => {
    if (started.current) return;

    started.current = true;

    dispatch(bootstrapSession());
  }, [dispatch]);

  return (
    <Routes>
      <Route element={<HomeWithModal />}>
        <Route index element={null} />
        <Route path="login" element={<AuthModal view="login" />} />
        <Route path="register" element={<AuthModal view="register" />} />
        <Route path="forgot-password" element={<AuthModal view="forgot" />} />
        <Route path="reset-password" element={<AuthModal view="reset" />} />
        <Route path="conta" element={<AccountModal />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
