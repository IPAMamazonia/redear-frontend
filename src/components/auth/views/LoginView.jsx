import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { login } from '@/store/slices/authSlice';
import { useForm } from '@/hooks/useForm';
import { useInterval } from '@/hooks/useInterval';
import { useTranslation } from '@/i18n';
import { AuthField } from '../AuthField';
import { PasswordInput } from '../PasswordInput';
import { AuthAlert } from '../AuthAlert';
import { AuthSubmitButton } from '../AuthSubmitButton';
import { authErrorKey } from '../utils/errors';
import { validateEmail } from '../utils/validation';
import { safeRedirect } from '../utils/navigation';

/** Formulário de login: valida credenciais, autentica e redireciona. */
export function LoginView() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { values, handleChange } = useForm({ email: location.state?.email ?? '', password: '' });
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  /** Decrementa o contador de espera do rate limit a cada segundo. */
  useInterval(
    () => setCooldown((seconds) => Math.max(0, seconds - 1)),
    cooldown > 0 ? 1000 : null
  );

  /** Limpa erro de submit quando chega um aviso de outra tela. */
  useEffect(() => {
    if (location.state?.notice) setSubmitError(null);
  }, [location.state]);

  /** Valida credenciais, autentica e volta ao destino original. */
  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {
      email: validateEmail(values.email),
      password: values.password ? null : 'auth.validation.passwordRequired',
    };
    setErrors(nextErrors);
    setSubmitError(null);
    if (nextErrors.email || nextErrors.password) return;

    setSubmitting(true);
    try {
      await dispatch(
        login({
          email: values.email.trim(),
          password: values.password,
          remember,
        })
      ).unwrap();
      navigate(safeRedirect(location.state?.from), { replace: true });
    } catch (error) {
      const code = error?.code ?? 'UNKNOWN';
      if (code === 'INVALID_BODY' && error.field) {
        setErrors((prev) => ({ ...prev, [error.field]: t(authErrorKey(code)) }));
      }
      setSubmitError({
        code,
        retryAfter: error?.retryAfter ?? null,
        field: error?.field ?? null,
      });
      if (code === 'RATE_LIMITED') setCooldown(error?.retryAfter ?? 60);
    } finally {
      setSubmitting(false);
    }
  };

  const notice = location.state?.notice;
  const errorKey = submitError ? authErrorKey(submitError.code) : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {notice === 'registerSuccess' && <AuthAlert variant="success">{t('auth.register.success')}</AuthAlert>}
      {notice === 'resetSuccess' && <AuthAlert variant="success">{t('auth.reset.success')}</AuthAlert>}

      {submitError && (
        <AuthAlert variant="error">
          {submitError.code === 'RATE_LIMITED' && cooldown > 0
            ? t('auth.errors.RATE_LIMITED_WAIT', { seconds: cooldown })
            : t(errorKey)}
        </AuthAlert>
      )}

      <AuthField
        label={t('auth.fields.email')}
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={handleChange}
        error={errors.email ? t(errors.email) : null}
        required
      />
      <PasswordInput
        label={t('auth.fields.password')}
        name="password"
        autoComplete="current-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password ? t(errors.password) : null}
        required
      />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <label className="inline-flex items-center gap-2 text-sm text-text-light cursor-pointer">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="accent-verde-marca"
          />
          {t('auth.login.remember')}
        </label>
        <Link
          to="/forgot-password"
          state={location.state}
          className="text-sm font-semibold text-laranja hover:text-laranja-hover no-underline"
        >
          {t('auth.login.forgot')}
        </Link>
      </div>

      <AuthSubmitButton loading={submitting} disabled={cooldown > 0}>
        {submitting ? t('auth.login.submitting') : t('auth.login.submit')}
      </AuthSubmitButton>

      <p className="text-sm text-center text-text-light m-0">
        {t('auth.login.noAccount')}{' '}
        <Link
          to="/register"
          state={location.state}
          className="font-semibold text-verde-marca hover:text-verde-escuro no-underline"
        >
          {t('auth.login.register')}
        </Link>
      </p>
    </form>
  );
}
