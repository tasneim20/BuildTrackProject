// PostToolUse hook: formats the file Claude just wrote with the project's own prettier.
// Reads the hook payload from stdin, exits 0 no matter what so an edit is never blocked.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const FORMATTABLE = /\.(ts|html|scss|css|json|md)$/i;

let raw = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) raw += chunk;

let filePath;
try {
  const payload = JSON.parse(raw);
  filePath = payload?.tool_response?.filePath ?? payload?.tool_input?.file_path;
} catch {
  process.exit(0);
}

if (!filePath) process.exit(0);

// Git Bash style paths (/c/Users/...) are not real paths to node on Windows.
const msysDrive = /^\/([a-zA-Z])\//.exec(filePath);
if (msysDrive) filePath = `${msysDrive[1].toUpperCase()}:/${filePath.slice(3)}`;

if (!FORMATTABLE.test(filePath) || !existsSync(filePath)) process.exit(0);

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const prettierBin = resolve(projectRoot, 'node_modules', 'prettier', 'bin', 'prettier.cjs');

if (!existsSync(prettierBin)) process.exit(0);

spawnSync(process.execPath, [prettierBin, '--write', '--log-level', 'warn', filePath], {
  cwd: projectRoot,
  stdio: 'ignore',
});

process.exit(0);
