export function todayInAppTimezone() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: import.meta.env.VITE_APP_TIMEZONE || "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}
