import { getJson, requestJson } from "../../api/httpClient.js";

export const exportAccountData = () => getJson("/api/account/export");

export const deleteAccount = ({ currentPassword }) =>
  requestJson("/api/account", {
    method: "DELETE",
    body: { currentPassword },
  });
