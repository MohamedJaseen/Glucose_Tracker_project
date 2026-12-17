import { useEffect, useState } from "react";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Select } from "../../components/ui/Select.jsx";
import { READING_SLOTS } from "./slots.js";

const EMPTY_FORM = { slot: "", value: "" };

export function ReadingForm({
  date,
  readings,
  editingReading,
  mutationError,
  isPending,
  onSubmit,
  onCancel,
  onClearError,
}) {
  const [values, setValues] = useState(EMPTY_FORM);
  const [clientValueError, setClientValueError] = useState(null);

  useEffect(() => {
    setClientValueError(null);
    setValues(
      editingReading
        ? { slot: editingReading.slot, value: String(editingReading.value) }
        : EMPTY_FORM,
    );
  }, [date, editingReading]);

  function updateField(event) {
    setClientValueError(null);
    onClearError();
    setValues((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (values.value === "") {
      setClientValueError("Please enter a glucose value.");
      return;
    }

    const value = Number(values.value);
    if (!Number.isInteger(value) || value < 40 || value > 600) {
      setClientValueError("Value must be between 40 and 600 mg/dl.");
      return;
    }

    onSubmit({
      ...(editingReading ? { id: editingReading.id } : {}),
      reading_date: date,
      slot: values.slot,
      value,
    });
  }

  const fieldError = (field) =>
    mutationError?.field === field ? mutationError.message : undefined;
  const usedSlots = new Set(readings.map(({ slot }) => slot));

  return (
    <section className="content-card" aria-labelledby="reading-form-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {editingReading ? "Make a change" : "New entry"}
          </p>
          <h2 id="reading-form-title">
            {editingReading ? "Edit reading" : "Add a reading"}
          </h2>
        </div>
      </div>
      {mutationError && !mutationError.field && (
        <Alert className="form-alert">{mutationError.message}</Alert>
      )}
      <form className="reading-form" onSubmit={handleSubmit}>
        <Select
          id="reading-slot"
          name="slot"
          label="Time of day"
          required
          value={values.slot}
          error={fieldError("slot")}
          onChange={updateField}
        >
          <option value="" disabled>
            Choose a time
          </option>
          {READING_SLOTS.map(({ value, label }) => (
            <option
              key={value}
              value={value}
              disabled={usedSlots.has(value) && editingReading?.slot !== value}
            >
              {label}
              {usedSlots.has(value) && editingReading?.slot !== value
                ? " — already recorded"
                : ""}
            </option>
          ))}
        </Select>
        <Input
          id="reading-value"
          name="value"
          label="Glucose value"
          type="number"
          step="any"
          aria-required="true"
          inputMode="numeric"
          placeholder="e.g. 105"
          value={values.value}
          error={fieldError("value") ?? clientValueError}
          onChange={updateField}
        />
        <p className="field-hint">Whole numbers from 40 to 600 mg/dl.</p>
        <div className="form-actions">
          <Button type="submit" disabled={isPending || !values.slot}>
            {isPending
              ? "Saving…"
              : editingReading
                ? "Save changes"
                : "Add reading"}
          </Button>
          {editingReading && (
            <Button variant="secondary" onClick={onCancel} disabled={isPending}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
