import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteAccount, exportAccountData } from "./accountApi.js";

export function useExportAccount() {
  return useMutation({ mutationFn: exportAccountData });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => queryClient.clear(),
  });
}
