import type { ScraperLogger } from './contracts';

export function createLogger(
  source: string,
  runId: string,
  options: { json?: boolean; verbose?: boolean } = {},
): ScraperLogger {
  const write = (
    level: string,
    event: string,
    fields: Record<string, unknown> = {},
  ) => {
    if (level === 'debug' && !options.verbose) return;
    const record = {
      timestamp: new Date().toISOString(),
      level,
      source,
      runId,
      event,
      ...fields,
    };
    const output = options.json
      ? JSON.stringify(record)
      : `[${record.timestamp}] ${level.toUpperCase()} ${source} ${event}`;
    // Diagnostics stay on stderr so CLI JSON results remain parseable.
    process.stderr.write(`${output}\n`);
  };
  return {
    debug: (e, f) => write('debug', e, f),
    info: (e, f) => write('info', e, f),
    warn: (e, f) => write('warn', e, f),
    error: (e, f) => write('error', e, f),
  };
}
