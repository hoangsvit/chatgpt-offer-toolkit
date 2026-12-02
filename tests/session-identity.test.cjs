const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const source=ts.transpileModule(fs.readFileSync('utils/session-identity.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function probe(body,status=200){
 const exports={};
 vm.runInNewContext(source,{exports,AbortSignal,fetch:async(path,options)=>{
  assert.equal(path,'/api/auth/session');assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');
  return {ok:status===200,json:async()=>body};
 }});
 return exports.sessionIdentity();
}
test('identity changes for accounts and workspaces but not token rotation',async()=>{
 const a={user:{id:'user-a'},account:{id:'workspace-a'},accessToken:'secret-a'};
 const id=await probe(a);
 assert.equal(id,await probe({...a,accessToken:'secret-b'}));
 assert.notEqual(id,await probe({...a,user:{id:'user-b'}}));
 assert.notEqual(id,await probe({...a,account:{id:'workspace-b'}}));
 assert.ok(!id.includes('secret'));
 assert.equal(await probe({}),null);
 await assert.rejects(probe({},500));
});
