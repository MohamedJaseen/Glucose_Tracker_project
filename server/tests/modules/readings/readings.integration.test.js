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
    await truncate(container.db, ["session", "readings", "users"]);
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
      .set("Origin", appOrigin);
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
    expect(forgedCreate.status).toBe(201);
    expect(forgedCreate.body.reading.user_id).toBe(other.userId);

    const otherList = await other.agent.get(
      `/api/readings?date=${readingDate}`,
    );
    expect(otherList.body.readings.map(({ id }) => id)).toEqual([
      forgedCreate.body.reading.id,
    ]);
    expect(otherList.body.readings.map(({ id }) => id)).not.toContain(
      readingId,
    );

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
    expect(deletion.status).toBe(404);
    expect(deletion.body.error.message).toBe("Reading not found.");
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
});
