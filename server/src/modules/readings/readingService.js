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

export function createReadingService({ readingRepository, clock }) {
  return {
    async create({ userId, reading_date, slot, value }) {
      validateReadingInput({ reading_date, slot, value }, clock);

      return readingRepository.withDayLock(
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
    },

    async update({ id, userId, reading_date, slot, value }) {
      validateReadingInput({ reading_date, slot, value }, clock);

      return readingRepository.withDayLock(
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
    },

    async delete({ id, userId }) {
      if (!(await readingRepository.deleteOwned(id, userId))) {
        throw new NotFoundError("Reading not found.");
      }
    },

    async list({ userId, date }) {
      validateDate(date, clock, "date");
      return readingRepository.listForDay(userId, date);
    },
  };
}
