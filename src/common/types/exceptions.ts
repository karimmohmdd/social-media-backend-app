export class ApplicationException extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number, cause?: unknown) {
    super(message, { cause });
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

export class BadRequestException extends ApplicationException {
  constructor(message = "Bad Request", cause?: unknown) {
    super(message, 400, cause);
  }
}

export class NotFoundException extends ApplicationException {
  constructor(message = "Not Found", cause?: unknown) {
    super(message, 404, cause);
  }
}

export class UnAuthorizedException extends ApplicationException {
  constructor(message = "UnAuthorized", cause?: unknown) {
    super(message, 401, cause);
  }
}

export class ConflictException extends ApplicationException {
  constructor(message = "Conflict", cause?: unknown) {
    super(message, 409, cause);
  }
}

export class ForbiddenException extends ApplicationException {
  constructor(message = "Forbidden", cause?: unknown) {
    super(message, 403, cause);
  }
}
