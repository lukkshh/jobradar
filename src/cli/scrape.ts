import { productionRegistry } from '../scrapers/engine/registry';
import { runSelected, type RunOptions } from '../scrapers/engine/runner';
import { openScrapeStore } from '../database/scrape-store';
import { validateFilter, type JobFilter } from '../taxonomy/classifier';

const usage = `Jobradar scraper CLI
Usage: pnpm scrape [--source SLUG] [--category ID] [--role ID] [--skills ID,ID] [--match all|any] [--seniority ID] [--employment ID] [--remote] [--dry-run] [--limit N] [--force-refresh] [--verbose] [--json] [--list-sources] [--help]
No real sources are registered yet. Jobs.ge and HR.ge adapters are future work.`;
function parseArgs(
  args: string[],
): RunOptions & { sources?: string[]; listSources?: boolean; help?: boolean } {
  const options: RunOptions & {
    sources?: string[];
    listSources?: boolean;
    help?: boolean;
  } = {};
  const filter: JobFilter = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--source') {
      const value = args[++i];
      if (!value || value.startsWith('--'))
        throw new Error('--source requires a slug.');
      (options.sources ??= []).push(value);
    } else if (arg === '--limit') {
      const value = args[++i];
      if (!value || !/^[1-9]\d*$/.test(value))
        throw new Error('--limit requires a positive integer.');
      options.limit = Number(value);
      if (!Number.isSafeInteger(options.limit))
        throw new Error('Limit is too large.');
    } else if (arg === '--dry-run') options.dryRun = true;
    else if (
      [
        '--category',
        '--role',
        '--skills',
        '--seniority',
        '--employment',
      ].includes(arg)
    ) {
      const value = args[++i];
      if (!value || value.startsWith('--'))
        throw new Error(`${arg} requires an identifier.`);
      const ids = value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      if (!ids.length) throw new Error(`${arg} requires an identifier.`);
      const key = (
        {
          '--category': 'categories',
          '--role': 'roles',
          '--skills': 'skills',
          '--seniority': 'seniority',
          '--employment': 'employment',
        } as const
      )[arg as '--category'];
      filter[key] = [...(filter[key] ?? []), ...ids];
    } else if (arg === '--match') {
      const value = args[++i];
      if (value !== 'all' && value !== 'any')
        throw new Error('--match must be all or any.');
      filter.match = value;
    } else if (arg === '--remote') filter.remote = true;
    else if (arg === '--force-refresh') options.forceRefresh = true;
    else if (arg === '--verbose') options.verbose = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--list-sources') options.listSources = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  options.filter = validateFilter(filter);
  return options;
}
async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage);
    return;
  }
  if (options.listSources) {
    const sources = productionRegistry
      .list()
      .map((source) => ({ slug: source.slug, enabled: source.enabled }));
    console.log(
      options.json
        ? JSON.stringify(sources)
        : sources.length
          ? sources
              .map(
                (source) =>
                  `${source.slug}: ${source.enabled ? 'enabled' : 'disabled'}`,
              )
              .join('\n')
          : 'No source adapters are registered.',
    );
    return;
  }
  const selected = productionRegistry.select(options.sources);
  if (!selected.length) {
    console.log(options.json ? '[]' : 'No source adapters are available.');
    return;
  }
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  const store = await openScrapeStore({ readonly: options.dryRun });
  try {
    const results = await runSelected(
      productionRegistry,
      { ...options, signal: controller.signal },
      store,
    );
    console.log(
      options.json
        ? JSON.stringify(results)
        : results
            .map(
              (result) =>
                `${result.source}: ${result.status}, ${result.stats.inserted} inserted, ${result.stats.failed} failed`,
            )
            .join('\n'),
    );
    process.exitCode = results.some((result) => result.status === 'cancelled')
      ? 130
      : results.some((result) => result.status === 'failed')
        ? 2
        : results.some((result) => result.status === 'partial')
          ? 1
          : 0;
  } finally {
    await store?.close();
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
  }
}
main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Scrape command failed.',
  );
  process.exitCode = 2;
});
