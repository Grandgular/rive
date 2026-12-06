import { RiveErrorCode, formatErrorMessage } from '../utils/error-codes';

/**
 * Options for constructing a RiveLoadError with detailed context.
 */
export interface RiveErrorOptions {
  message: string;
  code?: RiveErrorCode;
  suggestion?: string;
  docsUrl?: string;
  cause?: unknown;
}

/**
 * Error thrown when Rive animation fails to load.
 * Supports legacy constructor for backward compatibility.
 */
export class RiveLoadError extends Error {
  public readonly code?: RiveErrorCode;
  public readonly suggestion?: string;
  public readonly docsUrl?: string;
  public readonly originalError?: Error;

  constructor(
    messageOrOptions: string | RiveErrorOptions,
    originalError?: unknown,
  ) {
    if (typeof messageOrOptions === 'string') {
      // Legacy constructor: new RiveLoadError(message, originalError)
      super(messageOrOptions);
      this.originalError =
        originalError instanceof Error ? originalError : undefined;
    } else {
      // New constructor: new RiveLoadError(options)
      super(messageOrOptions.message);
      this.code = messageOrOptions.code;
      this.suggestion = messageOrOptions.suggestion;
      this.docsUrl = messageOrOptions.docsUrl;
      this.originalError =
        messageOrOptions.cause instanceof Error
          ? messageOrOptions.cause
          : undefined;
    }
    this.name = 'RiveLoadError';
  }
}

/**
 * Error thrown when validation fails (e.g. missing artboard/animation/input).
 * These errors are typically non-fatal but indicate a configuration mismatch.
 */
export class RiveValidationError extends Error {
  constructor(
    message: string,
    public readonly code: RiveErrorCode,
    public readonly availableOptions?: string[],
    public readonly suggestion?: string,
  ) {
    super(message);
    this.name = 'RiveValidationError';
  }
}

/**
 * Build a RiveValidationError for the given code.
 * The message is derived from the code and params unless `options.message` is set.
 */
export function createValidationError(
  code: RiveErrorCode,
  params: Record<string, string> = {},
  options?: { message?: string; availableOptions?: string[] },
): RiveValidationError {
  return new RiveValidationError(
    options?.message ?? formatErrorMessage(code, params),
    code,
    options?.availableOptions,
  );
}
