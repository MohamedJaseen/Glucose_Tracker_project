import { createApp } from "./app.js";
import { createDb } from "./infra/db.js";
import { createSessionMiddleware } from "./infra/session.js";
import { createSessionStore } from "./infra/sessionStore.js";
import { createLogger } from "./shared/logger.js";
import { createAuthService } from "./modules/auth/authService.js";
import { createPasswordHasher } from "./modules/auth/passwordHasher.js";
import { createUserRepository } from "./modules/auth/userRepository.js";
import { createAuthRoutes } from "./modules/auth/routes.js";
import { createClock } from "./infra/clock.js";
import { createReadingRepository } from "./modules/readings/readingRepository.js";
import { createReadingService } from "./modules/readings/readingService.js";
import { createReadingRoutes } from "./modules/readings/routes.js";
import { createReportRepository } from "./modules/reports/reportRepository.js";
import { createReportService } from "./modules/reports/reportService.js";
import { createCachedReportService } from "./modules/reports/cachedReportService.js";
import { createReportRoutes } from "./modules/reports/routes.js";
import { NullReportCache } from "./infra/nullReportCache.js";
import { RedisReportCache } from "./infra/redisReportCache.js";
import { createAccessRepository } from "./modules/access/accessRepository.js";
import { createAccessService } from "./modules/access/accessService.js";
import { createAccessRoutes } from "./modules/access/routes.js";
import { createAuditRepository } from "./modules/audit/auditRepository.js";
import { createAuditLogger } from "./infra/auditLogger.js";
import { createAccountRepository } from "./modules/account/accountRepository.js";
import { createAccountService } from "./modules/account/accountService.js";
import { createAccountRoutes } from "./modules/account/routes.js";

export function createContainer(config) {
  const db = createDb(config.databaseUrl);
  const logger = createLogger({ level: config.logLevel });
  const sessionStore = createSessionStore({
    url: config.databaseUrl,
    logger,
  });
  const userRepository = createUserRepository({ db });
  const passwordHasher = createPasswordHasher({ cost: config.bcryptCost });
  const auditRepository = createAuditRepository({ db });
  const auditLogger = createAuditLogger({ auditRepository, logger });
  const authService = createAuthService({
    userRepository,
    passwordHasher,
    auditLogger,
    emailHashSecret: config.sessionSecret,
  });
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
    config,
  });
  const accountRepository = createAccountRepository({ db });
  const accountService = createAccountService({
    accountRepository,
    userRepository,
    passwordHasher,
    auditLogger,
  });
  const accountRoutes = createAccountRoutes({
    accountService,
    authService,
    cookieName,
    cookieOptions,
    config,
  });
  const reportCache = config.redisUrl
    ? new RedisReportCache({
        url: config.redisUrl,
        ttlSeconds: config.reportCacheTtlSeconds,
        logger,
      })
    : new NullReportCache();
  const clock = createClock({ timezone: config.appTimezone });
  const reportRepository = createReportRepository({ db });
  const reportService = createReportService({ reportRepository, clock });
  const cachedReportService = createCachedReportService({
    reportService,
    reportCache,
    clock,
    logger,
  });
  const readingRepository = createReadingRepository({ db });
  const readingService = createReadingService({
    readingRepository,
    clock,
    onChange: (userId) => cachedReportService.onReadingChange(userId),
    auditLogger,
  });
  const readingsRoutes = createReadingRoutes({ readingService, authService });
  const reportsRoutes = createReportRoutes({
    reportService: cachedReportService,
    authService,
  });
  const accessRepository = createAccessRepository({ db });
  const accessService = createAccessService({
    accessRepository,
    readingService,
    reportService: cachedReportService,
  });
  const { accessRoutes, doctorRoutes } = createAccessRoutes({
    accessService,
    authService,
  });
  const app = createApp({
    db,
    config,
    logger,
    sessionMiddleware,
    authRoutes,
    accountRoutes,
    accessRoutes,
    doctorRoutes,
    readingsRoutes,
    reportsRoutes,
  });

  return {
    app,
    db,
    logger,
    close() {
      return Promise.all([
        sessionStore.close(),
        db.close(),
        reportCache.close(),
      ]);
    },
  };
}
