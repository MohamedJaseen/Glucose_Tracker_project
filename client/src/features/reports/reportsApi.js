import { getJson } from "../../api/httpClient.js";

export function getReport(date) {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  return getJson(`/api/reports${query}`);
}

export function getTrend(month) {
  return getJson(`/api/reports/trend?month=${encodeURIComponent(month)}`);
}
