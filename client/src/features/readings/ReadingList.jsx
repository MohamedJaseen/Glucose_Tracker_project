import { Button } from "../../components/ui/Button.jsx";
import { EmptyState } from "../../components/ui/EmptyState.jsx";
import { todayInAppTimezone } from "../../lib/date.js";
import { getSlotLabel } from "./slots.js";

export function ReadingList({ date, readings, onEdit, onDelete, deletingId }) {
  const title =
    date === todayInAppTimezone() ? "Today’s readings" : `Readings for ${date}`;

  if (readings.length === 0) {
    return (
      <section className="content-card" aria-labelledby="reading-list-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Your day at a glance</p>
            <h2 id="reading-list-title">{title}</h2>
          </div>
        </div>
        <EmptyState title="A fresh start">
          Your readings will appear here once you add one.
        </EmptyState>
      </section>
    );
  }

  return (
    <section className="content-card" aria-labelledby="reading-list-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Your day at a glance</p>
          <h2 id="reading-list-title">{title}</h2>
        </div>
      </div>
      <ul className="reading-list">
        {readings.map((reading) => (
          <li className="reading-row" key={reading.id}>
            <div className="reading-row__detail">
              <span className="reading-row__dot" aria-hidden="true" />
              <span className="reading-row__slot">
                {getSlotLabel(reading.slot)}
              </span>
              <span className="reading-row__value">
                {reading.value} <small>mg/dl</small>
              </span>
            </div>
            <div className="reading-row__actions">
              <Button
                variant="quiet"
                aria-label={`Edit ${getSlotLabel(reading.slot)} reading`}
                onClick={() => onEdit(reading)}
              >
                Edit
              </Button>
              <Button
                variant="quiet-danger"
                aria-label={`Delete ${getSlotLabel(reading.slot)} reading`}
                disabled={deletingId === reading.id}
                onClick={() => onDelete(reading)}
              >
                {deletingId === reading.id ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
