import { getJson, requestJson } from "../../api/httpClient.js";

export const getCurrentUser = () => getJson("/api/auth/me");

export const register = (values) =>
  requestJson("/api/auth/register", { method: "POST", body: values });

export const login = (values) =>
  requestJson("/api/auth/login", { method: "POST", body: values });

export const logout = () =>
  requestJson("/api/auth/logout", { method: "POST", body: {} });
