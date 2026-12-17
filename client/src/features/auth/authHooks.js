import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../lib/queryKeys.js";
import { getCurrentUser, login, logout, register } from "./authApi.js";

export function useCurrentUser(options = {}) {
  return useQuery({
    queryKey: queryKeys.currentUser,
    queryFn: getCurrentUser,
    ...options,
  });
}

export function useRegister() {
  return useMutation({ mutationFn: register });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: login,
    onSuccess: async (result) => {
      queryClient.setQueryData(queryKeys.currentUser, result);
      await queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
    },
  });
}
