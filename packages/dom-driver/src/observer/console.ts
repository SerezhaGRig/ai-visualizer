/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Console Error Capture                       */
/*                                                                      */
/*  Monkey-patches console.error and listens for unhandled errors to    */
/*  provide readConsoleErrors() for AI diagnostics.                     */
/* ------------------------------------------------------------------ */

const capturedErrors: { timestamp: string, message: string }[] = [];

// Monkey-patch console.error to capture JS errors
const originalConsoleError = console.error;
console.error = function (...args) {
  const msg = args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
  capturedErrors.push({ timestamp: new Date().toISOString(), message: msg });
  if (capturedErrors.length > 50) capturedErrors.shift();
  originalConsoleError.apply(console, args);
};

window.addEventListener('error', (event) => {
  capturedErrors.push({ timestamp: new Date().toISOString(), message: event.message || 'Unknown error' });
  if (capturedErrors.length > 50) capturedErrors.shift();
});

window.addEventListener('unhandledrejection', (event) => {
  capturedErrors.push({ timestamp: new Date().toISOString(), message: event.reason?.message || String(event.reason) || 'Unhandled Promise Rejection' });
  if (capturedErrors.length > 50) capturedErrors.shift();
});

export function readConsoleErrors(): unknown {
  return [...capturedErrors];
}
