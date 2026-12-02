import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout, selectAuthStatus, selectUser } from '@/store/slices/authSlice';
import { useClickOutside } from '@/hooks/useClickOutside';
import { useTranslation } from '@/i18n';

/** Ações de autenticação na navbar: login/cadastro ou menu da conta. */
export function AuthNavActions({ onNavigate }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const status = useSelector(selectAuthStatus);
  const user = useSelector(selectUser);
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  /** Fecha o menu da conta. */
  const closeMenu = () => setOpen(false);

  useClickOutside(menuRef, closeMenu, open);

  /** Fecha o menu, encerra a sessão e volta ao login. */
  const handleLogout = async () => {
    closeMenu();
    await dispatch(logout());
    navigate('/login', { replace: true });
    onNavigate?.();
  };

  /** Abre/fecha o menu da conta. */
  const toggleMenu = () => setOpen((value) => !value);

  /** Fecha o menu antes de navegar para a conta. */
  const handleAccountClick = () => {
    closeMenu();
    onNavigate?.();
  };

  if (status === 'restoring') {
    return (
      <span className="inline-flex items-center gap-2 text-sm text-text-light">
        <i className="fas fa-circle-notch fa-spin" aria-hidden="true" />
        {t('auth.session.shortLoading')}
      </span>
    );
  }

  if (status !== 'authenticated' || !user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          to="/login"
          state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}
          onClick={onNavigate}
          className="px-4 py-2 rounded-[10px] text-sm font-semibold text-text-dark no-underline hover:text-laranja transition-colors"
        >
          {t('auth.nav.login')}
        </Link>
        <Link
          to="/register"
          state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}
          onClick={onNavigate}
          className="inline-flex md:hidden xl:inline-flex px-4 py-2 rounded-[10px] text-sm font-semibold text-white bg-verde-marca no-underline hover:brightness-95 transition-all"
        >
          {t('auth.nav.register')}
        </Link>
      </div>
    );
  }

  const initial = user.name?.trim()?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase() || '?';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={toggleMenu}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 px-2 py-1.5 rounded-[10px] border border-black/10 bg-white/60 cursor-pointer hover:bg-white transition-colors"
      >
        <span className="w-8 h-8 rounded-full bg-verde-marca text-white text-sm font-bold flex items-center justify-center">
          {initial}
        </span>
        <span className="hidden sm:block max-w-[120px] truncate text-sm font-semibold text-text-dark">{user.name}</span>
        <i className={`fas fa-chevron-${open ? 'up' : 'down'} text-[10px] text-text-light`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] w-64 rounded-[10px] border border-black/10 bg-white shadow-hover p-2 z-[60]"
        >
          <div className="px-3 py-2 border-b border-black/5 mb-1">
            <p className="text-sm font-semibold text-text-dark m-0 truncate">{user.name}</p>
            <p className="text-xs text-text-light m-0 truncate">{user.email}</p>
          </div>
          <Link
            to="/conta"
            role="menuitem"
            onClick={handleAccountClick}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-text-dark no-underline hover:bg-black/5 transition-colors"
          >
            <i className="fas fa-user mr-2" aria-hidden="true" />
            {t('auth.nav.account')}
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-red-600 bg-transparent border-none cursor-pointer hover:bg-red-50 transition-colors"
          >
            <i className="fas fa-sign-out-alt mr-2" aria-hidden="true" />
            {t('auth.nav.logout')}
          </button>
        </div>
      )}
    </div>
  );
}
