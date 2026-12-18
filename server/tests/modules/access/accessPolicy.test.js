import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "../../../src/shared/errors.js";
import {
  authorizeAccess,
  authorizePatientAccess,
} from "../../../src/modules/access/accessPolicy.js";

const roleActions = {
  patient: [
    "manageAccess",
    "readOwnReadings",
    "writeOwnReadings",
    "readOwnReports",
  ],
  doctor: [
    "listAssignedPatients",
    "readAssignedPatientReadings",
    "readAssignedPatientReports",
  ],
};

describe("access policy", () => {
  it.each(["patient", "doctor"])(
    "allows only declared actions for %s accounts",
    (role) => {
      const allActions = Object.values(roleActions).flat();
      for (const action of allActions) {
        if (roleActions[role].includes(action)) {
          expect(() => authorizeAccess({ role, action })).not.toThrow();
        } else {
          expect(() => authorizeAccess({ role, action })).toThrow(
            ForbiddenError,
          );
        }
      }
    },
  );

  it.each([
    ["unknown role", "admin", "manageAccess"],
    ["prototype role", "__proto__", "manageAccess"],
    ["unknown action", "patient", "promoteDoctor"],
    ["missing role", undefined, "readOwnReports"],
  ])("denies by default for %s", (_description, role, action) => {
    expect(() => authorizeAccess({ role, action })).toThrow(ForbiddenError);
  });

  it("hides unassigned and revoked patients as not found", () => {
    for (const hasActiveGrant of [false, null, undefined]) {
      expect(() =>
        authorizePatientAccess({
          role: "doctor",
          action: "readAssignedPatientReadings",
          hasActiveGrant,
        }),
      ).toThrow(NotFoundError);
    }
  });

  it("allows doctors to read patients only with an active grant", () => {
    expect(() =>
      authorizePatientAccess({
        role: "doctor",
        action: "readAssignedPatientReports",
        hasActiveGrant: true,
      }),
    ).not.toThrow();
    expect(() =>
      authorizePatientAccess({
        role: "patient",
        action: "readAssignedPatientReports",
        hasActiveGrant: true,
      }),
    ).toThrow(ForbiddenError);
  });
});
