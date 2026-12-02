import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { register } from '@/store/slices/authSlice';
import { useForm } from '@/hooks/useForm';
import { useInterval } from '@/hooks/useInterval';
import { useTranslation } from '@/i18n';
import { AuthField } from '../AuthField';
import { PasswordInput } from '../PasswordInput';
import { AuthAlert } from '../AuthAlert';
import { AuthSubmitButton } from '../AuthSubmitButton';
import { authErrorKey } from '../utils/errors';
import { validateConfirm, validateEmail, validateName, validatePassword, passwordBytes } from '../utils/validation';

/** Formulário de cadastro: valida campos e leva ao login após sucesso. */
export function RegisterView() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { values, handleChange } = useForm({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  /** Decrementa o contador de espera do rate limit a cada segundo. */
  useInterval(
    () => setCooldown((seconds) => Math.max(0, seconds - 1)),
    cooldown > 0 ? 1000 : null
  );

  /** Valida nome/email/senha, registra e retorna ao login com aviso. */
  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {
      name: validateName(values.name),
      email: validateEmail(values.email),
      password: validatePassword(values.password),
      confirm: validateConfirm(values.password, values.confirm),
    };
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    try {
      await dispatch(
        register({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
        })
      ).unwrap();
      navigate('/login', {
        replace: true,
        state: {
          ...location.state,
          notice: 'registerSuccess',
          email: values.email.trim(),
        },
      });
    } catch (error) {
      const code = error?.code ?? 'UNKNOWN';
      if ((code === 'INVALID_BODY' || code === 'WEAK_PASSWORD') && error.field) {
        setErrors((prev) => ({ ...prev, [error.field]: authErrorKey(code) }));
      }
      if (code === 'WEAK_PASSWORD') {
        setErrors((prev) => ({ ...prev, password: authErrorKey(code) }));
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

  const errorKey = submitError ? authErrorKey(submitError.code) : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {submitError && (
        <AuthAlert variant="error">
          {submitError.code === 'RATE_LIMITED' && cooldown > 0
            ? t('auth.errors.RATE_LIMITED_WAIT', { seconds: cooldown })
            : t(errorKey)}
          {submitError.code === 'EMAIL_ALREADY_EXISTS' && (
            <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              <Link to="/login" state={location.state} className="font-semibold underline">
                {t('auth.register.goToLogin')}
              </Link>
              <Link to="/forgot-password" state={location.state} className="font-semibold underline">
                {t('auth.register.recover')}
              </Link>
            </span>
          )}
        </AuthAlert>
      )}

      <AuthField
        label={t('auth.fields.name')}
        name="name"
        autoComplete="name"
        value={values.name}
        onChange={handleChange}
        error={errors.name ? t(errors.name) : null}
        required
      />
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
        hint={`${passwordBytes(values.password)}/72 bytes`}
        required
      />

      <AuthSubmitButton loading={submitting} disabled={cooldown > 0}>
        {submitting ? t('auth.register.submitting') : t('auth.register.submit')}
      </AuthSubmitButton>

      <p className="text-sm text-center text-text-light m-0">
        {t('auth.register.hasAccount')}{' '}
        <Link
          to="/login"
          state={location.state}
          className="font-semibold text-verde-marca hover:text-verde-escuro no-underline"
        >
          {t('auth.register.login')}
        </Link>
      </p>
    </form>
  );
}
