import "dotenv/config";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { loadEnv } from "../src/config/env.js";
import { createDb } from "../src/infra/db.js";
import { createPasswordHasher } from "../src/modules/auth/passwordHasher.js";
import { createUserRepository } from "../src/modules/auth/userRepository.js";

export function parseArguments(argumentsList) {
  const values = new Map();
  for (let index = 0; index < argumentsList.length; index += 2) {
    const key = argumentsList[index];
    const value = argumentsList[index + 1];
    if (
      !["--email", "--name"].includes(key) ||
      !value ||
      value.startsWith("--")
    ) {
      throw new Error(
        "Usage: npm run create-doctor -- --email <email> --name <name>",
      );
    }
    if (values.has(key)) throw new Error(`Duplicate argument: ${key}`);
    values.set(key, value);
  }
  if (values.size !== 2) {
    throw new Error(
      "Usage: npm run create-doctor -- --email <email> --name <name>",
    );
  }
  const email = values.get("--email").trim().toLowerCase();
  const name = values.get("--name").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || name.length > 100) {
    throw new Error(
      "Provide a valid email address and a name up to 100 characters.",
    );
  }
  return { email, name };
}

export async function createDoctorAccount({
  userRepository,
  passwordHasher,
  email,
  name,
  password = randomBytes(32).toString("base64url"),
}) {
  const normalizedEmail = email.trim().toLowerCase();
  if (await userRepository.findByEmail(normalizedEmail)) {
    throw new Error("An account with this email already exists.");
  }
  const passwordHash = await passwordHasher.hash(password);
  const user = await userRepository.createDoctor({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
  });
  return { user, password };
}

async function main() {
  const { email, name } = parseArguments(process.argv.slice(2));
  const config = loadEnv();
  const db = createDb(config.databaseUrl);

  try {
    const { user, password } = await createDoctorAccount({
      userRepository: createUserRepository({ db }),
      passwordHasher: createPasswordHasher({ cost: config.bcryptCost }),
      email,
      name,
    });
    console.info(
      `Created doctor ${user.email}. Temporary password: ${password}`,
    );
  } finally {
    await db.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error("Doctor account creation failed:", error.message);
    process.exitCode = 1;
  });
}
