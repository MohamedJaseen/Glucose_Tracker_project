import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { testApp, truncate } from "../../helpers/testApp.js";

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:5173";
const password = "correct horse battery";
const readingDate = "2025-01-14";

describe.skipIf(!hasTestDatabase)("Readings API (PostgreSQL)", () => {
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

  function createReading(agent, overrides = {}) {
    return agent
      .post("/api/readings")
      .set("Origin", appOrigin)
      .send({
        reading_date: readingDate,
        slot: "morning_fasting",
        value: 100,
        ...overrides,
      });
  }

  it("TC-015 creates, lists in slot order, updates, and deletes owned readings", async () => {
    const { agent } = await createUser("patient@example.com");
    const laterSlot = await createReading(agent, {
      slot: "after_lunch",
      value: 160,
    });
    const earlierSlot = await createReading(agent, {
      slot: "morning_fasting",
      value: 90,
    });

    expect(laterSlot.status).toBe(201);
    expect(earlierSlot.status).toBe(201);

    const list = await agent.get(`/api/readings?date=${readingDate}`);
    expect(list.status).toBe(200);
    expect(list.body.readings.map(({ slot }) => slot)).toEqual([
      "morning_fasting",
      "after_lunch",
    ]);

    const update = await agent
      .put(`/api/readings/${earlierSlot.body.reading.id}`)
      .set("Origin", appOrigin)
      .send({
        reading_date: readingDate,
        slot: "morning_fasting",
        value: 105,
      });
    expect(update.status).toBe(200);
    expect(update.body.reading.value).toBe(105);

    const deletion = await agent
      .delete(`/api/readings/${laterSlot.body.reading.id}`)
      .set("Origin", appOrigin)
      .send({});
    expect(deletion.status).toBe(204);
    expect(
      (await agent.get(`/api/readings?date=${readingDate}`)).body.readings,
    ).toHaveLength(1);
  });

  it("TC-015 prevents one user from reading, editing, or deleting another user's reading", async () => {
    const owner = await createUser("owner@example.com");
    const other = await createUser("other@example.com");
    const created = await createReading(owner.agent, { value: 140 });
    const readingId = created.body.reading.id;

    const forgedCreate = await createReading(other.agent, {
      slot: "after_dinner",
      user_id: owner.userId,
    });
    expect(forgedCreate.status).toBe(400);
    expect(forgedCreate.body.error.message).toBe("Invalid request.");

    const otherList = await other.agent.get(
      `/api/readings?date=${readingDate}`,
    );
    expect(otherList.body.readings).toEqual([]);

    const edit = await other.agent
      .put(`/api/readings/${readingId}`)
      .set("Origin", appOrigin)
      .send({
        reading_date: readingDate,
        slot: "morning_fasting",
        value: 110,
      });
    const deletion = await other.agent
      .delete(`/api/readings/${readingId}`)
      .set("Origin", appOrigin);

    expect(edit.status).toBe(404);
    expect(edit.body.error.message).toBe("Reading not found.");
    expect(edit.body).toEqual({
      error: { code: "NOT_FOUND", message: "Reading not found." },
    });
    expect(deletion.status).toBe(404);
    expect(deletion.body.error.message).toBe("Reading not found.");
    expect(JSON.stringify(edit.body)).not.toContain("owner@example.com");
    expect(JSON.stringify(deletion.body)).not.toContain("owner@example.com");
    expect(
      (await owner.agent.get(`/api/readings?date=${readingDate}`)).body
        .readings,
    ).toHaveLength(1);
  });

  it("TC-017 allows exactly one of two concurrent duplicate submissions", async () => {
    const { agent } = await createUser("racer@example.com");
    const results = await Promise.all([
      createReading(agent),
      createReading(agent),
    ]);

    expect(results.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(results.filter(({ status }) => status === 409)).toHaveLength(1);
    expect(
      (await agent.get(`/api/readings?date=${readingDate}`)).body.readings,
    ).toHaveLength(1);
  });

  it("TC-021 paginates all owned readings newest-first when date is omitted", async () => {
    const owner = await createUser("pagination-owner@example.com");
    const other = await createUser("pagination-other@example.com");
    await createReading(owner.agent, {
      reading_date: "2025-01-12",
      slot: "morning_fasting",
    });
    await createReading(owner.agent, {
      reading_date: "2025-01-14",
      slot: "after_lunch",
    });
    await createReading(owner.agent, {
      reading_date: "2025-01-13",
      slot: "after_breakfast",
    });
    await createReading(other.agent, {
      reading_date: "2025-01-15",
      slot: "morning_fasting",
    });

    const firstPage = await owner.agent.get("/api/readings?page=1&limit=2");
    const secondPage = await owner.agent.get("/api/readings?page=2&limit=2");

    expect(firstPage.status).toBe(200);
    expect(firstPage.body).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    expect(firstPage.body.data.map(({ reading_date }) => reading_date)).toEqual(
      ["2025-01-14", "2025-01-13"],
    );
    expect(secondPage.body).toMatchObject({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    expect(
      secondPage.body.data.map(({ reading_date }) => reading_date),
    ).toEqual(["2025-01-12"]);
  });

  it("rejects forged fields and SQL-like input without changing readings", async () => {
    const { agent } = await createUser("security-input@example.com");
    const forged = await createReading(agent, {
      userId: "00000000-0000-0000-0000-000000000001",
      id: "00000000-0000-0000-0000-000000000002",
    });
    const badDate = await createReading(agent, {
      reading_date: "2025-01-14' OR 1=1 --",
    });
    const badSlot = await createReading(agent, {
      slot: "morning_fasting' OR 1=1 --",
    });
    const badValue = await createReading(agent, {
      value: "100; DROP TABLE readings; --",
    });
    const { rows } = await container.db.query(
      "SELECT COUNT(*)::int AS count FROM readings",
    );

    for (const response of [forged, badDate, badSlot, badValue]) {
      expect(response.status).toBe(400);
    }
    expect(forged.body.error.message).toBe("Invalid request.");
    expect(rows[0].count).toBe(0);
    const { rows: tableRows } = await container.db.query(
      "SELECT COUNT(*)::int AS count FROM readings",
    );
    expect(tableRows[0].count).toBe(0);
  });

  it("TC-017B serializes eight concurrent writes at the four-reading cap", async () => {
    const { agent } = await createUser("parallel-cap@example.com");
    const slots = [
      "morning_fasting",
      "after_breakfast",
      "after_lunch",
      "after_dinner",
      "morning_fasting",
      "after_breakfast",
      "after_lunch",
      "after_dinner",
    ];
    const results = await Promise.all(
      slots.map((slot, index) =>
        createReading(agent, { slot, value: 100 + index }),
      ),
    );
    const successes = results.filter(({ status }) => status === 201);
    const rejected = results.filter(({ status }) => status !== 201);
    const list = await agent.get(`/api/readings?date=${readingDate}`);
    const { rows } = await container.db.query(
      "SELECT COUNT(*)::int AS count FROM readings",
    );

    expect(successes).toHaveLength(4);
    expect(rejected).toHaveLength(4);
    expect(
      rejected.every(
        ({ status, body }) =>
          status === 400 &&
          body.error.message === "You can add only 4 readings per day.",
      ),
    ).toBe(true);
    expect(list.body.readings).toHaveLength(4);
    expect(rows[0].count).toBe(4);
  });

  it("audits reading create, update, and delete without glucose values", async () => {
    const { agent, userId } = await createUser("audit-readings@example.com");
    const created = await createReading(agent);
    const readingId = created.body.reading.id;
    await agent
      .put(`/api/readings/${readingId}`)
      .set("Origin", appOrigin)
      .send({
        reading_date: readingDate,
        slot: "morning_fasting",
        value: 180,
      });
    await agent
      .delete(`/api/readings/${readingId}`)
      .set("Origin", appOrigin)
      .send({});
    const { rows } = await container.db.query(
      `SELECT action, resource_type, resource_id, user_id, ip, user_agent,
              email_hash
       FROM audit_logs WHERE user_id = $1 ORDER BY created_at`,
      [userId],
    );

    expect(rows.map(({ action }) => action)).toEqual([
      "login.success",
      "reading.created",
      "reading.updated",
      "reading.deleted",
    ]);
    expect(
      rows.every(
        ({ resource_type }) =>
          resource_type === "reading" || resource_type === "authentication",
      ),
    ).toBe(true);
    expect(rows.every(({ email_hash }) => email_hash === null)).toBe(true);
    expect(JSON.stringify(rows)).not.toContain("180");
    expect(rows.every((row) => !("password" in row))).toBe(true);

    await expect(
      container.db.query(
        "UPDATE audit_logs SET action = 'tampered' WHERE user_id = $1",
        [userId],
      ),
    ).rejects.toThrow(/append-only/);
    await expect(
      container.db.query("DELETE FROM audit_logs WHERE user_id = $1", [userId]),
    ).rejects.toThrow(/append-only/);
  });
});
