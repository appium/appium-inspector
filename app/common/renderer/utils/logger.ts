class Logger {
  debug(...args: unknown[]): void {
    console.debug(...args); // oxlint-disable-line no-console
  }

  info(...args: unknown[]): void {
    console.info(...args); // oxlint-disable-line no-console
  }

  warn(...args: unknown[]): void {
    console.warn(...args); // oxlint-disable-line no-console
  }

  error(...args: unknown[]): void {
    console.error(...args); // oxlint-disable-line no-console
  }
}

export const log = new Logger();
