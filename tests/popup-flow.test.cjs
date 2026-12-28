const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const html = readFileSync('entrypoints/popup/index.html', 'utf8');
const source = readFileSync('entrypoints/popup/main.ts', 'utf8');
const islands = readFileSync('entrypoints/popup/beui/islands.tsx', 'utf8');
test('official offer sits in the campaign header above the primary BeUI checkout action; defaults stay in Settings', () => {
  const offerStart = html.indexOf('id="offer-view"');
  const settingsStart = html.indexOf('id="settings-view" hidden');
  const cta = html.indexOf('id="beui-generate"');
  const official = html.indexOf('id="official"');
  const form = html.indexOf('<form id="settings">');
  assert.ok(offerStart >= 0 && offerStart < official && official < cta && cta < settingsStart && settingsStart < form);
  assert.match(html, /id="generate" type="submit" disabled hidden/);
  assert.match(html, /<div class="offer-top"><span>CHATGPT BUSINESS<\/span><button id="official" type="button" class="offer-link">Official offer/);
  assert.equal((html.match(/id="official"/g)||[]).length,1);
  assert.match(islands, /<Button[^>]*disabled=\{value\.disabled\}/);
  assert.match(islands, /if\(!native\.disabled\)submit\(\)/);
});
test('Generate validates required fields, opens settings if needed, and uses the existing requestCheckout handler', () => {
  assert.match(source, /if\(!form\.checkValidity\(\)\)\s*\{\s*showView\('settings'\);[\s\S]*?form\.reportValidity\(\);\s*return;/);
  assert.match(source, /form\.requestSubmit\(\)/);
  assert.match(source, /executeScript\(\{target:\{tabId\},func:requestCheckout,args:\[config\]\}\)/);
  assert.match(source, /tabs\.create\(\{url: OFFER_URL\}\)/);
});

test('both public promo links are available independently of the verified checkout flow', () => {
  assert.match(html, /<h2>1 month free<\/h2><p>5 standard seats for eligible accounts\.<\/p>/);
  assert.match(html, /<h2>ChatGPT Plus<\/h2>\s*<p>1 month free for eligible accounts\.<\/p>/);
  assert.match(source, /button\('plus-pricing'\)\.addEventListener\('click',\(\)=>openUrl\(PLUS_OFFER_URL\)\)/);
  assert.match(source, /button\('official'\)\.addEventListener\('click',[\s\S]*?browser\.tabs\.create\(\{url: OFFER_URL\}\)/);
});

test('single-seat Business offer uses the official promo-code page, not the generated team checkout', () => {
  assert.match(html, /<section class="offer" aria-label="1-seat offer">[\s\S]*?id="single-seat-offer"[\s\S]*?Check on ChatGPT\.<\/p><\/section>/);
  assert.match(source, /button\('single-seat-offer'\)\.addEventListener\('click',\(\)=>openUrl\(BUSINESS_SINGLE_SEAT_OFFER_URL\)\)/);
  assert.match(islands, /'single-seat-offer': \{icon:ArrowUpRight/);
  assert.match(html, /id="seats" type="number" min="2"/);
});
