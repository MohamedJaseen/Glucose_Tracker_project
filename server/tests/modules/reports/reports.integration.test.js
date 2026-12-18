import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { previousMonth } from "../../../src/domain/dateRanges.js";
import { createClock } from "../../../src/infra/clock.js";
import { testApp, truncate } from "../../helpers/testApp.js";

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:5173";
const password = "correct horse battery";
const reportDate = "2026-10-15";

describe.skipIf(!hasTestDatabase)("Reports API (PostgreSQL)", () => {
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
    return agent;
  }

  async function seedReading(userId, date, slot, value) {
    await container.db.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)`,
      [userId, date, slot, value],
    );
  }

  async function userIdFor(agent) {
    const response = await agent.get("/api/auth/me");
    expect(response.status).toBe(200);
    return response.body.user.id;
  }

  it("TC-018 calculates every period statistic for 15 October 2026", async () => {
    const agent = await createUser("report-owner@example.com");
    const userId = await userIdFor(agent);

    await seedReading(userId, "2026-10-15", "morning_fasting", 100);
    await seedReading(userId, "2026-10-15", "after_breakfast", 200);
    await seedReading(userId, "2026-10-15", "after_lunch", 150);
    await seedReading(userId, "2026-10-01", "morning_fasting", 80);
    await seedReading(userId, "2026-10-10", "after_dinner", 120);
    await seedReading(userId, "2026-09-01", "morning_fasting", 50);
    await seedReading(userId, "2026-09-15", "after_lunch", 250);
    await seedReading(userId, "2026-09-30", "after_dinner", 100);

    const response = await agent.get(`/api/reports?date=${reportDate}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      date: reportDate,
      daily: {
        range: { from: "2026-10-15", to: "2026-10-15" },
        count: 3,
        highest: 200,
        lowest: 100,
        average: 150,
        readings: [
          { id: expect.any(String), slot: "Morning fasting", value: 100 },
          { id: expect.any(String), slot: "After breakfast", value: 200 },
          { id: expect.any(String), slot: "After lunch", value: 150 },
        ],
      },
      monthToDate: {
        range: { from: "2026-10-01", to: "2026-10-15" },
        count: 5,
        highest: 200,
        lowest: 80,
        average: 130,
      },
      previousMonth: {
        range: { from: "2026-09-01", to: "2026-09-30" },
        count: 3,
        highest: 250,
        lowest: 50,
        average: 133.3,
      },
    });
  });

  it("TC-019 defaults to Clock.today and returns empty stats for empty periods", async () => {
    const agent = await createUser("empty-report@example.com");
    const today = createClock({
      timezone: process.env.APP_TIMEZONE ?? "Asia/Kolkata",
    }).today();
    const previousMonthRange = previousMonth(today);

    const response = await agent.get("/api/reports");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      date: today,
      daily: {
        range: { from: today, to: today },
        count: 0,
        highest: null,
        lowest: null,
        average: null,
        readings: [],
      },
      monthToDate: {
        range: { from: `${today.slice(0, 7)}-01`, to: today },
        count: 0,
        highest: null,
        lowest: null,
        average: null,
      },
      previousMonth: {
        range: previousMonthRange,
        count: 0,
        highest: null,
        lowest: null,
        average: null,
      },
    });
  });

  it("TC-020 isolates report aggregates between users", async () => {
    const owner = await createUser("first-report@example.com");
    const other = await createUser("second-report@example.com");
    await seedReading(
      await userIdFor(owner),
      reportDate,
      "morning_fasting",
      100,
    );
    await seedReading(
      await userIdFor(other),
      reportDate,
      "morning_fasting",
      600,
    );

    const ownerReport = await owner.get(`/api/reports?date=${reportDate}`);
    const otherReport = await other.get(`/api/reports?date=${reportDate}`);

    expect(ownerReport.body.daily).toMatchObject({
      count: 1,
      highest: 100,
      lowest: 100,
      average: 100,
    });
    expect(JSON.stringify(ownerReport.body)).not.toContain("600");
    expect(otherReport.body.daily).toMatchObject({
      count: 1,
      highest: 600,
      lowest: 600,
      average: 600,
    });
  });

  it("TC-022 returns only the authenticated user's readings for the selected trend month", async () => {
    const owner = await createUser("trend-owner@example.com");
    const other = await createUser("trend-other@example.com");
    await seedReading(
      await userIdFor(owner),
      "2026-10-01",
      "morning_fasting",
      100,
    );
    await seedReading(await userIdFor(owner), "2026-10-15", "after_lunch", 145);
    await seedReading(
      await userIdFor(owner),
      "2026-11-01",
      "after_dinner",
      160,
    );
    await seedReading(
      await userIdFor(other),
      "2026-10-15",
      "morning_fasting",
      600,
    );

    const response = await owner.get("/api/reports/trend?month=2026-10");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      month: "2026-10",
      readings: [
        {
          date: "2026-10-01",
          slot: "Morning fasting",
          value: 100,
        },
        {
          date: "2026-10-15",
          slot: "After lunch",
          value: 145,
        },
      ],
    });
  });
});
