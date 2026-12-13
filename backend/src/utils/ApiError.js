export class ApiError extends Error {
  /**
   * Structured application error returned consistently by the error handler.
   */
  constructor(statusCode, message, { code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
