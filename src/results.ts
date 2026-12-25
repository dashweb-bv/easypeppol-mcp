import type { CallToolResult } from '@modelcontextprotocol/server';
import { FileError } from './files.js';
import { ApiError } from './generated/api-error.js';

/** An answer as JSON, which every client and model can read. */
export const answer = (data: object, ...more: string[]): CallToolResult => ({
  content: [JSON.stringify(data), ...more].map((text) => ({
    type: 'text',
    text,
  })),
});

export const failure = (data: object): CallToolResult => ({
  ...answer(data),
  isError: true,
});

/** What went wrong, for the model to solve or to tell. */
export function failed(
  error: unknown,
  onError?: (error: unknown) => void,
): CallToolResult {
  if (error instanceof ApiError) {
    const { message, code, errors, problems, submissionId } = error;
    return failure({
      error: message,
      code,
      // The tool takes the fields of `details` without that name.
      errors: errors?.map(({ field, message: text }) => ({
        field: field.replace(/^details\./, ''),
        message: text.replace(/^details\./, ''),
      })),
      problems,
      submissionId,
      retryAfterSeconds: error.retryAfter,
      requestId: error.requestId,
    });
  }
  if (error instanceof FileError) return failure({ error: error.message });
  onError?.(error);
  return failure({
    error:
      'The API gave no answer, so it is unknown whether this was done. The same call with the same input is safe: it never sends an invoice twice.',
  });
}

/** An object without the fields that are null, which stand for "not given". */
export function withoutNulls<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutNulls) as T;
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, field]) => field !== null)
      .map(([name, field]) => [name, withoutNulls(field)]),
  ) as T;
}

/** The same object with its fields in one order, however a model wrote them. */
export function sorted<T>(value: T): T {
  if (Array.isArray(value)) return value.map(sorted) as T;
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, field]) => [name, sorted(field)]),
  ) as T;
}
