// Builds the store flavor (Chrome Web Store + Firefox Add-ons listed).
// Sets WXT_STORE_BUILD=true so wxt.config.ts and utils/flavor.ts strip the
// GitHub update checker, its permissions and the Firefox update_url.
// Usage: node scripts/store-build.mjs [build|zip]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const mode = process.argv[2] ?? 'zip';
if (!['build', 'zip'].includes(mode)) {
  console.error('Usage: node scripts/store-build.mjs [build|zip]');
  process.exit(1);
}

const env = { ...process.env, WXT_STORE_BUILD: 'true' };
// Run the installed WXT CLI with Node directly, including on Windows.
const root = resolve('node_modules/wxt');
const { bin } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const cli = resolve(root, typeof bin === 'string' ? bin : bin.wxt);
function run(script, ...args) {
  execFileSync(process.execPath, [script, ...args], { stdio: 'inherit', env });
}

run('scripts/generate-icons.mjs');
run(cli, mode, '-b', 'chrome', '--mv3');
run(cli, mode, '-b', 'firefox', '--mv3', ...(mode === 'zip' ? ['--sources'] : []));
