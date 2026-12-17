import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { ReportCard } from "./ReportCard.jsx";

const cards = [
  ["Daily", "daily"],
  ["Month-to-date", "monthToDate"],
  ["Previous month", "previousMonth"],
];

export function ReportCards({ query }) {
  if (query.isPending) return <Spinner label="Loading reports" />;

  if (query.isError) {
    return (
      <div className="query-error">
        <Alert>We couldn’t load your reports.</Alert>
        <Button variant="secondary" onClick={() => query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="report-grid">
      {cards.map(([title, key]) => (
        <ReportCard key={key} title={title} period={query.data[key]} />
      ))}
    </div>
  );
}
