import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../lib/queryKeys.js";
import { getReport } from "./reportsApi.js";

export function useReport(date, options = {}) {
  return useQuery({
    queryKey: queryKeys.reports(date),
    queryFn: () => getReport(date),
    ...options,
  });
}
