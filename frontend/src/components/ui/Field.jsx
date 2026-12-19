const controlClass =
  "w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function TextField({ id, label, error, hint, className = "", ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <input id={id} aria-invalid={Boolean(error)} className={`${controlClass} ${className}`} {...props} />
      {hint && !error ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function SelectField({ id, label, error, children, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <select id={id} aria-invalid={Boolean(error)} className={controlClass} {...props}>
        {children}
      </select>
      {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function TextArea({ id, label, error, hint, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <textarea id={id} aria-invalid={Boolean(error)} className={`${controlClass} min-h-28`} {...props} />
      {hint && !error ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
