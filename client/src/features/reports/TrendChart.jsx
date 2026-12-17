import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { EmptyState } from "../../components/ui/EmptyState.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { READING_SLOTS } from "../readings/slots.js";

const slotColors = ["#b94169", "#397e8c", "#d28c36", "#7458a6"];

function daysInMonth(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

export function buildTrendChartData(month, readings) {
  const entries = new Map(
    readings.map(({ date }) => [
      date,
      {
        date,
        day: Number(date.slice(-2)),
        ...Object.fromEntries(READING_SLOTS.map(({ value }) => [value, null])),
      },
    ]),
  );

  for (const reading of readings) {
    const slot = READING_SLOTS.find(({ label }) => label === reading.slot);
    if (slot) entries.get(reading.date)[slot.value] = Number(reading.value);
  }

  return Array.from({ length: daysInMonth(month) }, (_, index) => {
    const day = index + 1;
    const date = `${month}-${String(day).padStart(2, "0")}`;
    return (
      entries.get(date) ?? {
        date,
        day,
        ...Object.fromEntries(READING_SLOTS.map(({ value }) => [value, null])),
      }
    );
  });
}

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;

  const readings = payload.filter(
    ({ value }) => value !== null && value !== undefined,
  );
  if (!readings.length) return null;

  return (
    <div className="trend-tooltip">
      <strong>{payload[0].payload.date}</strong>
      {readings.map(({ name, value }) => (
        <p key={name}>
          {name}: {value} mg/dl
        </p>
      ))}
    </div>
  );
}

export function TrendChart({ month, query }) {
  return (
    <section
      className="content-card trend-chart"
      aria-labelledby="trend-chart-title"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">Daily pattern</p>
          <h2 id="trend-chart-title">Reading trend</h2>
          <p className="trend-chart__month">{month}</p>
        </div>
      </div>
      {query.isPending ? (
        <Spinner label="Loading reading trend" />
      ) : query.isError ? (
        <div className="query-error">
          <Alert>We couldn’t load your reading trend.</Alert>
          <Button variant="secondary" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.data.readings.length === 0 ? (
        <EmptyState title="No readings this month">
          Record a reading to see your trend.
        </EmptyState>
      ) : (
        <div
          className="trend-chart__plot"
          role="img"
          aria-label={`Daily glucose readings for ${month}`}
        >
          <ResponsiveContainer width="100%" height={280}>
            <LineChart
              data={buildTrendChartData(month, query.data.readings)}
              margin={{ top: 10, right: 12, bottom: 4, left: 0 }}
            >
              <CartesianGrid stroke="#f0e2e6" strokeDasharray="4 4" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} />
              <YAxis
                width={42}
                tickLine={false}
                axisLine={false}
                unit=" mg/dl"
              />
              <Tooltip content={<TrendTooltip />} />
              <Legend />
              {READING_SLOTS.map(({ value, label }, index) => (
                <Line
                  key={value}
                  type="linear"
                  dataKey={value}
                  name={label}
                  stroke={slotColors[index]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
