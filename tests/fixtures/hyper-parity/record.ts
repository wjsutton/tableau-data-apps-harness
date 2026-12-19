// Ask Tableau every query in answers.json again and save what it says. One VDS query each, so run it only when a case changes:
//   npx tsx tests/fixtures/hyper-parity/record.ts <LUID of the marathon's published data source>
// splits.csv holds the same six runners that every query filters to, so a local answer must match Tableau's.
import * as fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readTableauEnv, TableauRest } from '../../../tools/lib/tableau-rest.ts';
import { dotEnvSettings } from '../../../tools/with-env.mjs';

const file = fileURLToPath(new URL('answers.json', import.meta.url));
const { cases } = JSON.parse(fs.readFileSync(file, 'utf8'));
Object.assign(process.env, dotEnvSettings());
const rest = new TableauRest(readTableauEnv());
try {
  await rest.signIn();
  for (const c of cases) {
    c.data = (await rest.queryDatasource(process.argv[2], c.query, c.options)).data;
    console.log(`${c.data.length} rows: ${c.name}`);
  }
} finally {
  await rest.signOut();
}
const text = cases.map((c: object) => JSON.stringify(c)).join(',\n');
fs.writeFileSync(file, `{"recorded_at": "${new Date().toISOString()}", "cases": [\n${text}\n]}\n`);
