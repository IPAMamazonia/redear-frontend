const VARIANT_CLASS = {
  error: 'border-red-200 bg-red-50 text-red-700',
  success: 'border-green-200 bg-green-50 text-green-700',
  info: 'border-laranja/20 bg-orange-50 text-text-dark',
};

/**
 * Alerta inline acessível para erros/sucessos de autenticação.
 *
 * @param {'error'|'success'|'info'} [props.variant]
 * @param {ReactNode} props.children
 * @param {string} [props.className]
 */
export function AuthAlert({ variant = 'error', children, className = '' }) {
  if (!children) return null;
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={`rounded-[10px] border px-4 py-3 text-sm leading-relaxed ${VARIANT_CLASS[variant]} ${className}`}
    >
      {children}
    </div>
  );
}
