// Builds the store flavor (Chrome Web Store + Firefox Add-ons listed).
// Sets WXT_STORE_BUILD=true so wxt.config.ts and utils/flavor.ts strip the
// GitHub update checker, its permissions and the Firefox update_url.
// Usage: node scripts/store-build.mjs [build|zip]
import { spawnSync } from 'node:child_process';

const mode = process.argv[2] ?? 'zip';
if (!['build', 'zip'].includes(mode)) {
  console.error('Usage: node scripts/store-build.mjs [build|zip]');
  process.exit(1);
}

const env = { ...process.env, WXT_STORE_BUILD: 'true' };
function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', env, shell: process.platform === 'win32' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const wxt = args => run('npx', args);

run(process.execPath, ['scripts/generate-icons.mjs']);
if (mode === 'build') {
  wxt(['wxt', 'build', '-b', 'chrome', '--mv3']);
  wxt(['wxt', 'build', '-b', 'firefox', '--mv3']);
} else {
  wxt(['wxt', 'zip', '-b', 'chrome', '--mv3']);
  // --sources: AMO requires the pre-build sources for bundled code.
  wxt(['wxt', 'zip', '-b', 'firefox', '--mv3', '--sources']);
}
