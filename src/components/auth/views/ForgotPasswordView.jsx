import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { forgotPassword } from '@/store/slices/authSlice';
import { useForm } from '@/hooks/useForm';
import { useInterval } from '@/hooks/useInterval';
import { useTranslation } from '@/i18n';
import { AuthField } from '../AuthField';
import { AuthAlert } from '../AuthAlert';
import { AuthSubmitButton } from '../AuthSubmitButton';
import { authErrorKey } from '../utils/errors';
import { validateEmail } from '../utils/validation';

/** Formulário que solicita o email de recuperação de senha. */
export function ForgotPasswordView() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const location = useLocation();
  const { values, handleChange } = useForm({ email: '' });
  const [error, setError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  /** Decrementa o contador de espera do rate limit a cada segundo. */
  useInterval(
    () => setCooldown((seconds) => Math.max(0, seconds - 1)),
    cooldown > 0 ? 1000 : null
  );

  /** Valida o email e solicita o link de recuperação. */
  const handleSubmit = async (event) => {
    event.preventDefault();

    const emailError = validateEmail(values.email);
    setError(emailError);
    setSubmitError(null);
    if (emailError) return;

    setSubmitting(true);
    try {
      await dispatch(forgotPassword(values.email.trim())).unwrap();
      setSent(true);
    } catch (err) {
      const code = err?.code ?? 'UNKNOWN';
      setSubmitError({ code, retryAfter: err?.retryAfter ?? null });
      if (code === 'RATE_LIMITED') setCooldown(err?.retryAfter ?? 60);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {sent ? (
        <AuthAlert variant="success">{t('auth.forgot.sent')}</AuthAlert>
      ) : (
        <p className="text-sm text-text-light m-0">{t('auth.forgot.description')}</p>
      )}

      {submitError && (
        <AuthAlert variant="error">
          {submitError.code === 'RATE_LIMITED' && cooldown > 0
            ? t('auth.errors.RATE_LIMITED_WAIT', { seconds: cooldown })
            : t(authErrorKey(submitError.code))}
        </AuthAlert>
      )}

      <AuthField
        label={t('auth.fields.email')}
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={handleChange}
        error={error ? t(error) : null}
        required
      />

      <AuthSubmitButton loading={submitting} disabled={cooldown > 0}>
        {submitting ? t('auth.forgot.submitting') : t('auth.forgot.submit')}
      </AuthSubmitButton>

      <p className="text-sm text-center text-text-light m-0">
        <Link
          to="/login"
          state={location.state}
          className="font-semibold text-verde-marca hover:text-verde-escuro no-underline"
        >
          {t('auth.forgot.backToLogin')}
        </Link>
      </p>
    </form>
  );
}
