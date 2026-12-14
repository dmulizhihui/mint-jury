// Mint Jury • free REST evidence, no wallet or inference service.
export const cg='https://api.coingecko.com/api/v3', gt='https://api.geckoterminal.com/api/v2';
export const source='https://www.coingecko.com/en/api';
export const USDC='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const EXAMPLE={asset:'wrapped-solana',pools:['35aFe6FhR7CnbLJE5ma8c93YJ2pkrURCTYv2GvVTAack','Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE']};
const alfabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function validMint(value){
 if(typeof value!=='string'||value.length<32||value.length>44)return false;
 let n=0n;
 for(const c of value){const v=alfabet.indexOf(c);if(v<0)return false;n=n*58n+BigInt(v)}
 return ((value.match(/^1*/)||[''])[0].length+(n===0n?0:Math.ceil(n.toString(2).length/8)))===32;
}
export const clipMint=(x,k=5)=>!x?'Unresolved':x.slice(0,k)+'…'+x.slice(-k);
const stamp=n=>new Date(n).toISOString().replace(/\.\d{3}Z$/,'Z');
const num=x=>Number.isFinite(+x)&& +x>0?Number(x):null;
const safeText=x=>String(x||'').normalize('NFKC').replace(/[^\p{L}\p{N} •+.\-_/]/gu,'').trim().slice(0,42);
const clean=x=>safeText(x).toLowerCase().replace(/[^a-z0-9]/g,'');
export function input(spec){
 const asset=String(spec.asset||'').toLowerCase().trim();
 if(!/^[a-z0-9][a-z0-9-]{0,85}$/.test(asset))throw Error('Use the CoinGecko ID, such as wrapped-solana.');
 if(asset==='usd-coin')throw Error('USDC is the quote. Choose another base asset.');
 const a=spec.pools??[];
 const pools=[...new Set((typeof a==='string'?a.split(/[\s,]+/):a).filter(Boolean))];
 if(pools.length>8||pools.some(p=>!validMint(p)))throw Error('Enter up to 8 Solana pool addresses. Each must decode to 32 bytes.');
 const tolerance=Number(spec.tolerance??100);
 if(!Number.isInteger(tolerance)||tolerance<5||tolerance>1000)throw Error('Price tolerance must be between 5 and 1,000 bps.');
 return {asset:asset==='solana'?'wrapped-solana':asset,pools,tolerance};
}
export const mintUrl=id=>cg+'/coins/'+id+'?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false';
export const batchUrl=ps=>gt+'/networks/solana/pools/multi/'+ps.join(',')+'?include=base_token,quote_token,dex';
const getPools=p=>gt+'/networks/solana/tokens/'+p+'/pools?include=base_token,quote_token,dex&page=1';
const quoteUrl=asset=>cg+'/simple/price?ids='+asset+',usd-coin&vs_currencies=usd&include_last_updated_at=true&precision=full';
export function unpack(data){
 if(!Array.isArray(data?.data))throw Error('Unexpected pool response.');
 const tok=new Map((data.included||[]).filter(x=>x.type==='token').map(x=>[x.id,x.attributes]));
 const rows=[];
 for(const x of data.data){
  const a=x.attributes;
  if(!a||!validMint(a.address)||x.id!=='solana_'+a.address)continue;
  const read=side=>{
   const k=x.relationships?.[side+'_token']?.data?.id;
   if(!k?.startsWith('solana_')||!validMint(k.slice(7)))return null;
   const info=tok.get(k);
   if(info&&info.address!==k.slice(7))return null;
   return {mint:k.slice(7),name:safeText(info?.name),symbol:safeText(info?.symbol)};
  };
  const base=read('base'),quote=read('quote');
  if(!base||!quote||base.mint===quote.mint)continue;
  const inv=base.mint===USDC;
  const token=inv?quote:base, other=inv?base:quote;
  const ratio=num(a.base_token_price_quote_token);
  const cleanPrice=other.mint===USDC&&ratio?num(inv?1/ratio:ratio):null;
  rows.push({pool:a.address,...token,peer:other.mint,quote:other.symbol,price:cleanPrice,inverted:inv,dex:safeText(x.relationships?.dex?.data?.id)});
 }
 return rows;
}
// Alias scores only order the work queue. Never use a symbol to admit a mint.
// Normalized Levenshtein distance, capitalization and name/symbol reversal.
function similarity(a,b){
 if(!a||!b)return 0;
 const dp=[...Array(b.length+1).keys()];
 for(let i=0;i<a.length;i++){
  let prev=dp[0]; dp[0]=i+1;
  for(let j=0;j<b.length;j++){
   const k=dp[j+1];
   dp[j+1]=Math.min(prev+(a[i]!==b[j]?1:0),dp[j+1]+1,dp[j]+1);prev=k;
  }
 }
 return 1-dp[b.length]/Math.max(a.length,b.length);
}
export function alikeness(anchor,r){
 // A chain name in a slug (e.g. jupiter-exchange-solana) is not a token alias.
 const a=[anchor.name,anchor.asset,anchor.symbol].map(clean).filter(x=>x.length>=2);
 if(anchor.asset==='wrapped-solana')a.push('sol','solana');
 return Math.max(0,...[r.symbol,r.name].flatMap(v=>a.map(w=>similarity(w,clean(v)))));
}
export function examine(anchor,candidate,ref,tolerance=100){
 const {pool,mint,quote,symbol,name,dex,peer,inverted,price}=candidate;
 const addressed=validMint(mint)&&validMint(anchor.mint);
 const exact=addressed&&anchor.mint===mint;
 const knownSide=peer===USDC;
 const ok=exact&&knownSide&&!!num(price)&&!!num(ref?.value)&&ref?.fresh;
 const gap=ok?(price/ref.value-1)*10000:null;
 const code= !addressed?'NO_RECORD':!knownSide?'OTHER_PAIR':!exact?'OTHER_MINT':!ok?'NO_PRICE':Math.abs(gap)>tolerance+1e-7?'PRICE_REVIEW':'MATCH';
 return {pool,mint:mint||null,peer:peer||null,dex:dex||'',name:name||'',symbol:symbol||'',quote:knownSide?'USDC':quote||'?',inverted:!!inverted,
   identity:!addressed||!knownSide?'unknown':exact?'same':'different',reason:code,
   observed:ok?Number(price.toPrecision(8)):null,gapBps:ok?Number(gap.toFixed(3)):null,alias:Math.round(100*alikeness(anchor,candidate))};
}
export function priced(data,id,at,seconds=210){
 const a=data?.[id],q=data?.['usd-coin'];
 if(!num(a?.usd)||!num(q?.usd))return null;
 const times=[Number(a.last_updated_at),Number(q.last_updated_at)];
 if(!times.every(n=>Number.isFinite(n)&&n>=1000000000&&n<253402300800))return null;
 const ages=times.map(t=>(at-t*1000)/1000);
 return {value:num(a.usd/q.usd),asOf:stamp(Math.min(...times)*1000),fresh:ages.every(t=>t>=-15&&t<=seconds)};
}
export async function httpJSON(url){
 const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(18000),credentials:'omit',redirect:'error',cache:'no-store'});
 if(!response.ok){throw Error('Source returned HTTP '+response.status+(response.status===429?'. Wait at least a minute before retrying.':'.'))}
 return response.json();
}
export async function run(spec,{load=httpJSON,clock=Date.now,onStep=()=>{}}={}){
 const {asset,pools,tolerance}=input(spec);
 const trail=[]; const begin=clock();
 const record=(action,detail,url,status='ok')=>{
  const row={action,detail,url:url||null,status,time:stamp(clock())};
  trail.push(row);onStep(row);
 };
 async function ask(url,label,required=true){
  onStep({action:label,status:'looking',url});
  try{return await load(url)}
  catch(e){record(label,'Source unavailable. No estimate substituted.',url,'missing'); if(required)throw Error(label+' failed. '+(e?.message?.includes?.('HTTP')?e.message:'Check the connection or try again later.'));return null}
 }
 const regurl=mintUrl(asset), reg=await ask(regurl,'Resolve registry');
 if(reg?.id!==asset||!validMint(reg?.platforms?.solana))throw Error('No matching Solana mint in the registry. Pick the exact CoinGecko ID.');
 const anchor={mint:reg.platforms.solana,asset,name:safeText(reg.name),symbol:safeText(reg.symbol).toUpperCase()};
 if(anchor.mint===USDC)throw Error('The base asset and the quote mint must be different.');
 record('Resolve registry',anchor.name+' on Solana → '+clipMint(anchor.mint),regurl);
 const venue=pools.length?batchUrl(pools):getPools(USDC);
 const poolTime=clock();
 const read=unpack(await ask(venue,'Read pool accounts'));
 const byId=new Map(read.map(r=>[r.pool,r]));
 let work=pools.length?pools.map(pool=>byId.get(pool)||{pool}):read.filter(v=>v.peer===USDC&&(v.mint===anchor.mint||alikeness(anchor,v)>=.76)).sort((a,b)=>Number(a.mint===anchor.mint)-Number(b.mint===anchor.mint)||alikeness(anchor,b)-alikeness(anchor,a)).slice(0,8);
 record(pools.length?'Map specified pools':'Scout USDC pairs',work.filter(x=>x.mint).length+' usable observations from '+(pools.length||read.length)+' inspected.',venue);
 if(!pools.length&&!work.some(r=>r.mint===anchor.mint)){
   const url=getPools(anchor.mint),retry=await ask(url,'Search canonical venues',false);
   if(retry){
     const more=unpack(retry).filter(v=>v.peer===USDC&&v.mint===anchor.mint);
     work=[...new Map([...work.slice(0,6),...more].map(x=>[x.pool,x])).values()].slice(0,8);
     record('Search canonical venues',more.length+' direct USDC pool(s) for the registry mint.',url);
   }
 }
 if(work.length===0)throw Error('No relevant USDC pair found on the first page. Try a direct pool address.');
 const compare=work.filter(r=>r.mint===anchor.mint&&r.peer===USDC&&num(r.price));
 const skipped=work.length-compare.length;
 record('Route observations',skipped+' excluded before price comparison. '+compare.length+' eligible for a benchmark.',null);
 let ref=null;
 if(compare.length){
  const qurl=quoteUrl(asset);
  const data=await ask(qurl,'Cross-check prices',false);
  if(data){
   ref=priced(data,asset,clock());
   if(ref&&(clock()-poolTime)>60000)ref.fresh=false;
   record('Cross-check prices',ref?.fresh?'Both USD legs are recent. Compute asset USD ÷ USDC USD.':'Benchmark missing or outside the age limit.',qurl,ref?.fresh?'ok':'missing');
  }
 }else record('Skip prices','No comparable mint. No benchmark request needed.');
 const results=work.map(v=>examine(anchor,v,ref,tolerance));
 // Resolve ambiguity by checking a different pool only if it changes the next review step.
 let corroboration=null;
 if(results.some(r=>r.reason==='PRICE_REVIEW')&&!results.some(r=>r.reason==='MATCH')){
   const url=getPools(anchor.mint);
   const other=await ask(url,'Look for a second venue',false);
   if(other){
     const omitted=new Set(work.map(x=>x.pool));
     const obs=unpack(other).filter(p=>p.mint===anchor.mint&&p.peer===USDC&&p.price&&!omitted.has(p.pool));
     corroboration=obs.length?examine(anchor,obs[0],ref,tolerance):null;
     record('Look for a second venue',corroboration?'Another USDC pair returned '+corroboration.reason+'. Original review stays open.':'No other direct pair found on this page.',url);
   }
 }
 const matched=results.filter(r=>r.reason==='MATCH').length;
 record('Build routing note',matched+' meet the identity and quote checks. '+(results.length-matched)+' set aside for review.');
 return {format:'mint-jury/1',chain:'solana',observedAt:stamp(clock()),start:stamp(begin),anchor,checks:{toleranceBps:tolerance,maxQuoteAgeSec:210},reference:ref&&{...ref,value:ref.value&&Number(ref.value.toPrecision(9))},results,corroboration,trail,attribution:'Data provided by Coingecko · '+source};
}
export function ticket(report,{archived=false,clock=Date.now}={}){
 const old=clock()-Date.parse(report.observedAt),age=clock()-Date.parse(report.reference?.asOf);
 const stale=archived||!Number.isFinite(old)||old<0||old>60000||!Number.isFinite(age)||age< -15000||age>210000;
 const ok=r=>!stale&&r.reason==='MATCH'&&r.mint===report.anchor.mint&&r.peer===USDC;
 return {type:'ANALYST_REVIEW_ONLY',historical:stale,claimedCoin:report.anchor.asset,observedAt:report.observedAt,source,
  comparableForMonitoring:report.results.filter(ok).map(r=>r.pool),
  setAside:report.results.filter(r=>!ok(r)).map(r=>({address:r.pool,reason:r.reason==='MATCH'?'RECHECK_REQUIRED':r.reason})),
  note:'No transaction, investment or token safety verdict. Recheck current observations before use.'};
}
