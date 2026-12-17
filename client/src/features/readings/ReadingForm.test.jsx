import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReadingForm } from "./ReadingForm.jsx";

afterEach(() => {
  cleanup();
});

function renderReadingForm(props = {}) {
  const onSubmit = vi.fn();
  render(
    <ReadingForm
      date="2026-10-15"
      readings={[]}
      editingReading={null}
      mutationError={null}
      isPending={false}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
      onClearError={vi.fn()}
      {...props}
    />,
  );
  fireEvent.change(screen.getByLabelText("Time of day"), {
    target: { value: "after_lunch" },
  });
  return { onSubmit };
}

function submitForm() {
  fireEvent.click(screen.getByRole("button", { name: "Add reading" }));
}

describe("ReadingForm validation", () => {
  it("TC-023 shows a required-value error without submitting", () => {
    const { onSubmit } = renderReadingForm();

    submitForm();

    expect(screen.getByLabelText("Glucose value")).toHaveAccessibleDescription(
      "Please enter a glucose value.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(["39", "601", "120.5"])(
    "TC-024 shows a range error for invalid value %s without submitting",
    (value) => {
      const { onSubmit } = renderReadingForm();
      fireEvent.change(screen.getByLabelText("Glucose value"), {
        target: { value },
      });

      submitForm();

      expect(
        screen.getByLabelText("Glucose value"),
      ).toHaveAccessibleDescription("Value must be between 40 and 600 mg/dl.");
      expect(onSubmit).not.toHaveBeenCalled();
    },
  );

  it("TC-025 shows server value errors inline", () => {
    renderReadingForm({
      mutationError: {
        field: "value",
        message: "Value must be between 40 and 600 mg/dl.",
      },
    });

    expect(screen.getByLabelText("Glucose value")).toHaveAccessibleDescription(
      "Value must be between 40 and 600 mg/dl.",
    );
  });

  it("TC-026 submits valid readings with a numeric value and selected date", () => {
    const { onSubmit } = renderReadingForm();
    fireEvent.change(screen.getByLabelText("Glucose value"), {
      target: { value: "145" },
    });

    submitForm();

    expect(onSubmit).toHaveBeenCalledWith({
      reading_date: "2026-10-15",
      slot: "after_lunch",
      value: 145,
    });
  });
});
