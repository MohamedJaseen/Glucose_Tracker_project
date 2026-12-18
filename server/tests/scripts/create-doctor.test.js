import { describe, expect, it } from "vitest";
import { parseArguments } from "../../scripts/create-doctor.js";

describe("create-doctor arguments", () => {
  it("accepts an email and a multi-word name", () => {
    expect(
      parseArguments(["--email", "DOCTOR@example.com", "--name", "Dr Example"]),
    ).toEqual({ email: "doctor@example.com", name: "Dr Example" });
  });

  it.each([
    [["--email", "doctor@example.com"], "Usage:"],
    [["--email", "invalid", "--name", "Doctor"], "valid email address"],
    [["--email", "doctor@example.com", "--name", " "], "valid email address"],
    [
      ["--email", "doctor@example.com", "--name", "Doctor", "--role", "doctor"],
      "Usage:",
    ],
  ])("rejects malformed or extra arguments", (args, message) => {
    expect(() => parseArguments(args)).toThrow(message);
  });
});
