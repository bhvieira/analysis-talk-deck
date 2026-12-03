// Run scripts/export_data.py (`npm run data`) with the command in $PYTHON if
// set, for example "uv run --project ../.. python" or the path to the
// analysis's environment's Python; otherwise with the first of python3,
// python and the Windows launcher `py -3` that runs.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const script = join('scripts', 'export_data.py');
const args = process.argv.slice(2).map((a) => JSON.stringify(a)).join(' ');
const run = (cmd, extra, stdio) => spawnSync(`${cmd} ${extra}`, { cwd: root, shell: true, stdio }).status;

let python = process.env.PYTHON;
if (!python) {
  python = ['python3', 'python', 'py -3'].find((cmd) => run(cmd, '--version', 'ignore') === 0);
  if (!python) {
    console.error('No Python found: install Python 3, or set PYTHON to the command that runs it.');
    process.exit(1);
  }
}
process.exit(run(python, `"${script}" ${args}`, 'inherit') ?? 1);
