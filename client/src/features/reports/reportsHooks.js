import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../lib/queryKeys.js";
import { getReport, getTrend } from "./reportsApi.js";

export function useReport(date, options = {}) {
  return useQuery({
    queryKey: queryKeys.reports(date),
    queryFn: () => getReport(date),
    ...options,
  });
}

export function useTrend(month, options = {}) {
  return useQuery({
    queryKey: queryKeys.trend(month),
    queryFn: () => getTrend(month),
    ...options,
  });
}
