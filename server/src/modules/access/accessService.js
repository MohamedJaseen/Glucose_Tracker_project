import { NotFoundError } from "../../shared/errors.js";
import { authorizeAccess, authorizePatientAccess } from "./accessPolicy.js";

export const ACCESS_RESPONSE_MESSAGE =
  "If a doctor account exists, access has been granted.";

export function createAccessService({
  accessRepository,
  readingService,
  reportService,
}) {
  return {
    async grant({ user, doctorEmail }) {
      authorizeAccess({ role: user.role, action: "manageAccess" });
      const normalizedEmail = doctorEmail.trim().toLowerCase();
      const doctor = await accessRepository.findDoctorByEmail(normalizedEmail);
      if (doctor) {
        await accessRepository.grant(user.id, doctor.id);
      }
      return { message: ACCESS_RESPONSE_MESSAGE };
    },

    async listForPatient({ user }) {
      authorizeAccess({ role: user.role, action: "manageAccess" });
      return accessRepository.listForPatient(user.id);
    },

    async revoke({ user, accessId }) {
      authorizeAccess({ role: user.role, action: "manageAccess" });
      if (!(await accessRepository.revokeForPatient(accessId, user.id))) {
        throw new NotFoundError("Access not found.");
      }
    },

    async listPatientsForDoctor({ user }) {
      authorizeAccess({ role: user.role, action: "listAssignedPatients" });
      return accessRepository.listPatientsForDoctor(user.id);
    },

    async getPatientReadings({ user, patientId, date, page, limit }) {
      authorizeAccess({
        role: user.role,
        action: "readAssignedPatientReadings",
      });
      const hasActiveGrant = await accessRepository.hasActiveGrant(
        patientId,
        user.id,
      );
      authorizePatientAccess({
        role: user.role,
        action: "readAssignedPatientReadings",
        hasActiveGrant,
      });

      return readingService.list({
        userId: patientId,
        date,
        page,
        limit,
      });
    },

    async getPatientReport({ user, patientId, date }) {
      authorizeAccess({
        role: user.role,
        action: "readAssignedPatientReports",
      });
      const hasActiveGrant = await accessRepository.hasActiveGrant(
        patientId,
        user.id,
      );
      authorizePatientAccess({
        role: user.role,
        action: "readAssignedPatientReports",
        hasActiveGrant,
      });
      return reportService.getReport({ userId: patientId, date });
    },
  };
}
