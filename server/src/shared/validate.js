import { ValidationError } from "./errors.js";

export function validate(schemas) {
  return (req, _res, next) => {
    for (const section of ["body", "query", "params"]) {
      const schema = schemas[section];
      if (!schema) continue;

      const result = schema.safeParse(req[section]);
      if (!result.success) {
        if (
          result.error.issues.some(
            (issue) => issue.code === "unrecognized_keys",
          )
        ) {
          return next(new ValidationError("Invalid request."));
        }
        const issue = result.error.issues[0];
        const field = issue.path.length ? issue.path.join(".") : undefined;
        return next(new ValidationError(issue.message, field));
      }

      if (section !== "query") req[section] = result.data;
    }

    return next();
  };
}
