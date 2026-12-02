import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  bootstrapRetried,
  bootstrapSession,
  selectAuthError,
  selectAuthStatus,
  selectUser,
} from '@/store/slices/authSlice';
import { useTranslation } from '@/i18n';
import { authErrorKey } from '../utils/errors';

/**
 * Conteúdo da conta exibido em modal.
 *
 * Enquanto a sessão é restaurada mostra loading e, se a validação falhar,
 * oferece nova tentativa. A proteção da rota fica em `AccountModal`.
 */
export function AccountView() {
  const { t, getLocale } = useTranslation();
  const dispatch = useDispatch();
  const status = useSelector(selectAuthStatus);
  const user = useSelector(selectUser);
  const error = useSelector(selectAuthError);

  /** Reinicia a validação da sessão após falha no bootstrap. */
  const handleRetry = () => {
    dispatch(bootstrapRetried());
    dispatch(bootstrapSession());
  };

  if (status === 'restoring') {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-text-light">
        <i className="fas fa-circle-notch fa-spin text-2xl text-verde-marca" aria-hidden="true" />
        <p className="text-sm m-0">{t('auth.session.loading')}</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <p className="text-text-dark m-0">{t('auth.session.error')}</p>
        <button
          type="button"
          onClick={handleRetry}
          className="px-6 py-2.5 bg-verde-marca text-white rounded-[10px] text-sm font-semibold border-none cursor-pointer hover:brightness-95"
        >
          {t('common.retry')}
        </button>
        {error?.code && <p className="text-xs text-text-light m-0">{t(authErrorKey(error.code))}</p>}
      </div>
    );
  }

  if (!user) return null;

  const createdAt = user.created_at ?? user.createdAt;

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-x-4 gap-y-3 m-0">
        <dt className="text-sm font-semibold text-text-light">{t('auth.fields.name')}</dt>
        <dd className="text-sm text-text-dark m-0">{user.name}</dd>
        <dt className="text-sm font-semibold text-text-light">{t('auth.fields.email')}</dt>
        <dd className="text-sm text-text-dark m-0 break-all">{user.email}</dd>
        <dt className="text-sm font-semibold text-text-light">{t('auth.account.since')}</dt>
        <dd className="text-sm text-text-dark m-0">
          {createdAt ? new Date(createdAt).toLocaleDateString(getLocale()) : '—'}
        </dd>
      </dl>

      <p className="text-sm text-center text-text-light m-0">
        <Link to="/" className="font-semibold text-verde-marca hover:text-verde-escuro no-underline">
          {t('auth.account.backHome')}
        </Link>
      </p>
    </div>
  );
}
