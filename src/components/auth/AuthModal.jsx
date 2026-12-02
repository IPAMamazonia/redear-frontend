import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectAuthStatus } from '@/store/slices/authSlice';
import { useTranslation } from '@/i18n';
import { GlassCard } from '@/components/glass-card';
import { LoginView } from './views/LoginView';
import { RegisterView } from './views/RegisterView';
import { ForgotPasswordView } from './views/ForgotPasswordView';
import { ResetPasswordView } from './views/ResetPasswordView';
import { AccountView } from './views/AccountView';
import { safeRedirect } from './utils/navigation';
import logo from '@/assets/png/Logo RedeAR - IPAM vetores-01.png';

const VIEWS = {
  login: { title: 'auth.login.title', subtitle: 'auth.login.subtitle', Component: LoginView },
  register: { title: 'auth.register.title', subtitle: 'auth.register.subtitle', Component: RegisterView },
  forgot: { title: 'auth.forgot.title', subtitle: 'auth.forgot.subtitle', Component: ForgotPasswordView },
  reset: { title: 'auth.reset.title', subtitle: 'auth.reset.subtitle', Component: ResetPasswordView },
  account: { title: 'auth.account.title', subtitle: 'auth.account.subtitle', Component: AccountView },
};

// Apenas telas de entrada saem sozinhas quando a sessão já está autenticada.
const ENTRY_VIEWS = new Set(['login', 'register', 'forgot']);

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Modal compartilhado pelas telas de login, cadastro, recuperação e conta. */
export function AuthModal({ view = 'login' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const status = useSelector(selectAuthStatus);
  const dialogRef = useRef(null);
  const previousFocus = useRef(null);
  const config = VIEWS[view] ?? VIEWS.login;
  const View = config.Component;

  /** Fecha o modal voltando para a Home. */
  const close = useCallback(() => {
    navigate('/', { replace: true });
  }, [navigate]);

  /** Usuário autenticado sai das telas de entrada, preservando o destino original. */
  useEffect(() => {
    if (status === 'authenticated' && ENTRY_VIEWS.has(view)) {
      navigate(safeRedirect(location.state?.from), { replace: true });
    }
  }, [status, view, location.state, navigate]);

  /** Prende o foco no modal, trata Escape/Tab e trava o scroll do body. */
  useEffect(() => {
    previousFocus.current = document.activeElement;
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const node = dialogRef.current;
    // Prioriza o primeiro campo do formulário; o botão de fechar vem depois no Tab.
    const first =
      node?.querySelector(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled])'
      ) ?? node?.querySelector(FOCUSABLE);
    first?.focus();

    /** Escape fecha; Tab circula entre os elementos focáveis. */
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab' || !node) return;

      const focusable = Array.from(node.querySelectorAll(FOCUSABLE)).filter(
        (element) => element.offsetParent !== null
      );
      if (!focusable.length) return;

      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    /** Restaura scroll e foco ao desmontar o modal. */
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = bodyOverflow;
      if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus();
    };
  }, [close, view]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-dark/60 backdrop-blur-sm"
        onClick={close}
        aria-hidden="true"
      />

      <GlassCard className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto p-6 sm:p-8">
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
          <button
            type="button"
            onClick={close}
            aria-label={t('auth.close')}
            className="absolute right-3 top-3 w-9 h-9 rounded-full border border-black/10 bg-white/70 text-text-dark text-xl leading-none cursor-pointer hover:bg-white transition-colors"
          >
            <span aria-hidden="true">&times;</span>
          </button>

          <div className="flex flex-col items-center text-center gap-1 mb-6 pr-8">
            <img src={logo} alt="Logo RedeAR" className="w-[150px] mb-2" />
            <h2 id="auth-modal-title" className="text-2xl font-extrabold text-text-dark tracking-tight m-0">
              {t(config.title)}
            </h2>
            <p className="text-sm text-text-light m-0">{t(config.subtitle)}</p>
          </div>

          <View />
        </div>
      </GlassCard>
    </div>
  );
}
