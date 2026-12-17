import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../lib/queryKeys.js";
import {
  createReading,
  deleteReading,
  getReadings,
  updateReading,
} from "./readingsApi.js";

function invalidateReadingData(queryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["readings"] }),
    queryClient.invalidateQueries({ queryKey: ["reports"] }),
  ]);
}

export function useReadings(date, options = {}) {
  return useQuery({
    queryKey: queryKeys.readings(date),
    queryFn: () => getReadings(date),
    ...options,
  });
}

export function useCreateReading() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createReading,
    onSuccess: () => invalidateReadingData(queryClient),
  });
}

export function useUpdateReading() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateReading,
    onSuccess: () => invalidateReadingData(queryClient),
  });
}

export function useDeleteReading() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteReading,
    onSuccess: () => invalidateReadingData(queryClient),
  });
}
