import { getJson, requestJson } from "../../api/httpClient.js";

export function getReadings(date) {
  return getJson(`/api/readings?date=${encodeURIComponent(date)}`).then(
    (result) => result.readings,
  );
}

export function createReading(values) {
  return requestJson("/api/readings", { method: "POST", body: values }).then(
    (result) => result.reading,
  );
}

export function updateReading({ id, ...values }) {
  return requestJson(`/api/readings/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: values,
  }).then((result) => result.reading);
}

export function deleteReading(id) {
  return requestJson(`/api/readings/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
