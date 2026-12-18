import { HttpError } from "../lib/errors.js";

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof HttpError) {
    const body = { message: error.message };
    if (error.details !== undefined) body.errors = error.details;
    if (error.status === 422) body.valid = false;
    return res.status(error.status).json(body);
  }

  if (error.code === "P2025") {
    return res.status(404).json({ message: "Not found" });
  }

  console.error(error);
  return res.status(500).json({ message: "Something went wrong. Please try again." });
}
