import { MAX, MAX_PER_DAY, MIN } from "../../domain/limits.js";
import { buildReadingMessage } from "../../domain/readingMessages.js";
import { READING_SLOTS } from "../../domain/slots.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors.js";

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number(value.slice(0, 4)) >= 1 &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function validateValue(value) {
  if (value === undefined || value === null) {
    throw new ValidationError(buildReadingMessage("valueMissing"), "value");
  }

  if (!Number.isInteger(value) || value < MIN || value > MAX) {
    throw new ValidationError(buildReadingMessage("valueInvalid"), "value");
  }
}

function validateDate(readingDate, clock, field) {
  if (!isValidDate(readingDate)) {
    throw new ValidationError(buildReadingMessage("dateInvalid"), field);
  }

  if (readingDate > clock.today()) {
    throw new ValidationError(buildReadingMessage("dateFuture"), field);
  }
}

function validateSlot(slot) {
  if (!READING_SLOTS.includes(slot)) {
    throw new ValidationError(buildReadingMessage("slotInvalid"), "slot");
  }
}

function validateReadingInput({ value, reading_date, slot }, clock) {
  validateValue(value);
  validateDate(reading_date, clock, "reading_date");
  validateSlot(slot);
}

export function createReadingService({
  readingRepository,
  clock,
  onChange = async () => {},
  auditLogger = { log: async () => {} },
}) {
  return {
    async create({ userId, reading_date, slot, value, auditContext = {} }) {
      validateReadingInput({ reading_date, slot, value }, clock);

      const reading = await readingRepository.withDayLock(
        { userId, reading_date, slot },
        async (transactionRepository) => {
          const count = await transactionRepository.countForDay();
          if (count >= MAX_PER_DAY) {
            throw new ValidationError(
              buildReadingMessage("dayLimit"),
              "reading_date",
            );
          }

          if (await transactionRepository.hasSlot()) {
            throw new ConflictError(
              buildReadingMessage("slotDuplicate", slot),
              "slot",
            );
          }

          return transactionRepository.create({ value });
        },
      );
      await onChange(userId);
      await auditLogger.log({
        userId,
        action: "reading.created",
        resourceType: "reading",
        resourceId: reading.id,
        ip: auditContext.ip,
        userAgent: auditContext.userAgent,
      });
      return reading;
    },

    async update({ id, userId, reading_date, slot, value, auditContext = {} }) {
      validateReadingInput({ reading_date, slot, value }, clock);

      const reading = await readingRepository.withDayLock(
        { userId, reading_date, slot },
        async (transactionRepository) => {
          const existing = await transactionRepository.findOwnedForUpdate(id);
          if (!existing) throw new NotFoundError("Reading not found.");

          const count = await transactionRepository.countForDay(id);
          if (count >= MAX_PER_DAY) {
            throw new ValidationError(
              buildReadingMessage("dayLimit"),
              "reading_date",
            );
          }

          if (await transactionRepository.hasSlot(id)) {
            throw new ConflictError(
              buildReadingMessage("slotDuplicate", slot),
              "slot",
            );
          }

          const reading = await transactionRepository.updateOwned(id, {
            value,
          });
          if (!reading) throw new NotFoundError("Reading not found.");
          return reading;
        },
      );
      await onChange(userId);
      await auditLogger.log({
        userId,
        action: "reading.updated",
        resourceType: "reading",
        resourceId: reading.id,
        ip: auditContext.ip,
        userAgent: auditContext.userAgent,
      });
      return reading;
    },

    async delete({ id, userId, auditContext = {} }) {
      if (!(await readingRepository.deleteOwned(id, userId))) {
        throw new NotFoundError("Reading not found.");
      }
      await onChange(userId);
      await auditLogger.log({
        userId,
        action: "reading.deleted",
        resourceType: "reading",
        resourceId: id,
        ip: auditContext.ip,
        userAgent: auditContext.userAgent,
      });
    },

    async list({ userId, date, page = 1, limit = 20 }) {
      if (date !== undefined) {
        validateDate(date, clock, "date");
        return readingRepository.listForDay(userId, date);
      }

      if (!Number.isSafeInteger(page) || page < 1) {
        throw new ValidationError(
          "Page must be a positive whole number.",
          "page",
        );
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new ValidationError("Limit must be between 1 and 100.", "limit");
      }

      const offset = (page - 1) * limit;
      if (!Number.isSafeInteger(offset)) {
        throw new ValidationError(
          "Page must be a positive whole number.",
          "page",
        );
      }

      const { data, total } = await readingRepository.listPageForUser(userId, {
        limit,
        offset,
      });

      return {
        data,
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      };
    },
  };
}
