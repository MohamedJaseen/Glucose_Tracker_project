import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";

export function createPasswordHasher({ cost }) {
  const dummyHash = bcrypt.hash(randomBytes(32).toString("hex"), cost);

  return {
    hash(password) {
      return bcrypt.hash(password, cost);
    },
    compare(password, passwordHash) {
      return bcrypt.compare(password, passwordHash);
    },
    async compareDummy(password) {
      return bcrypt.compare(password, await dummyHash);
    },
  };
}
