import { taxonomy, type TaxonomyType } from '../taxonomy/definitions';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log(
    'Usage: pnpm taxonomy:list [--type industries|categories|roles|skills|seniority|employment|arrangements] [--json]',
  );
} else {
  const index = args.indexOf('--type');
  const type = index < 0 ? undefined : (args[index + 1] as TaxonomyType);
  if (index >= 0 && (!type || !(type in taxonomy)))
    throw new Error('Unknown taxonomy type.');
  const unknown = args.filter(
    (arg, i) =>
      arg !== '--json' && arg !== '--type' && (index < 0 || i !== index + 1),
  );
  if (unknown.length) throw new Error(`Unknown argument: ${unknown[0]}`);
  const values = (
    type ? [type] : (Object.keys(taxonomy) as TaxonomyType[])
  ).flatMap((t) =>
    taxonomy[t].map((v) => ({ type: t, id: v.id, label: v.label })),
  );
  console.log(
    args.includes('--json')
      ? JSON.stringify(values)
      : values
          .map((v) => `${v.type}\t${v.id}\t${v.label.en}\t${v.label.ka}`)
          .join('\n'),
  );
}
