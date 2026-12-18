import { getJson, requestJson } from "../../api/httpClient.js";

export function getPatientAccess() {
  return getJson("/api/access").then((result) => result.access);
}

export function grantDoctorAccess(doctorEmail) {
  return requestJson("/api/access", {
    method: "POST",
    body: { doctorEmail },
  });
}

export function revokeDoctorAccess(id) {
  return requestJson(`/api/access/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function getDoctorPatients() {
  return getJson("/api/doctor/patients").then((result) => result.patients);
}

export function getPatientReadings({ patientId, date }) {
  return getJson(
    `/api/doctor/patients/${encodeURIComponent(patientId)}/readings?date=${encodeURIComponent(date)}`,
  ).then((result) => result.readings);
}

export function getPatientReport({ patientId, date }) {
  return getJson(
    `/api/doctor/patients/${encodeURIComponent(patientId)}/reports?date=${encodeURIComponent(date)}`,
  );
}
