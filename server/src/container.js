import { createApp } from "./app.js";
import { createDb } from "./infra/db.js";
import { createSessionMiddleware } from "./infra/session.js";
import { createSessionStore } from "./infra/sessionStore.js";
import { createLogger } from "./shared/logger.js";
import { createAuthService } from "./modules/auth/authService.js";
import { createPasswordHasher } from "./modules/auth/passwordHasher.js";
import { createUserRepository } from "./modules/auth/userRepository.js";
import { createAuthRoutes } from "./modules/auth/routes.js";

export function createContainer(config) {
  const db = createDb(config.databaseUrl);
  const logger = createLogger({ level: config.logLevel });
  const sessionStore = createSessionStore({
    url: config.databaseUrl,
    logger,
  });
  const userRepository = createUserRepository({ db });
  const passwordHasher = createPasswordHasher({ cost: config.bcryptCost });
  const authService = createAuthService({ userRepository, passwordHasher });
  const cookieName = "sweety.sid";
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: config.nodeEnv === "production",
    path: "/",
  };
  const sessionMiddleware = createSessionMiddleware({
    secret: config.sessionSecret,
    store: sessionStore.store,
    cookieOptions,
  });
  const authRoutes = createAuthRoutes({
    authService,
    cookieName,
    cookieOptions,
  });
  const app = createApp({
    db,
    config,
    logger,
    sessionMiddleware,
    authRoutes,
  });

  return {
    app,
    db,
    logger,
    close() {
      return Promise.all([sessionStore.close(), db.close()]);
    },
  };
}
