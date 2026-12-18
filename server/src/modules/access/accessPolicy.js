import { ForbiddenError, NotFoundError } from "../../shared/errors.js";

const ACTIONS_BY_ROLE = Object.freeze({
  patient: new Set([
    "manageAccess",
    "readOwnReadings",
    "writeOwnReadings",
    "readOwnReports",
  ]),
  doctor: new Set([
    "listAssignedPatients",
    "readAssignedPatientReadings",
    "readAssignedPatientReports",
  ]),
});

export function authorizeAccess({ role, action }) {
  const allowedActions = Object.hasOwn(ACTIONS_BY_ROLE, role)
    ? ACTIONS_BY_ROLE[role]
    : null;
  if (!allowedActions?.has(action)) {
    throw new ForbiddenError();
  }
}

export function authorizePatientAccess({ role, action, hasActiveGrant }) {
  authorizeAccess({ role, action });
  if (!hasActiveGrant) throw new NotFoundError("Patient not found.");
}

export function requireAccess(action) {
  return function accessPolicyMiddleware(req, _res, next) {
    try {
      authorizeAccess({ role: req.user?.role, action });
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
