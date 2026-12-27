/**
 * Helpers for the image picker, which reads `type`, `size` and `name` off the
 * chosen files and then clears the input.
 */

/** A File of the requested type and size, without allocating that many bytes. */
export function makeFile(name: string, type: string, sizeInBytes = 1024): File {
  const file = new File(['x'], name, { type });

  Object.defineProperty(file, 'size', { value: sizeInBytes });

  return file;
}

/** The change event an `<input type="file">` emits for `files`. */
export function fileSelectEvent(files: File[]): Event {
  const input = { files, value: 'C:\\fakepath\\chosen.jpg' };

  return { target: input } as unknown as Event;
}

/** The value `input.value` was left at, to check the picker was reset. */
export function inputValueOf(event: Event): string {
  return (event.target as unknown as { value: string }).value;
}
