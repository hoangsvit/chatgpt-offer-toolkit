import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const required = [
  'CHROME_EXTENSION_ID', 'CHROME_PUBLISHER_ID', 'CHROME_CLIENT_ID',
  'CHROME_CLIENT_SECRET', 'CHROME_REFRESH_TOKEN', 'FIREFOX_EXTENSION_ID',
  'FIREFOX_JWT_ISSUER', 'FIREFOX_JWT_SECRET',
];

function runWxt(args, env) {
  const root = resolve('node_modules/wxt');
  const { bin } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const cli = resolve(root, typeof bin === 'string' ? bin : bin.wxt);
  execFileSync(process.execPath, [cli, 'submit', ...args], { env, stdio: 'inherit' });
}

export async function submitStore({env, files, request = fetch, run = runWxt}) {
  const dryRun = env.DRY_RUN ?? 'true';
  if (!['true', 'false'].includes(dryRun)) throw Error('Invalid DRY_RUN');
  for (const key of required) {
    if (!env[key]?.trim()) throw Error('Missing store setting ' + key);
  }
  function archive(target) {
    const matches = files.filter(name => name.endsWith('-' + target + '.zip'));
    if (matches.length !== 1) throw Error('Expected one ' + target + ' ZIP in .output');
    return resolve('.output', matches[0]);
  }
  const args = ['--chrome-zip', archive('chrome'), '--firefox-zip', archive('firefox'),
    '--firefox-sources-zip', archive('sources')];

  // WXT's v2 client accepts a short-lived bearer token. Reuse the publisher's
  // OAuth grant without passing the refresh token on the command line.
  const response = await request('https://oauth2.googleapis.com/token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
    body: new URLSearchParams({
      grant_type: 'refresh_token', refresh_token: env.CHROME_REFRESH_TOKEN,
      client_id: env.CHROME_CLIENT_ID, client_secret: env.CHROME_CLIENT_SECRET,
    }),
  });
  if (!response.ok) throw Error('Chrome OAuth refresh failed (HTTP ' + response.status + ')');
  const token = (await response.json().catch(() => null))?.access_token;
  if (typeof token !== 'string' || !token || /\s/.test(token)) throw Error('Missing or invalid Chrome access token');
  if (env.GITHUB_ACTIONS === 'true') console.log('::add-mask::' + token);

  const child = {
    ...env, CHROME_API_VERSION: 'v2', CHROME_SERVICE_ACCOUNT_ACCESS_TOKEN: token,
    CHROME_PUBLISH_TYPE: 'DEFAULT_PUBLISH', CHROME_SKIP_SUBMIT_REVIEW: 'false',
    FIREFOX_CHANNEL: 'listed',
  };
  for (const key of ['CHROME_CLIENT_ID', 'CHROME_CLIENT_SECRET', 'CHROME_REFRESH_TOKEN']) delete child[key];

  // WXT v2 calls fetchStatus and AMO reads the add-on before returning in
  // dry-run mode. Check both first, even for a live release, to avoid uploading
  // to one store while the other rejects its credentials.
  run([...args, '--dry-run'], {...child, DRY_RUN: 'true'});
  if (dryRun === 'false') run(args, {...child, DRY_RUN: 'false'});
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await submitStore({env: process.env, files: readdirSync('.output')});
}
