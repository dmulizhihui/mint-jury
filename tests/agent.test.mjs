import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {input,validMint,EXAMPLE,USDC,examine,unpack,priced,alikeness,run,ticket,gt,cg} from '../dist/probe.mjs';

const casebook=JSON.parse(readFileSync(new URL('../dist/record.json',import.meta.url)));
const {anchor,results:[other,same]}=casebook;
const now=Date.parse('2026-12-14T08:27:20Z');
test('a chain suffix is not a ticker alias when scouting Jupiter',()=>{
 const jup={asset:'jupiter-exchange-solana',symbol:'JUP',name:'Jupiter'};
 assert.ok(alikeness(jup,{symbol:'Solana',name:'Solana'})<.76);
 assert.equal(alikeness(jup,{symbol:'JUP',name:'Jupiter'}),1);
 assert.equal(alikeness(anchor,{symbol:'SOL',name:'Solana'}),1);
});
const r={value:50,fresh:true};
function make(mint,addr,price=50){
 const rel=m=>({data:{id:'solana_'+m}});
 return {id:'solana_'+addr,attributes:{address:addr,base_token_price_quote_token:String(price)},relationships:{base_token:rel(mint),quote_token:rel(USDC),dex:{data:{id:'test'}}}};
}
function fake(observations,{oracle=50,fault=false,late=false}={}){
 let urls=[];
 const load=async u=>{
  urls.push(u);
  if(u.startsWith(cg+'/coins/'))return {id:anchor.asset,platforms:{solana:anchor.mint},name:anchor.name,symbol:anchor.symbol};
  if(u.startsWith(gt)&&u.includes('/pools/multi/'))return {data:observations};
  if(u.startsWith(gt)&&u.includes('/tokens/'))return {data:[make(anchor.mint,same.pool)]};
  if(u.startsWith(cg+'/simple/price')){
   if(fault)throw Error('unavailable');
   return {[anchor.asset]:{usd:oracle,last_updated_at:now/1000-(late?420:20)},'usd-coin':{usd:1,last_updated_at:now/1000}};
  }
  throw Error('unexpected request');
 };
 return {urls,clock:()=>now,load};
}
test('strict byte width protects against deceptive Base58 prefixes and input injection',()=>{
 for(const a of [same.mint,USDC,...EXAMPLE.pools,'1'.repeat(32)])assert(validMint(a));
 for(const a of ['S',USDC+'?',USDC.slice(0,-3),'1'.repeat(31),'1'.repeat(33),'O'.repeat(44)])assert(!validMint(a));
 for(const asset of ['foo/bar','..','test.q?','usd-coin','<b>'])assert.throws(()=>input({asset}));
 assert.equal(input({asset:'solana',pools:[same.pool,same.pool]}).pools.length,1);
 assert.throws(()=>input({asset:'test',tolerance:1}));
});
test('confusable names cannot override mint identity or create a premium',()=>{
 assert.equal(alikeness(anchor,other),1);
 for(const price of [0.01,50,500]){const a=examine(anchor,{...other,price},r);assert.equal(a.reason,'OTHER_MINT');assert.equal(a.gapBps,null);assert.equal(a.observed,null)}
});
test('inverted USDC status uses a reciprocal, bad pair is held',()=>{
 const raw=make(same.mint,same.pool,.02);
 const rel=raw.relationships;[rel.base_token,rel.quote_token]=[rel.quote_token,rel.base_token];
 const [a]=unpack({data:[raw]});
 assert.equal(a.price,50);assert.equal(a.inverted,true);
 assert.equal(examine(anchor,a,r).reason,'MATCH');
 assert.equal(examine(anchor,{...a,peer:other.mint},r).reason,'OTHER_PAIR');
});
test('ignore mismatched networks and inconsistent token relationships',()=>{
 const raw=make(same.mint,same.pool);
 assert.deepEqual(unpack({data:[{...raw,id:raw.id.replace('solana_','base_')}]}),[]);
 assert.deepEqual(unpack({data:[raw],included:[{id:raw.relationships.base_token.data.id,type:'token',attributes:{address:other.mint}}]}),[]);
});
test('missing or stale prices and forward timestamps fail closed',()=>{
 for(const v of [0,NaN,Infinity,null,undefined,-6])assert.equal(examine(anchor,{...same,price:v},r).reason,'NO_PRICE');
 assert.equal(examine(anchor,{...same,price:50},{...r,fresh:false}).gapBps,null);
 const old={usd:7,last_updated_at:now/1000+70};
 assert.equal(priced({a:old,'usd-coin':old},'a',now).fresh,false);
});
test('unrounded gap determines threshold, including exact boundary',()=>{
 assert.equal(examine(anchor,{...same,price:50.50},r).reason,'MATCH');
 assert.equal(examine(anchor,{...same,price:49.499999},r).reason,'PRICE_REVIEW');
});
test('conditional agent skips pricing when no pool can be compared',async()=>{
 const x=fake([make(other.mint,other.pool)]);
 const a=await run(EXAMPLE,x);
 assert.deepEqual(a.results.map(z=>z.reason),['OTHER_MINT','NO_RECORD']);
 assert.equal(x.urls.length,2);
});
test('missing quote data still returns a usable incident report',async()=>{
 for(const fail of [{fault:true},{late:true}]){
 const a=await run(EXAMPLE,fake([make(same.mint,same.pool)],fail));
 assert.equal(a.results[1].reason,'NO_PRICE');assert.equal(a.results[1].observed,null);
 }
});
test('agent retrieves a second pool only for a disputed live price',async()=>{
 const x=fake([make(same.mint,other.pool,44)]);
 const a=await run({asset:anchor.asset,pools:[other.pool]},x);
 assert.equal(x.urls.length,4);assert.equal(a.results[0].reason,'PRICE_REVIEW');
 assert.equal(a.corroboration.reason,'MATCH');assert.equal(a.corroboration.pool,same.pool);
});
test('discovery and manual mode both honor the issuer mapping',async()=>{
 const x=fake([make(same.mint,same.pool)]);
 const a=await run({asset:anchor.asset},x);
 assert.equal(a.results[0].reason,'MATCH');assert.equal(x.urls.length,3);
});
test('report expiry and replay prevent inclusion in a current feed',async()=>{
 const a=await run(EXAMPLE,fake([make(same.mint,same.pool)]));
 assert.deepEqual(ticket(a,{clock:()=>now}).comparableForMonitoring,[same.pool]);
 assert.deepEqual(ticket(a,{clock:()=>now+61000}).comparableForMonitoring,[]);
 assert.deepEqual(ticket(a,{clock:()=>now,archived:true}).comparableForMonitoring,[]);
});
test('local JSON-RPC initialization, listing, rejected route, replay and corrupt input',()=>{
 const frames=['initialize','notifications/initialized','tools/list','tools/call','tools/call'].map((method,i)=>JSON.stringify({jsonrpc:'2.0',id:i===1?undefined:i,method,params:{name:i===4?'replay_mint_case':'no_such_tool'}}));
 const res=spawnSync(process.execPath,[fileURLToPath(new URL('../agent.mjs',import.meta.url)),'--mcp'],{input:frames.join('\n')+'\n!\n',encoding:'utf8'});
 assert.equal(res.status,0);
 const out=res.stdout.trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(out.length,5);assert.equal(out[1].result.tools.length,2);assert.equal(out[2].error.code,-32602);
 assert.equal(JSON.parse(out[3].result.content[0].text).review.historical,true);assert.equal(out[4].error.code,-32700);
});
