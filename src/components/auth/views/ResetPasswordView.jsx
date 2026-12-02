import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { resetPassword } from '@/store/slices/authSlice';
import { useForm } from '@/hooks/useForm';
import { useInterval } from '@/hooks/useInterval';
import { useTranslation } from '@/i18n';
import { PasswordInput } from '../PasswordInput';
import { AuthAlert } from '../AuthAlert';
import { AuthSubmitButton } from '../AuthSubmitButton';
import { authErrorKey } from '../utils/errors';
import { validateConfirm, validatePassword } from '../utils/validation';

/** Formulário de nova senha usando o token da query string. */
export function ResetPasswordView() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  /** Lê o token de recuperação da URL. */
  const token = useMemo(() => searchParams.get('token') ?? '', [searchParams]);
  const { values, handleChange } = useForm({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  /** Decrementa o contador de espera do rate limit a cada segundo. */
  useInterval(
    () => setCooldown((seconds) => Math.max(0, seconds - 1)),
    cooldown > 0 ? 1000 : null
  );

  const invalidToken = !token || submitError?.code === 'INVALID_OR_EXPIRED_TOKEN';

  /** Valida a nova senha, redefine e volta ao login com aviso. */
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!token) return;

    const nextErrors = {
      password: validatePassword(values.password),
      confirm: validateConfirm(values.password, values.confirm),
    };
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    try {
      await dispatch(resetPassword({ token, password: values.password })).unwrap();
      navigate('/login', {
        replace: true,
        state: { ...location.state, notice: 'resetSuccess' },
      });
    } catch (error) {
      const code = error?.code ?? 'UNKNOWN';
      if (code === 'WEAK_PASSWORD') {
        setErrors((prev) => ({ ...prev, password: authErrorKey(code) }));
      }
      setSubmitError({ code, retryAfter: error?.retryAfter ?? null });
      if (code === 'RATE_LIMITED') setCooldown(error?.retryAfter ?? 60);
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <AuthAlert variant="error">{t('auth.reset.invalidToken')}</AuthAlert>
        <p className="text-sm text-text-light m-0">{t('auth.reset.invalidTokenHint')}</p>
        <Link
          to="/forgot-password"
          state={location.state}
          className="text-sm font-semibold text-verde-marca hover:text-verde-escuro no-underline"
        >
          {t('auth.reset.requestNew')}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-text-light m-0">{t('auth.reset.description')}</p>

      {submitError && (
        <AuthAlert variant="error">
          {submitError.code === 'RATE_LIMITED' && cooldown > 0
            ? t('auth.errors.RATE_LIMITED_WAIT', { seconds: cooldown })
            : t(authErrorKey(submitError.code))}
          {submitError.code === 'INVALID_OR_EXPIRED_TOKEN' && (
            <span className="mt-2 block">
              <Link to="/forgot-password" state={location.state} className="font-semibold underline">
                {t('auth.reset.requestNew')}
              </Link>
            </span>
          )}
        </AuthAlert>
      )}

      <PasswordInput
        label={t('auth.fields.newPassword')}
        name="password"
        autoComplete="new-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password ? t(errors.password) : null}
        hint={t('auth.fields.passwordHint')}
        required
      />
      <PasswordInput
        label={t('auth.fields.confirmPassword')}
        name="confirm"
        autoComplete="new-password"
        value={values.confirm}
        onChange={handleChange}
        error={errors.confirm ? t(errors.confirm) : null}
        required
      />

      <AuthSubmitButton loading={submitting} disabled={cooldown > 0 || invalidToken}>
        {submitting ? t('auth.reset.submitting') : t('auth.reset.submit')}
      </AuthSubmitButton>

      <p className="text-sm text-center text-text-light m-0">
        <Link
          to="/login"
          state={location.state}
          className="font-semibold text-verde-marca hover:text-verde-escuro no-underline"
        >
          {t('auth.reset.backToLogin')}
        </Link>
      </p>
    </form>
  );
}
