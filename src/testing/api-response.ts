/**
 * Builders for the envelope every BuildTrack endpoint returns:
 * `{ success, message, data }`.
 */

export interface Envelope<T> {
  success: boolean;
  message: string;
  data: T | null;
}

/** A successful envelope carrying `data`. */
export function ok<T>(data: T, message = 'Request completed.'): Envelope<T> {
  return { success: true, message, data };
}

/** A successful envelope with no payload, as the write endpoints return. */
export function okEmpty(message = 'Request completed.'): Envelope<null> {
  return { success: true, message, data: null };
}

/**
 * An envelope the server answered with HTTP 200 but `success: false`. Every
 * caller has to handle this separately from a transport error.
 */
export function failure(message = 'Something went wrong.'): Envelope<never> {
  return { success: false, message, data: null };
}
