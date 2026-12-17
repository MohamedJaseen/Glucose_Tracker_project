export function Alert({
  children,
  variant = "error",
  className = "",
  ...props
}) {
  return (
    <div
      className={["alert", `alert--${variant}`, className]
        .filter(Boolean)
        .join(" ")}
      role="alert"
      aria-live="polite"
      {...props}
    >
      {children}
    </div>
  );
}
