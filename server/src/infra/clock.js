export function createClock({ timezone, now = () => new Date() }) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return {
    today() {
      const parts = formatter.formatToParts(now());
      const values = Object.fromEntries(
        parts.map(({ type, value }) => [type, value]),
      );
      return `${values.year}-${values.month}-${values.day}`;
    },
  };
}
