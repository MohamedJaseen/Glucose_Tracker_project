import session from "express-session";

export function createSessionMiddleware({ secret, store, cookieOptions }) {
  return session({
    name: "sweety.sid",
    secret,
    store,
    resave: false,
    saveUninitialized: false,
    cookie: {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  });
}
