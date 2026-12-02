const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
function compile(path, dependencies = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(code, {exports, URL, require: id => dependencies[id]});
  return exports;
}
test('checkout QR preserves the complete URL and has a four-module quiet zone', async () => {
  const uqr = await import('uqr');
  const {checkoutQrMatrix} = compile('utils/checkout-qr.ts', {'uqr':uqr,'./checkout':compile('utils/checkout.ts')});
  const url = 'https://checkout.stripe.com/c/pay/cs_test_example?example=abc%2Bdef#fragment';
  const qr = checkoutQrMatrix(url);
  const {data} = uqr.encode(url, {ecc:'M',border:0});
  assert.equal(qr.size, data.length + 8);
  const expected = [];
  data.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)expected.push('M'+(x+4)+' '+(y+4)+'h1v1h-1z');}));
  assert.equal(qr.path, expected.join(''));
  assert.notEqual(qr.path, checkoutQrMatrix(url+'different').path);
  for (const invalid of ['http://checkout.stripe.com/x','https://example.com/checkout','https://user@chatgpt.com/checkout','']) assert.throws(()=>checkoutQrMatrix(invalid));
});

test('QR also supports official Plus pricing links, not just hosted Business checkout', async () => {
  const uqr = await import('uqr');
  const {checkoutQrMatrix} = compile('utils/checkout-qr.ts', {'uqr':uqr,'./checkout':compile('utils/checkout.ts')});
  const url = 'https://chatgpt.com/?cta_tab=personal&highlight_plan=plus&promo_campaign=synthetic#pricing';
  const {data} = uqr.encode(url, {ecc:'M',border:0});
  const expected = [];
  data.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)expected.push('M'+(x+4)+' '+(y+4)+'h1v1h-1z');}));
  const qr = checkoutQrMatrix(url);
  assert.equal(qr.size, data.length + 8);
  assert.equal(qr.path, expected.join(''));
});
