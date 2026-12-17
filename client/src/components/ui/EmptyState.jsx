export function EmptyState({ title, children }) {
  return (
    <div className="empty-state">
      <span className="empty-state__mark" aria-hidden="true">
        ◌
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
