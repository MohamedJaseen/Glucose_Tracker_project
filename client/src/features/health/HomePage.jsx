import { useQuery } from "@tanstack/react-query";
import { getJson } from "../../api/httpClient.js";

export function HomePage() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => getJson("/api/health"),
  });

  return (
    <main className="page-shell">
      <section className="welcome-card" aria-labelledby="welcome-title">
        <p className="eyebrow">A little more clarity, every day</p>
        <h1 id="welcome-title">Welcome to Sweety</h1>
        <p className="intro">Your blood glucose tracker is getting ready.</p>
        {health.isPending ? (
          <p role="status">Connecting to the API…</p>
        ) : health.isError ? (
          <p className="api-status api-status--error" role="status">
            We couldn’t reach the API. Please try again in a moment.
          </p>
        ) : (
          <p className="api-status" role="status">
            API: {health.data.status}
          </p>
        )}
      </section>
    </main>
  );
}
