# Reading business rules

| Rule ID | Rule                                                                                                                                   | Error field and exact message                                             | Test case IDs                   |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------- |
| RD-001  | Missing glucose value is checked first.                                                                                                | `value`: “Please enter a glucose value.”                                  | TC-RD-001                       |
| RD-002  | Glucose value must be an integer from 40 through 600 mg/dl inclusive.                                                                  | `value`: “Value must be between 40 and 600 mg/dl.”                        | TC-RD-002, TC-RD-003, TC-RD-012 |
| RD-003  | Reading date must be a real `YYYY-MM-DD` date and cannot be after `Clock.today()`. Date comparison uses the date strings.              | `reading_date`: “Date cannot be in the future.”                           | TC-RD-004                       |
| RD-004  | A patient may have at most four readings on one date. Check this before checking for a used slot.                                      | `reading_date`: “You can add only 4 readings per day.”                    | TC-RD-005                       |
| RD-005  | A patient may use each reading slot only once per date.                                                                                | `slot`: “You already have a/an {slot label} reading for this date.” (409) | TC-RD-006, TC-RD-007            |
| RD-006  | Slot must be one of the four domain slots.                                                                                             | `slot`: “Please choose a valid reading slot.”                             | TC-RD-008                       |
| RD-007  | All operations are scoped to the authenticated user; non-owned IDs are indistinguishable from missing IDs.                             | —: `404 Reading not found.`                                               | TC-RD-009                       |
| RD-008  | Updates exclude their own reading ID from daily-count and duplicate-slot checks.                                                       | —                                                                         | TC-RD-010                       |
| RD-009  | Concurrent writes for one user/date are serialized, and database uniqueness/check constraints backstop duplicate and value validation. | Conflict/range error envelope                                             | TC-RD-011                       |
| RD-010  | CRUD operations return owned readings in product slot order and update timestamps on changes.                                          | —                                                                         | TC-RD-013                       |

## Test case index

- **TC-RD-001**: missing value wins over an invalid date.
- **TC-RD-002**: below-minimum and above-maximum values fail.
- **TC-RD-003**: fractional and string values fail the whole-number rule.
- **TC-RD-004**: malformed dates and future dates fail validation.
- **TC-RD-005**: at four readings, the daily-limit error wins over an existing slot.
- **TC-RD-006**: duplicate After-lunch slot uses “an” and returns 409.
- **TC-RD-007**: PostgreSQL unique violation maps to the duplicate-slot error.
- **TC-RD-008**: invalid slots fail validation.
- **TC-RD-009**: owner A cannot list, update, or delete owner B's readings; forged `user_id` is ignored.
- **TC-RD-010**: updating a reading excludes its own ID from both checks.
- **TC-RD-011**: concurrent duplicate submissions produce exactly one 201 and one conflict.
- **TC-RD-012**: an invalid value is reported before a future date.
- **TC-RD-013**: create, list in slot order, update, and delete an owned reading.
