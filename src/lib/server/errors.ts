export class DomainError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = "REQUEST_FAILED", details?: unknown) {
    super(message);
    this.name = "DomainError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound(what = "That item"): DomainError {
  return new DomainError(404, `${what} could not be found.`, "NOT_FOUND");
}

export function forbidden(message = "You do not have permission to do that."): DomainError {
  return new DomainError(403, message, "FORBIDDEN");
}

export function conflict(message: string, code = "CONFLICT"): DomainError {
  return new DomainError(409, message, code);
}

export function badRequest(message: string, code = "BAD_REQUEST"): DomainError {
  return new DomainError(400, message, code);
}
