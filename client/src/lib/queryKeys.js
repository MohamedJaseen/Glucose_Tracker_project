export const queryKeys = {
  currentUser: ["auth", "me"],
  readings: (date) => ["readings", date],
  reports: (date) => ["reports", date],
  trend: (month) => ["reports", "trend", month],
};
