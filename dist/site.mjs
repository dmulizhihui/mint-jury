import {EXAMPLE,USDC,run,input,clipMint,ticket} from './probe.mjs';
const $=x=>document.getElementById(x);
const paths={
 plus:'M5 12h14 M12 5v14',out:'M5 19 19 5 M6 5h13v13',right:'M5 12h14 M13 6l6 6-6 6',down:'M6 9l6 6 6-6',
 book:'M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3z M12 6v15',check:'M5 12l5 5 9-10',close:'M6 6l12 12M6 18 18 6',
 save:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',clock:'M21 12A9 9 0 1 1 3 12a9 9 0 0 1 18 0ZM12 7v5l4 2',
 rerun:'M20 10a8 8 0 0 0-14-3l-2 3m0-5v5h5m-5 4a8 8 0 0 0 14 3l2-3m0 5v-5h-5',
 copy:'M9 9h11v12H9V9Zm-5 6H3V3h11v2',
 bad:'M5 9h14M5 15h14M8 20l8-16',match:'M5 9h14M5 15h14',info:'M21 12A9 9 0 1 1 3 12a9 9 0 0 1 18 0ZM12 11v6M12 6.5v1',
 shard:'M12 2 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6L12 2ZM8 12l3 3 5-6',
 lens:'M15.5 15.5 21 21M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0Z',
 trace:'M3 12h5l3-9 3 18 3-9h4',
 listed:'M5 7h14M5 12h14M5 17h14',
};
function i(key){return '<svg aria-hidden="true" class="ic" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>'}
for(const el of document.querySelectorAll('[data-i]'))el.outerHTML=i(el.dataset.i);
const e=s=>String(s??'').replace(/[&<>"']/g,q=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[q]));
const abbr=s=>e(clipMint(s,6));
const utc=t=>new Date(t).toLocaleString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})+' UTC';
const usd=n=>Number(n).toLocaleString('en-US',{maximumSignificantDigits:7});
const titleCase=s=>s==='raydium-clmm'?'Raydium CLMM':s.split('-').map(z=>z.charAt(0).toUpperCase()+z.slice(1)).join(' ');
const colours={reference:'#126053',conflict:'#c24a26',neutral:'#697779'};
const sealMemo=new Map();
function seal(value,kind){
 const key=kind+value;if(sealMemo.has(key))return sealMemo.get(key);
 if(!value)return '<div class="emptySeal">?</div>';
 let s=2166136261;
 for(let c of value){s^=c.codePointAt(0);s=Math.imul(s,16777619)>>>0}
 const seed=s;
 const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 const step=2*Math.PI, p=5+Math.floor(rand()*5),q=p*2+1+Math.floor(rand()*4);
 const b=rand()*step,d=rand()*step,D=kind==='conflict'?1:-1;
 // Guilloché patterns are a visual checksum only. Equality is a separate
 // byte-exact comparison upstream. Identical addresses use the very same geometry.
 const a=[];
 const line=(r,f,n=420)=>{
  let xy='';
  for(let k=0;k<n;k++){const t=k/n*step,R=r(t);xy+=(k?'L':'M')+(120+Math.cos(t)*R).toFixed(1)+' '+(120+Math.sin(t)*R).toFixed(1)}
  return '<path d="'+xy+'Z" stroke-width="'+f+'"/>';
 };
 for(let k=0;k<35;k++){
  const h=k/34,g=step*h;
  a.push(line(t=>60+19*h+18*Math.cos(t*p+b+g)+6*Math.sin(q*t+d-g)+6*Math.sin(3*t+b-g),.55,360));
 }
 for(let k=0;k<17;k++){const z=step*k/17;a.push(line(t=>36+9*Math.sin((p+1)*t+z+d)+9*Math.sin(4*t-z+b),.47,205))}
 for(let k=0;k<9;k++)a.push(line(t=>96+5*Math.cos((p+6)*t+k*.3+d),.5,250));
 for(let k=0;k<144;k++){
  const ang=k*2.5;
  a.push('<path d="M120 13v'+(k%6===0?5:2)+'" stroke-width=".75" transform="rotate('+ang+' 120 120)"/>')
 }
 a.push('<circle cx="120" cy="120" r="109" stroke-width=".72"/><circle cx="120" cy="120" r="15" stroke-width=".6"/><circle cx="120" cy="120" r="12.5" stroke-width=".7"/><path d="M115 120h10m-5-5v10" stroke-width="1.5"/>');
 const v='<svg class="seal" viewBox="0 0 240 240" fill="none" stroke="'+colours[kind]+'" aria-hidden="true">'+a.join('')+'</svg>';
 if(sealMemo.size>20)sealMemo.clear();sealMemo.set(key,v);return v;
}
const explain={
 OTHER_MINT:['Different mint','Mint mismatch','The pool token has a different address from the registered asset. Keep it out of this price feed. A similar name alone cannot establish identity.'],
 MATCH:['Match','Mint and quote match','Both addresses match the expected pair. The observed pool quote is inside your review threshold. This check does not certify the token or guarantee a trade.'],
 NO_RECORD:['Unresolved','Pool data unavailable','The agent could not verify this pool and its two mints. Check your address or try again later.'],
 OTHER_PAIR:['Other pair','USDC pair required','The quote mint differs from Solana USDC. The displayed base is for manual inspection only. No price was compared.'],
 PRICE_REVIEW:['Check price','Quote needs review','The mint matches, but the pool price falls outside your threshold. This can indicate stale data or a market gap. Review the second venue before comparing.'],
 NO_PRICE:['No quote','Quote unavailable','The mint matches. A price is missing or the reference has expired. The agent skipped this quote rather than inferring a price.']
};
const words=['No','One','Two','Three','Four','Five','Six','Seven','Eight'];
let items=[],report,selected=0,menuKind='audit',countdown=0,requestSpec=null,working=false;
let normalized={},archived=true;
function showToast(text){
 $('notice').textContent=text;$('notice').hidden=false;clearTimeout(showToast.timer);
 showToast.timer=setTimeout(()=>$('notice').hidden=true,3200);
}
function external(url,str){return '<a target="_blank" rel="noopener noreferrer" href="'+e(url)+'">'+e(str)+' '+i('out')+'</a>'}
function head(){
 const n=report.results.length,admitted=report.results.filter(v=>v.reason==='MATCH').length;
 const hi=n===1?'One pool.':words[n]+' pools.';
 $('headline').innerHTML='<div><div class="category type"><b class="eyedot"></b>SOLANA <span>/</span> '+e(report.anchor.name).toUpperCase()+' <span>/</span> USDC</div><h1>'+hi+' <em>'+words[admitted]+' '+(admitted===1?'match.':'matches.')+'</em></h1><div class="date">'+i('clock')+(archived?'Saved case':'Checked')+' · '+e(utc(report.observedAt))+'</div></div><div class="rowtools"><button class="outline" id="export">'+i('save')+'Export report</button><button class="dark" id="scan">'+i('rerun')+'Recheck live</button></div>';
 $('export').onclick=download;
 $('scan').onclick=()=>go(normalized);
 syncClock();
}
function panel(){
 $('queue').innerHTML='<div class="caps"><b>Checked pools</b><span class="number">'+('0'+report.results.length).slice(-2)+'</span></div><div class="list">'+report.results.map((q,k)=>'<button data-row="'+k+'" aria-pressed="'+(selected===k)+'" class="item '+(selected===k?'active':'')+'">'+
 '<span class="itemtop"><span class="pair"><b>'+e(q.symbol||'Unknown')+'</b> / '+e(q.quote)+'</span>'+i('right')+'</span>'+
 '<span class="desc">'+e(titleCase(q.dex)||'Unresolved')+' <i>·</i> '+e(clipMint(q.pool,4))+'</span><span class="status '+q.reason+'"><b></b>'+explain[q.reason][0]+'</span></button>').join('')+'</div>';
 for(const el of $('queue').querySelectorAll('button[data-row]'))el.onclick=()=>{
  selected=Number(el.dataset.row);panel();evidence();
  $('queue').querySelectorAll('[data-row]')[selected].focus({preventScroll:true});
 };
 $('context').innerHTML='<div class="minorTitle">Policy</div><p class="pairRow">Quote tolerance<b>±'+report.checks.toleranceBps+' bps</b></p><p class="pairRow">Reference age limit<b>210 sec</b></p><p class="byline">'+external('https://www.coingecko.com/en/api','Data provided by Coingecko')+'</p>';
}
function sealBlock(text,addr,style,key){
 return '<div class="mint"><div class="type sealLabel">'+text+'</div>'+seal(addr,style)+'<button class="address" data-address="'+key+'" title="Inspect full address">'+abbr(addr)+' '+i('lens')+'</button></div>';
}
function evidence(){
 const asset=report.anchor,row=report.results[selected],d=explain[row.reason];
 const same=row.identity==='same', other=row.identity==='different';
 const icon=same?'match':other?'bad':'info'; const kind=same?'reference':other?'conflict':'neutral';
 const ratio=row.gapBps != null;
 const link='https://www.geckoterminal.com/solana/pools/'+row.pool;
 $('inspect').innerHTML='<div class="ehead"><b>Mint comparison</b><span class="type">'+e(titleCase(row.dex))+' '+(row.inverted?'· INVERTED':'')+'</span></div>'+
 '<div class="figure '+kind+'"><div class="field">'+sealBlock('Registry mint',asset.mint,'reference','reg')+
 '<div class="opp">'+i(icon)+'</div>'+sealBlock('Pool token',row.mint,kind,'obs')+'</div></div>'+
 '<div class="result"><div class="resultTitle"><span class="flag '+kind+'">'+i(row.reason==='MATCH'?'check':other?'bad':'info')+'</span><h2>'+d[1]+'</h2><button class="plain" id="addresses">Addresses '+i('right')+'</button></div><p>'+d[2]+'</p>'+
 (ratio?'<dl class="triple"><div><dt>Pool · USDC</dt><dd>'+usd(row.observed)+'</dd></div><div><dt>Reference · USDC</dt><dd>'+usd(report.reference.value)+'</dd></div><div><dt>Gap · bps</dt><dd>'+(row.gapBps>0?'+':'')+Number(row.gapBps.toFixed(2))+'</dd></div></dl>':'')+
 (row.reason==='PRICE_REVIEW'&&report.corroboration?'<p>Second pool '+abbr(report.corroboration.pool)+' · '+e(explain[report.corroboration.reason][0])+'</p>':'')+
 '<div class="sources">'+external('https://www.coingecko.com/en/coins/'+asset.asset,'CoinGecko registry')+external(link,'GeckoTerminal pool')+'</div></div>';
 $('addresses').onclick=showAddresses;
 for(const o of $('inspect').querySelectorAll('[data-address]'))o.onclick=showAddresses;
}
function showAddresses(){
 const r=report.results[selected];
 const rows=[['Registry mint',report.anchor.mint],['Pool token',r.mint],['Quoted against',r.peer],['Expected USDC',USDC],['Pool address',r.pool]];
 $('addressDetail').innerHTML='<p class="type">EVIDENCE / SOLANA</p><h2>Full addresses</h2><p>Compare every character, including its case.</p>'+rows.map(([label,value],k)=>'<div class="adrow"><b>'+label+'</b><div><code>'+e(value||'Unavailable')+'</code>'+(value?'<button data-copy="'+k+'" aria-label="Copy '+label+'" class="square">'+i('copy')+'</button>':'')+'</div></div>').join('');
 popup('addressDetail');
 for(const el of $('addressDetail').querySelectorAll('button'))el.onclick=async()=>{try{await navigator.clipboard.writeText(rows[+el.dataset.copy][1]);el.innerHTML=i('check');el.setAttribute('aria-label','Copied')}catch{el.textContent='Select manually'}};
}
function steps(){
 $('steps').innerHTML='<details><summary><span>'+i('trace')+'Investigation trail</span><span>'+report.trail.length+' steps '+i('down')+'</span></summary><ol>'+
 report.trail.map((v,k)=>'<li><span class="type">'+('0'+(k+1)).slice(-2)+'</span><div><b>'+e(v.action)+'</b><p>'+e(v.detail)+'</p></div>'+(v.url?external(v.url,'Source'):'<small>Local</small>')+'</li>').join('')+
 '</ol><p class="low">Open a source to request a fresh reading. Source values can change after a capture. Data provided by Coingecko.</p></details>';
}
function popup(name){
 for(const el of document.querySelectorAll('#popup .modal>section,#popup form'))el.hidden=el.id!==name;
 $('dismiss').hidden=(name==='working'&&working);
 if(!$('popup').open)$('popup').showModal();
 $('popup').scrollTop=0;
}
function page(j){
 menuKind=j;$('audit').hidden=j!=='audit';$('history').hidden=j!=='history';
 for(const [a,n] of [['caseNav','audit'],['logNav','history']]) {if(j===n)$(a).setAttribute('aria-current','page');else $(a).removeAttribute('aria-current')}
 if(j==='history'){
  $('history').innerHTML='<p class="type">THIS TAB</p><h1>Run history</h1><p>The saved case and your most recent live audits. Live runs clear when you reload.</p>'+
  [...items].reverse().map(({data,archive},k)=>'<button class="rowHit" data-view="'+(items.length-1-k)+'"><span><b>'+e(data.anchor.name)+'</b><small>'+e(utc(data.observedAt))+'</small></span><span>'+(archive?'Saved case':'Live run')+'</span><span>'+data.results.filter(v=>v.reason==='MATCH').length+' / '+data.results.length+' passed</span>'+i('right')+'</button>').join('');
  for(const a of $('history').querySelectorAll('button'))a.onclick=()=>reveal(items[Number(a.dataset.view)]);
 }
}
function reveal(rec){
 report=rec.data;archived=rec.archive;normalized=rec.spec;selected=0;
 page('audit');head();panel();evidence();steps();window.scrollTo({top:0});
}
function configure(v){
 const f=$('configure').elements;
 f.asset.value=v.asset||'';f.pools.value=(v.pools||[]).join('\n');f.tolerance.value=v.tolerance??100;$('invalid').textContent='';
}
function syncClock(){
 const n=Math.ceil((countdown-Date.now())/1000);
 if($('scan')){$('scan').disabled=n>0||working;$('scan').innerHTML=i('rerun')+(n>0?'Recheck in '+n+'s':'Recheck live')}
 $('configure').querySelector('button[type="submit"]').disabled=n>0||working;
 $('configure').querySelector('button[type="submit"]').innerHTML=(n>0?'Next run in '+n+'s':'Run live audit')+i('right');
 if(!working&&n<=0)clearInterval(syncClock.handle);
}
async function go(spec){
 if(working||Date.now()<countdown)return;
 let data;
 try{spec=input(spec)}catch(err){$('invalid').textContent=err.message;return}
 working=true;countdown=Date.now()+60000;
 clearInterval(syncClock.handle);syncClock.handle=setInterval(syncClock,1000);syncClock();
 $('currentTrail').replaceChildren();$('sourceError').textContent='';$('return').hidden=true;
 $('progressTitle').textContent='Checking sources…';
 popup('working');
 try{
  data=await run(spec,{onStep(v){
   const line=document.createElement('p');line.className='logStep '+v.status;
   const label=document.createElement('b');label.textContent=v.action+(v.status==='looking'?'…':'');line.append(label);
   if(v.detail){const sub=document.createElement('span');sub.textContent=v.detail;line.append(sub)}
   $('currentTrail').querySelector('.looking')?.remove();$('currentTrail').append(line);
  }});
  const item={data,archive:false,spec};
  if(items.length>=16)items.splice(1,1);
  items.push(item);reveal(item);
  $('popup').close();showToast('Live audit complete. Receipt ready.');
 }catch(err){
  $('sourceError').textContent=err.message+' Previous report retained.';
  $('progressTitle').textContent='Run incomplete';$('return').hidden=false;$('dismiss').hidden=false;
 }finally{working=false;syncClock()}
}
function download(){
 const out={capture:archived?'saved example':'interactive',report,routing:ticket(report,{archived})};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));
 a.download='mint-jury-'+report.anchor.asset+'-'+report.observedAt.replace(/:/g,'')+'.json';document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),1800);
 showToast('Export prepared · read-only JSON');
}
$('caseNav').onclick=()=>page('audit');$('logNav').onclick=()=>page('history');
$('why').onclick=()=>popup('methodCopy');
$('dismiss').onclick=$('return').onclick=()=>$('popup').close();
$('popup').addEventListener('cancel',ev=>{if(working)ev.preventDefault()});
$('fresh').onclick=()=>{configure({});popup('configure');$('configure').elements.asset.focus()};
for(const b of document.querySelectorAll('[data-demo]'))b.onclick=()=>configure(b.dataset.demo==='pair'?EXAMPLE:{asset:b.dataset.demo});
$('configure').onsubmit=ev=>{ev.preventDefault();go(Object.fromEntries(new FormData(ev.target)))};
const rec=await fetch('./record.json').then(x=>x.json()).catch(()=>null);
if(rec){items.push({archive:true,data:rec,spec:EXAMPLE});reveal(items[0])}
else{$('headline').textContent='Saved case unavailable. Use New audit to start.'}
