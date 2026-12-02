import { FormInput } from '@/components/form-input';
import { useId } from 'react';

/**
 * Campo de formulário com label e mensagem de erro associados.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.name
 * @param {string} [props.error]
 * @param {string} [props.type]
 * @param {string} [props.hint]
 */
export function AuthField({ label, name, error, hint, type = 'text', ...props }) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={id} className="text-sm font-semibold text-text-dark">
        {label}
      </label>

      <FormInput
        id={id}
        name={name}
        type={type}
        aria-invalid={Boolean(error)}
        aria-describedby={[error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined}
        className={error ? 'border-red-500' : undefined}
        {...props}
      />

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
