import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { testApp, truncate } from "../../helpers/testApp.js";

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:5173";
const password = "correct horse battery";

describe.skipIf(!hasTestDatabase)("Authentication API (PostgreSQL)", () => {
  let container;

  beforeAll(() => {
    container = testApp();
  });

  beforeEach(async () => {
    await truncate(container.db, ["audit_logs", "session", "users"]);
  });

  afterAll(async () => {
    await container?.close();
  });

  function register(agent, overrides = {}) {
    return agent
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({
        name: "Patient",
        email: "patient@example.com",
        password,
        ...overrides,
      });
  }

  it("TC-002 returns 409 for a duplicate email", async () => {
    const agent = request.agent(container.app);
    expect((await register(agent)).status).toBe(201);
    const duplicate = await register(agent, { name: "Another Patient" });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("CONFLICT");
  });

  it("TC-003 stores a password hash and never returns it", async () => {
    const response = await register(request.agent(container.app));
    const { rows } = await container.db.query(
      "SELECT password_hash FROM users WHERE email = $1",
      ["patient@example.com"],
    );

    expect(response.status).toBe(201);
    expect(response.body.user).not.toHaveProperty("password_hash");
    expect(rows[0].password_hash).not.toBe(password);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  it("TC-004 returns identical responses for an unknown email and a wrong password", async () => {
    await register(request.agent(container.app));
    const unknown = await request(container.app)
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email: "unknown@example.com", password });
    const wrongPassword = await request(container.app)
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email: "patient@example.com", password: "incorrect password" });

    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrongPassword.body);
    expect(unknown.body.error.message).toBe("Invalid email or password.");
  });

  it("TC-001 rejects a role supplied at registration without creating a user", async () => {
    const response = await register(request.agent(container.app), {
      role: "doctor",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Invalid request.");
    const { rows } = await container.db.query(
      "SELECT COUNT(*)::int AS count FROM users",
    );
    expect(rows[0].count).toBe(0);
  });

  it("TC-009 enforces password length in UTF-8 bytes", async () => {
    const agent = request.agent(container.app);
    const tooShort = await register(agent, { password: "1234567" });
    const tooLong = await register(agent, { password: `${"😀".repeat(18)}a` });

    expect(tooShort.status).toBe(400);
    expect(tooShort.body.error.field).toBe("password");
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.field).toBe("password");
  });

  it("TC-005/006 checks session cookie flags and destroys the session on logout", async () => {
    const agent = request.agent(container.app);
    await register(agent);
    const login = await agent
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email: "patient@example.com", password });

    expect(login.status).toBe(200);
    expect(login.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(login.headers["set-cookie"][0]).toContain("SameSite=Lax");
    expect((await agent.get("/api/auth/me")).status).toBe(200);
    expect(
      (await agent.post("/api/auth/logout").set("Origin", appOrigin).send({}))
        .status,
    ).toBe(204);
    const { rows: auditRows } = await container.db.query(
      `SELECT action, user_id FROM audit_logs
       WHERE user_id = $1 AND action = 'logout'`,
      [login.body.user.id],
    );
    expect(auditRows).toEqual([
      { action: "logout", user_id: login.body.user.id },
    ]);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("TC-007 rejects access to the protected endpoint without a session", async () => {
    const response = await request(container.app).get("/api/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a session whose database expiry has passed", async () => {
    const agent = request.agent(container.app);
    await register(agent);
    const login = await agent
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email: "patient@example.com", password });
    const cookie = decodeURIComponent(login.headers["set-cookie"][0]);
    const sessionId = cookie.match(/sweety\.sid=s:([^.;]+)/)?.[1];
    expect(sessionId).toBeTruthy();
    await container.db.query(
      `UPDATE "session" SET "expire" = now() - interval '1 minute'
       WHERE "sid" = $1`,
      [sessionId],
    );

    const expiredRequest = await agent.get("/api/auth/me");
    expect(expiredRequest.status).toBe(401);
    expect(expiredRequest.body.error.code).toBe("UNAUTHORIZED");
  });

  it("TC-008 rejects state-changing requests from an untrusted origin", async () => {
    const response = await request(container.app)
      .post("/api/auth/register")
      .set("Origin", "https://attacker.example")
      .send({ name: "Patient", email: "patient@example.com", password });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("writes failed-login audit events with an email hash and no raw email", async () => {
    const email = "unknown-audit@example.com";
    const response = await request(container.app)
      .post("/api/auth/login")
      .set("Origin", appOrigin)
      .send({ email, password });
    const { rows } = await container.db.query(
      `SELECT action, resource_type, user_id, ip, user_agent, email_hash
       FROM audit_logs WHERE action = 'login.failure'`,
    );

    expect(response.status).toBe(401);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: "login.failure",
      resource_type: "authentication",
      user_id: null,
    });
    expect(rows[0].email_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(rows[0].email_hash).not.toContain(email);
    expect(JSON.stringify(rows[0])).not.toContain(email);
  });

  it("rejects SQL-like email input without changing the user table", async () => {
    const response = await request(container.app)
      .post("/api/auth/register")
      .set("Origin", appOrigin)
      .send({
        name: "Injection",
        email: "person@example.com' OR 1=1 --",
        password,
      });
    const { rows } = await container.db.query(
      "SELECT COUNT(*)::int AS count FROM users",
    );

    expect(response.status).toBe(400);
    expect(rows[0].count).toBe(0);
  });
});
