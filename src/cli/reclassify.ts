import { openScrapeStore } from '../database/scrape-store';
import { classifyJob } from '../taxonomy/classifier';

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Usage: pnpm reclassify [--dry-run] [--json]');
    return;
  }
  if (args.some((arg) => !['--dry-run', '--json'].includes(arg)))
    throw new Error('Unknown reclassify argument.');
  const dryRun = args.includes('--dry-run');
  const store = await openScrapeStore({ readonly: dryRun });
  if (!store) {
    console.log(
      args.includes('--json')
        ? '{"processed":0,"dryRun":true}'
        : 'No database to classify.',
    );
    return;
  }
  let afterId = '';
  let processed = 0;
  try {
    while (true) {
      const batch = await store.listJobsForReclassification(afterId, 100);
      if (!batch.length) break;
      for (const { id, job } of batch) {
        const result = classifyJob(job);
        if (!dryRun) await store.replaceClassifications(id, result);
        processed++;
      }
      afterId = batch[batch.length - 1].id;
    }
  } finally {
    await store.close();
  }
  console.log(
    args.includes('--json')
      ? JSON.stringify({ processed, dryRun })
      : `${processed} jobs classified${dryRun ? ' (dry run)' : ''}.`,
  );
}
main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : 'Reclassification failed.',
  );
  process.exitCode = 2;
});
