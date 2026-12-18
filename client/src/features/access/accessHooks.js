import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getDoctorPatients,
  getPatientAccess,
  getPatientReadings,
  getPatientReport,
  grantDoctorAccess,
  revokeDoctorAccess,
} from "./accessApi.js";

const accessKey = ["access"];
const patientsKey = ["doctor", "patients"];

export function usePatientAccess() {
  return useQuery({ queryKey: accessKey, queryFn: getPatientAccess });
}

export function useGrantDoctorAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: grantDoctorAccess,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accessKey }),
  });
}

export function useRevokeDoctorAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeDoctorAccess,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accessKey }),
  });
}

export function useDoctorPatients() {
  return useQuery({ queryKey: patientsKey, queryFn: getDoctorPatients });
}

export function useDoctorPatientReadings(patientId, date) {
  return useQuery({
    queryKey: [...patientsKey, patientId, "readings", date],
    queryFn: () => getPatientReadings({ patientId, date }),
    enabled: Boolean(patientId && date),
  });
}

export function useDoctorPatientReport(patientId, date) {
  return useQuery({
    queryKey: [...patientsKey, patientId, "reports", date],
    queryFn: () => getPatientReport({ patientId, date }),
    enabled: Boolean(patientId && date),
  });
}
