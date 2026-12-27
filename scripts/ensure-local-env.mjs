// environment.local.ts is gitignored, but every service imports it directly, so
// a fresh clone cannot compile the tests at all. Seed it from the committed
// example when it is missing; an existing file is never touched.
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const environments = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'environments');

const example = resolve(environments, 'environment.example.ts');
const local = resolve(environments, 'environment.local.ts');

if (!existsSync(local)) {
  copyFileSync(example, local);
  console.log('Created src/environments/environment.local.ts from environment.example.ts.');
}
