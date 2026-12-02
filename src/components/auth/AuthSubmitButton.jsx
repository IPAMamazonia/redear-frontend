/**
 * Botão principal dos formulários de autenticação.
 */
export function AuthSubmitButton({ children, loading = false, disabled = false, ...props }) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className="w-full px-8 py-[0.85rem] bg-verde-marca text-white border-none rounded-[10px] text-base font-semibold cursor-pointer transition-all duration-[0.35s] ease-out hover:-translate-y-[2px] hover:shadow-[0_6px_24px_rgba(255,109,0,0.3)] active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-none"
      {...props}
    >
      {loading ? (
        <span className="inline-flex items-center gap-2">
          <i className="fas fa-circle-notch fa-spin" aria-hidden="true" />
          {children}
        </span>
      ) : (
        children
      )}
    </button>
  );
}
