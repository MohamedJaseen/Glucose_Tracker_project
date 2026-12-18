import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { testApp, truncate } from "../../helpers/testApp.js";

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:5173";
const password = "correct horse battery";
const readingDate = "2020-01-02";

describe.skipIf(!hasTestDatabase)("Account API (PostgreSQL)", () => {
  let container;

  beforeAll(() => {
    container = testApp();
  });

  beforeEach(async () => {
    await truncate(container.db, [
      "audit_logs",
      "session",
      "readings",
      "users",
    ]);
  });

  afterAll(async () => {
    await container?.close();
  });

  async function createUser(email) {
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
    return { agent, userId: registration.body.user.id };
  }

  async function createReading(agent, slot) {
    return agent
      .post("/api/readings")
      .set("Origin", appOrigin)
      .send({ reading_date: readingDate, slot, value: 123 });
  }

  it("exports only caller data and deletion removes data and sessions", async () => {
    const caller = await createUser("export-caller@example.com");
    const other = await createUser("export-other@example.com");
    expect((await createReading(caller.agent, "morning_fasting")).status).toBe(
      201,
    );
    expect((await createReading(other.agent, "after_lunch")).status).toBe(201);

    const exported = await caller.agent.get("/api/account/export");
    expect(exported.status).toBe(200);
    expect(exported.headers["content-disposition"]).toContain(
      'attachment; filename="sweety-data.json"',
    );
    expect(exported.body.profile).toMatchObject({
      id: caller.userId,
      email: "export-caller@example.com",
      role: "patient",
    });
    expect(exported.body.profile).not.toHaveProperty("password_hash");
    expect(exported.body.readings).toHaveLength(1);
    expect(exported.body.readings[0].slot).toBe("morning_fasting");
    expect(JSON.stringify(exported.body)).not.toContain(
      "export-other@example.com",
    );

    const wrongPassword = await caller.agent
      .delete("/api/account")
      .set("Origin", appOrigin)
      .send({ currentPassword: "incorrect password" });
    expect(wrongPassword.status).toBe(400);
    expect(wrongPassword.body.error.field).toBe("currentPassword");

    const deleted = await caller.agent
      .delete("/api/account")
      .set("Origin", appOrigin)
      .send({ currentPassword: password });
    expect(deleted.status).toBe(204);

    const { rows: userRows } = await container.db.query(
      "SELECT id FROM users WHERE id = $1",
      [caller.userId],
    );
    const { rows: callerReadingRows } = await container.db.query(
      "SELECT id FROM readings WHERE user_id = $1",
      [caller.userId],
    );
    const { rows: otherReadingRows } = await container.db.query(
      "SELECT id FROM readings WHERE user_id = $1",
      [other.userId],
    );
    const { rows: sessions } = await container.db.query(
      `SELECT sid FROM "session" WHERE sess->>'userId' = $1`,
      [caller.userId],
    );
    const { rows: auditRows } = await container.db.query(
      `SELECT action, user_id FROM audit_logs
       WHERE user_id = $1 AND action IN ('data.exported', 'account.deleted')
       ORDER BY created_at`,
      [caller.userId],
    );

    expect(userRows).toHaveLength(0);
    expect(callerReadingRows).toHaveLength(0);
    expect(otherReadingRows).toHaveLength(1);
    expect(sessions).toHaveLength(0);
    expect(auditRows.map(({ action }) => action)).toEqual([
      "data.exported",
      "account.deleted",
    ]);
    expect((await caller.agent.get("/api/auth/me")).status).toBe(401);
  });

  it("rejects account deletion bodies with mass-assignment fields", async () => {
    const caller = await createUser("mass-assignment@example.com");
    const response = await caller.agent
      .delete("/api/account")
      .set("Origin", appOrigin)
      .send({
        currentPassword: password,
        role: "doctor",
        userId: caller.userId,
      });
    const { rows } = await container.db.query(
      "SELECT id FROM users WHERE id = $1",
      [caller.userId],
    );

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Invalid request.");
    expect(rows).toHaveLength(1);
  });
});
