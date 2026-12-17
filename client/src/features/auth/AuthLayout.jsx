import { Link } from "react-router";

export function AuthLayout({ eyebrow, title, children, footer }) {
  return (
    <main className="auth-page">
      <Link className="brand brand--auth" to="/" aria-label="Sweety home">
        <span className="brand__icon" aria-hidden="true">
          s
        </span>
        Sweety
      </Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="auth-title">{title}</h1>
        {children}
        <p className="auth-card__footer">{footer}</p>
      </section>
    </main>
  );
}
