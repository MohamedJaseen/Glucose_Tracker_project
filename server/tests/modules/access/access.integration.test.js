import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createPasswordHasher } from "../../../src/modules/auth/passwordHasher.js";
import { createUserRepository } from "../../../src/modules/auth/userRepository.js";
import { createDoctorAccount } from "../../../scripts/create-doctor.js";
import { testApp, truncate } from "../../helpers/testApp.js";

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:5173";
const password = "correct horse battery";
const selectedDate = "2026-10-15";

describe.skipIf(!hasTestDatabase)("Doctor access API (PostgreSQL)", () => {
  let container;
  let passwordHasher;

  beforeAll(() => {
    passwordHasher = createPasswordHasher({ cost: 4 });
  });

  beforeEach(async () => {
    await container?.close();
    container = testApp();
    await truncate(container.db, [
      "audit_logs",
      "session",
      "doctor_access",
      "readings",
      "users",
    ]);
  });

  afterAll(async () => {
    await container?.close();
  });

  async function createPatient(email) {
    const agent = request.agent(container.app);
    const registration = await agent
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({ name: email, email, password });
    expect(registration.status).toBe(201);
    const login = await agent
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email, password });
    expect(login.status).toBe(200);
    return { agent, id: registration.body.user.id };
  }

  async function createDoctor(email = "doctor@example.com") {
    const { user, password: doctorPassword } = await createDoctorAccount({
      userRepository: createUserRepository({ db: container.db }),
      passwordHasher,
      email,
      name: "Doctor",
    });
    const agent = request.agent(container.app);
    const login = await agent
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email, password: doctorPassword });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe("doctor");
    return { agent, id: user.id };
  }

  async function grantAccess(patient, doctorEmail = "doctor@example.com") {
    return patient.agent
      .post("/api/access")
      .set("Origin", appOrigin)
      .send({ doctorEmail });
  }

  it("uses the same response for existing and unknown doctor emails", async () => {
    const patient = await createPatient("patient@example.com");
    await createDoctor();
    await expect(
      createDoctorAccount({
        userRepository: createUserRepository({ db: container.db }),
        passwordHasher,
        email: "patient@example.com",
        name: "Promoted Patient",
      }),
    ).rejects.toThrow("An account with this email already exists.");

    const granted = await grantAccess(patient);
    const unknown = await grantAccess(patient, "missing@example.com");

    expect(granted.status).toBe(200);
    expect(unknown.status).toBe(granted.status);
    expect(unknown.body).toEqual(granted.body);
    expect(granted.body.message).toMatch(/If a doctor account exists/);
    expect((await patient.agent.get("/api/access")).body.access).toHaveLength(
      1,
    );
  });

  it("enforces the complete patient and doctor endpoint role matrix", async () => {
    const patient = await createPatient("matrix-patient@example.com");
    const doctor = await createDoctor();
    const shared = await grantAccess(patient);
    const accessId = (await patient.agent.get("/api/access")).body.access[0].id;

    const patientDoctorRoutes = [
      patient.agent.get("/api/doctor/patients"),
      patient.agent.get(`/api/doctor/patients/${patient.id}/readings`),
      patient.agent.get(`/api/doctor/patients/${patient.id}/reports`),
    ];
    for (const response of await Promise.all(patientDoctorRoutes)) {
      expect(response.status).toBe(403);
    }

    const doctorAccessRoutes = [
      doctor.agent
        .post("/api/access")
        .set("Origin", appOrigin)
        .send({ doctorEmail: "someone@example.com" }),
      doctor.agent.get("/api/access"),
      doctor.agent
        .delete(`/api/access/${accessId}`)
        .set("Origin", appOrigin)
        .send({}),
    ];
    for (const response of await Promise.all(doctorAccessRoutes)) {
      expect(response.status).toBe(403);
    }

    const doctorPatientRoutes = [
      doctor.agent.get("/api/readings"),
      doctor.agent.get("/api/reports"),
      doctor.agent.get("/api/reports/trend"),
      doctor.agent.post("/api/readings").set("Origin", appOrigin).send({
        reading_date: selectedDate,
        slot: "morning_fasting",
        value: 100,
      }),
      doctor.agent
        .put("/api/readings/20bb4b92-a59e-4e31-b194-a370355ed3fc")
        .set("Origin", appOrigin)
        .send({
          reading_date: selectedDate,
          slot: "morning_fasting",
          value: 100,
        }),
      doctor.agent
        .delete("/api/readings/20bb4b92-a59e-4e31-b194-a370355ed3fc")
        .set("Origin", appOrigin)
        .send({}),
    ];
    for (const response of await Promise.all(doctorPatientRoutes)) {
      expect(response.status).toBe(403);
    }

    expect(shared.status).toBe(200);
    expect((await patient.agent.get("/api/readings")).status).toBe(200);
    expect((await patient.agent.get("/api/reports")).status).toBe(200);
    expect((await patient.agent.get("/api/reports/trend")).status).toBe(200);
    expect((await doctor.agent.get("/api/doctor/patients")).status).toBe(200);

    const patientReading = await patient.agent
      .post("/api/readings")
      .set("Origin", appOrigin)
      .send({
        reading_date: selectedDate,
        slot: "morning_fasting",
        value: 100,
      });
    expect(patientReading.status).toBe(201);
    expect(
      (
        await patient.agent
          .put(`/api/readings/${patientReading.body.reading.id}`)
          .set("Origin", appOrigin)
          .send({
            reading_date: selectedDate,
            slot: "morning_fasting",
            value: 105,
          })
      ).status,
    ).toBe(200);
    expect(
      (
        await patient.agent
          .delete(`/api/readings/${patientReading.body.reading.id}`)
          .set("Origin", appOrigin)
          .send({})
      ).status,
    ).toBe(204);
  });

  it("allows assigned doctors to read but never write patient data", async () => {
    const patient = await createPatient("assigned-patient@example.com");
    const doctor = await createDoctor();
    await grantAccess(patient);
    await patient.agent
      .post("/api/readings")
      .set("Origin", appOrigin)
      .send({
        reading_date: selectedDate,
        slot: "after_lunch",
        value: 145,
      })
      .expect(201);

    const patients = await doctor.agent.get("/api/doctor/patients");
    const readings = await doctor.agent.get(
      `/api/doctor/patients/${patient.id}/readings?date=${selectedDate}`,
    );
    const report = await doctor.agent.get(
      `/api/doctor/patients/${patient.id}/reports?date=${selectedDate}`,
    );

    expect(patients.body.patients).toMatchObject([
      { id: patient.id, name: "assigned-patient@example.com" },
    ]);
    expect(readings.body.readings).toMatchObject([
      {
        reading_date: selectedDate,
        slot: "after_lunch",
        value: 145,
      },
    ]);
    expect(report.body.date).toBe(selectedDate);
    expect(report.body.daily).toMatchObject({
      count: 1,
      highest: 145,
      lowest: 145,
    });
  });

  it("hides unassigned and revoked patients with 404", async () => {
    const patient = await createPatient("revoked-patient@example.com");
    const doctor = await createDoctor();
    const otherPatient = await createPatient("other-patient@example.com");
    await grantAccess(patient);

    const unknownAccess = await doctor.agent.get(
      `/api/doctor/patients/${otherPatient.id}/readings?date=${selectedDate}`,
    );
    const unknownReport = await doctor.agent.get(
      `/api/doctor/patients/${otherPatient.id}/reports?date=${selectedDate}`,
    );
    expect(unknownAccess.status).toBe(404);
    expect(unknownAccess.body.error.message).toBe("Patient not found.");
    expect(unknownReport.status).toBe(404);
    expect(unknownReport.body.error.message).toBe("Patient not found.");

    const accessId = (await patient.agent.get("/api/access")).body.access[0].id;
    expect(
      (
        await otherPatient.agent
          .delete(`/api/access/${accessId}`)
          .set("Origin", appOrigin)
          .send({})
      ).status,
    ).toBe(404);
    expect(
      (
        await patient.agent
          .delete(`/api/access/${accessId}`)
          .set("Origin", appOrigin)
          .send({})
      ).status,
    ).toBe(204);
    expect((await patient.agent.get("/api/access")).body.access).toEqual([]);

    const revokedReadings = await doctor.agent.get(
      `/api/doctor/patients/${patient.id}/readings?date=${selectedDate}`,
    );
    const revokedReport = await doctor.agent.get(
      `/api/doctor/patients/${patient.id}/reports?date=${selectedDate}`,
    );
    expect(revokedReadings.status).toBe(404);
    expect(revokedReport.status).toBe(404);

    const relinked = await grantAccess(patient);
    expect(relinked.status).toBe(200);
    expect((await patient.agent.get("/api/access")).body.access).toHaveLength(
      1,
    );
  });
});
