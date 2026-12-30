import { execFileSync } from 'node:child_process';
import { openAsBlob, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

function runWxt(args, env) {
  const root = resolve('node_modules/wxt');
  const { bin } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const cli = resolve(root, typeof bin === 'string' ? bin : bin.wxt);
  execFileSync(process.execPath, [cli, 'submit', ...args], { env, stdio: 'inherit' });
}

async function chromeToken(env, request) {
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
  return token;
}

// WXT's current Chrome v2 uploader rejects IN_PROGRESS. Send the ZIP once,
// then use the read-only status endpoint until Google finishes processing it.
async function publishChrome({env, token, zip, request, delay}) {
  const item = '/v2/publishers/' + encodeURIComponent(env.CHROME_PUBLISHER_ID)
    + '/items/' + encodeURIComponent(env.CHROME_EXTENSION_ID);
  async function call(action, body, contentType) {
    const path = (action === 'upload' ? '/upload' : '') + item + ':' + action;
    const headers = {Authorization: 'Bearer ' + token};
    if (contentType) headers['Content-Type'] = contentType;
    const response = await request('https://chromewebstore.googleapis.com' + path, {
      method: action === 'fetchStatus' ? 'GET' : 'POST', headers, body,
      redirect: 'error', signal: AbortSignal.timeout(action === 'upload' ? 120_000 : 30_000),
    });
    if (!response.ok) throw Error('Chrome ' + action + ' failed (HTTP ' + response.status + ')');
    const result = await response.json();
    if (result.itemId && result.itemId !== env.CHROME_EXTENSION_ID) throw Error('Chrome item ID mismatch');
    return result;
  }

  const upload = await call('upload', await openAsBlob(zip), 'application/zip');
  let state = upload.uploadState;
  for (let poll = 0; state === 'IN_PROGRESS' && poll < 30; poll++) {
    await delay(10_000);
    state = (await call('fetchStatus')).lastAsyncUploadState;
  }
  if (state === 'IN_PROGRESS') throw Error('Chrome upload timed out. Check the dashboard before retrying.');
  if (state !== 'SUCCEEDED') throw Error('Chrome upload did not succeed: ' + (state ?? 'missing state'));

  const result = await call('publish', JSON.stringify({publishType:'DEFAULT_PUBLISH'}), 'application/json');
  console.log('Chrome submission state:', result.state);
  for (const warning of result.warningInfo?.warnings ?? []) console.warn('Chrome warning:', warning.reason);
}

export async function submitStore({env, files, request = fetch, run = runWxt, delay = sleep}) {
  const dryRun = env.DRY_RUN ?? 'true';
  if (!['true', 'false'].includes(dryRun)) throw Error('Invalid DRY_RUN');
  const target = env.STORE_TARGET ?? 'both';
  if (!['both', 'chrome', 'firefox'].includes(target)) throw Error('Invalid STORE_TARGET');
  const chrome = target !== 'firefox';
  const firefox = target !== 'chrome';
  const required = [];
  if (chrome) required.push('CHROME_EXTENSION_ID', 'CHROME_PUBLISHER_ID', 'CHROME_CLIENT_ID',
    'CHROME_CLIENT_SECRET', 'CHROME_REFRESH_TOKEN');
  if (firefox) required.push('FIREFOX_EXTENSION_ID', 'FIREFOX_JWT_ISSUER', 'FIREFOX_JWT_SECRET');
  for (const key of required) {
    if (!env[key]?.trim()) throw Error('Missing store setting ' + key);
  }
  function archive(browser) {
    const matches = files.filter(name => name.endsWith('-' + browser + '.zip'));
    if (matches.length !== 1) throw Error('Expected one ' + browser + ' ZIP in .output');
    return resolve('.output', matches[0]);
  }
  const chromeZip = chrome ? archive('chrome') : undefined;
  const firefoxArgs = firefox ? ['--firefox-zip', archive('firefox'), '--firefox-sources-zip', archive('sources')] : [];
  const token = chrome ? await chromeToken(env, request) : undefined;

  // WXT also discovers stores from environment ZIP paths. Select packages
  // only via the arguments below, even when a local .env.submit is present.
  const child = {...env, CHROME_ZIP:'', FIREFOX_ZIP:'', EDGE_ZIP:'', OPERA_ZIP:'', FIREFOX_CHANNEL:'listed'};
  for (const key of Object.keys(child)) {
    if (key.startsWith('CHROME_') && key !== 'CHROME_ZIP') delete child[key];
    if (!firefox && key.startsWith('FIREFOX_') && key !== 'FIREFOX_ZIP') delete child[key];
  }
  const preflight = {...child, DRY_RUN:'true'};
  if (chrome) Object.assign(preflight, {
    CHROME_API_VERSION:'v2', CHROME_SERVICE_ACCOUNT_ACCESS_TOKEN:token,
    CHROME_PUBLISHER_ID:env.CHROME_PUBLISHER_ID, CHROME_EXTENSION_ID:env.CHROME_EXTENSION_ID,
  });
  const args = chrome ? ['--chrome-zip', chromeZip, ...firefoxArgs] : firefoxArgs;
  await run([...args, '--dry-run'], preflight);
  if (dryRun === 'true') return;

  if (chrome) await publishChrome({env, token, zip:chromeZip, request, delay});
  if (firefox) await run(firefoxArgs, {...child, DRY_RUN:'false'});
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await submitStore({env: process.env, files: readdirSync('.output')});
}
