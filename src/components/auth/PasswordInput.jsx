import { useState, useId } from 'react';
import { FormInput } from '@/components/form-input';
import { useTranslation } from '@/i18n';

/**
 * Campo de senha com botão de mostrar/ocultar acessível.
 */
export function PasswordInput({ label, name, error, hint, ...props }) {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation();
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  /** Alterna a visibilidade da senha. */
  const toggleVisibility = () => setVisible((value) => !value);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={id} className="text-sm font-semibold text-text-dark">
        {label}
      </label>
      <div className="relative">
        <FormInput
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          className={`pr-12 ${error ? 'border-red-500' : ''}`}
          aria-invalid={Boolean(error)}
          aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined}
          {...props}
        />
        <button
          type="button"
          onClick={toggleVisibility}
          aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-text-light hover:text-text-dark transition-colors bg-transparent border-none cursor-pointer"
        >
          <i className={`fas ${visible ? 'fa-eye-slash' : 'fa-eye'}`} aria-hidden="true" />
        </button>
      </div>
      {hint && (
        <span id={hintId} className="text-xs text-text-light">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} role="alert" className="text-xs font-medium text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
