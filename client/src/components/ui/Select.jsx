export function Select({ label, id, error, children, ...props }) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <select
        className={`field__input field__select${error ? " field__input--error" : ""}`}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        {...props}
      >
        {children}
      </select>
      {error && (
        <span className="field__error" id={errorId} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
