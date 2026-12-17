import { EmptyState } from "../../components/ui/EmptyState.jsx";

function Stat({ label, value, unit }) {
  return (
    <div className="stat">
      <span className="stat__value">
        {value ?? "—"}
        {value !== null && value !== undefined && unit ? (
          <span className="stat__unit">{unit}</span>
        ) : null}
      </span>
      <span className="stat__label">{label}</span>
    </div>
  );
}

export function ReportCard({ title, period }) {
  return (
    <section className="report-card" aria-label={`${title} report`}>
      <div className="report-card__heading">
        <h3>{title}</h3>
        <span className="report-card__range">
          {period.range.from === period.range.to
            ? period.range.to
            : `${period.range.from} – ${period.range.to}`}
        </span>
      </div>
      {period.count === 0 ? (
        <EmptyState title="No readings yet">
          Add a reading to see your stats.
        </EmptyState>
      ) : (
        <>
          <p className="report-card__count">
            {period.count} {period.count === 1 ? "reading" : "readings"}
          </p>
          <div className="stats-grid">
            <Stat label="Highest" value={period.highest} unit="mg/dl" />
            <Stat label="Lowest" value={period.lowest} unit="mg/dl" />
            <Stat label="Average" value={period.average} unit="mg/dl" />
          </div>
        </>
      )}
    </section>
  );
}
