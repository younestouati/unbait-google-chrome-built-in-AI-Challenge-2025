/**
 * Creates a debounced function that delays execution until after a specified wait time
 * has elapsed since the last time it was invoked.
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: number | undefined;

  return (...args: Parameters<T>) => {
    // Clear existing timer
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }

    // Set new timer
    timeoutId = window.setTimeout(() => {
      func(...args);
      timeoutId = undefined;
    }, delay);
  };
}

/**
 * Creates a debounced async function that delays execution until after a specified wait time
 * has elapsed since the last time it was invoked. Only the latest call will execute.
 */
export function debounceAsync<T extends (...args: unknown[]) => Promise<unknown>>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: number | undefined;
  let isExecuting = false;

  return (...args: Parameters<T>) => {
    // Clear existing timer
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }

    // Set new timer
    timeoutId = window.setTimeout(async () => {
      if (isExecuting) {
        return;
      }

      try {
        isExecuting = true;
        await func(...args);
      } catch (error) {
        console.error('Error in debounced async function:', error);
      } finally {
        isExecuting = false;
        timeoutId = undefined;
      }
    }, delay);
  };
}