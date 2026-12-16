import pino from "pino";

export function createLogger({ level }) {
  return pino({
    level,
    redact: {
      paths: [
        "req.headers.cookie",
        "req.headers.authorization",
        'req.headers["set-cookie"]',
        'res.headers["set-cookie"]',
        "password",
        "token",
      ],
      censor: "[REDACTED]",
    },
  });
}
