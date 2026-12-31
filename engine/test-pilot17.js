// Software checks only. No volunteer data. Simulate the page and clock, then
// reconstruct each semantic and geometric stimulus from the visible content.
'use strict';
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),vm=require('node:vm');
const {Sign17:S,Census17:C}=require(process.argv[3]||'./pari.js');
const file=process.argv[2]||path.resolve(__dirname,'../study/Evidence-study.html');
const html=fs.readFileSync(file,'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const intro=html.split('<script>')[0];
const header='schedule,position,item,condition,initial_sufficient,revised_sufficient,confidence,elapsed_ms,interrupted';
a.equal(fs.readFileSync(path.join(path.dirname(file),'Evidence-responses.csv'),'utf8'),header+'\r\n');
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest|sendBeacon|sessionStorage|document.cookie|<img\b/i);
const key={A:'YY',B:'NN',C:'YN',D:'NY',E:'YY',F:'NN',G:'YN',H:'NY',I:'YY',J:'NN',K:'YN',L:'NY',P:'NY'};
function session(){
 const entries=Array.from(intro.matchAll(/<[^<>]+ id="(\w+)"([^<>]*)>/g),m=>[m[1],{hidden:m[2].includes('hidden'),value:''}]);
 const nodes=Object.fromEntries(entries);a.equal(entries.length,Object.keys(nodes).length);
 let now=0,blob,count=0,listener;
 const document={hidden:false,getElementById:k=>nodes[k],createElement:()=>({click(){count++}}),addEventListener:(k,fn)=>{a.equal(k,'visibilitychange');listener=fn}};
 const ctx=vm.createContext({document,performance:{now:()=>now},URL:{createObjectURL:b=>{blob=b}},Blob,setTimeout(){}});
 vm.runInContext(script,ctx);
 const state=k=>JSON.parse(JSON.stringify(vm.runInContext(k,ctx)));
 return {state,nodes,hit:k=>nodes[k].onclick(),advance:n=>now+=n,loaded:()=>blob.text(),saved:()=>count,hide:()=>{document.hidden=true;listener();document.hidden=false;listener()}}
}
let drawings=0,readings=0,conclusions=0;
const decode=s=>s.replaceAll('&gt;','>').replaceAll('&lt;','<');
function compare({id,forms:{T,G,D}}){
 const text=T.match(/<pre>([^<]+)<\/pre>/)[1],r=S.readText(decode(text));
 for(const f of [G,D]){
   const s=f.match(/<svg[^>]*>[\s\S]*?<\/svg>/)[0];
   a.deepEqual(S.readSVG(s),r);a.deepEqual(S.readGeometry(s.replace(/<text [^>]*>[^<]*<\/text>/g,'')),r);
   a(f.includes('aria-label="'+text.replaceAll('\n','. ')+'"'));
   drawings++
 }
 a(!T.includes('<svg'));a(!G.includes('<pre>'));
 a.equal(D.replace(/<div class="diagram".*?<\/div>/g,''),T);
 a.equal(D.replace(/<pre>[^<]+<\/pre>/g,''),G);
 const rows=Array.from(T.matchAll(/<tr><td>([A-E])( · extra)?<\/td><td>R([1-5])<\/td><td>([+−])<\/td><\/tr>/g),m=>({
   channel:m[1],extra:!!m[2],roots:['R'+m[3]],vote:+(m[4]==='+')
 }));
 a.equal(rows.map(q=>q.channel).join(''),'ABCDE');a.deepEqual(rows.map(q=>q.extra),[false,false,false,false,true]);
 const flags=Array.from(T.matchAll(/([A-E])–([A-E])/g),m=>m[1]+m[2]);a(flags.length);
 const edges=[];
 for(const x of rows)for(const y of rows)if(x.channel<y.channel)edges.push({a:x.channel,b:y.channel,flag:flags.includes(x.channel+y.channel)?'linked':'unflagged'});
 const answers=[];
 for(const n of [4,5]){
   const seen=rows.slice(0,n);
   // Independent transitive closure of the visible relations.
   const reach=seen.map(x=>seen.map(y=>x===y||(r.unit!=='report'&&x.roots[0]===y.roots[0])||
     (r.unit==='guarded'&&flags.includes([x.channel,y.channel].sort().join('')))));
   for(let h=0;h<n;h++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(reach[i][h]&&reach[h][j])reach[i][j]=true;
   const blocks=[...new Set(reach.map(l=>l.map((v,i)=>v?i:'').join('')))];
   const votes=blocks.map(b=>[...new Set([...b].map(i=>seen[i].vote))]);
   const [no,yes]=[0,1].map(k=>votes.filter(v=>v.length===1&&v[0]===k).length);
   const active=C.groups(seen,r.unit,{edges});
   a.equal(active.yes,yes);a.equal(active.no,no);a.equal(active.mixed,blocks.length-no-yes);
   const qualifies=yes!==no&&Math.max(yes,no)>=r.minimum&&Math.min(yes,no)<=(r.opposition??Infinity);
   const answer=C.decide(r,active);a.equal(answer,qualifies?Number(yes>no):null);
   answers.push(qualifies?'Y':'N');conclusions++;
 }
 a.equal(answers.join(''),key[id]);readings++
}
const frequency=()=>new Map();
function bump(m,k){m.set(k,(m.get(k)||0)+1)}
async function main(){
 const {state}=session(),items=state('items');a.equal(items.length,12);
 for(const item of items)compare(item);
 const practice=Array.from(intro.matchAll(/<\/summary><div>([\s\S]*?)<\/div><\/details>/g),m=>m[1]);
 a.equal(practice.length,3);compare({id:'P',forms:{T:practice[0],G:practice[1],D:practice[2]}});
 a.equal(drawings,26);a.equal(readings,13);a.equal(conclusions,26);
 for(const k of ['initial','revised']){
  const s=intro.split('<select id="'+k+'">')[1].split('</select>')[0];
  a(s.includes('value="Y">Yes, conclude'));a(s.includes('value="N">No, abstain'))
 }
 const positions=frequency(),carry=frequency(),pairs=frequency(),orders=new Set();
 for(let schedule=1;schedule<=36;schedule++){
  const {nodes,hit,advance,loaded,saved,hide}=session();
  hit('next');hit('save');a(nodes.trial.hidden);a.equal(saved(),0);
  hit('blank');a.equal(await loaded(),header+'\r\n');
  for(const n of ['',-1,0,10.5,37,'x']){nodes.schedule.value=n;hit('start');a(nodes.pause.hidden)}
  nodes.schedule.value=schedule;hit('start');a(nodes.intro.hidden);a(!nodes.pause.hidden);
  const displayed=[];
  for(let i=0;i<12;i++){
   advance(3100);hide();hit('next');hit('next');a(!nodes.trial.hidden);hit('submit');a(!nodes.trial.hidden);
   const item=items.find(q=>nodes.title.textContent===(i+1)+' of 12 · '+q.title);a(item);
   const mode=Object.keys(item.forms).find(m=>item.forms[m]===nodes.forms.innerHTML);a(mode);
   const reply=i%2?'YN':'NY';
   displayed.push([item.id,mode,reply]);
   nodes.initial.value=reply[0];nodes.revised.value=reply[1];hit('submit');a(!nodes.trial.hidden);
   nodes.confidence.value='7';hit('submit');a(!nodes.trial.hidden);
   nodes.confidence.value='4';nodes.initial.value='E';hit('submit');a(!nodes.trial.hidden);
   nodes.initial.value=reply[0];nodes.revised.value='';hit('submit');a(!nodes.trial.hidden);
   nodes.revised.value=reply[1];
   if(i===4)hide();
   advance(90+i);hit('submit');a(nodes.trial.hidden);hit('submit');a.equal(nodes.forms.innerHTML,'');
   for(const k of ['initial','revised','confidence'])a.equal(nodes[k].value,'')
  }
  hit('next');a(nodes.trial.hidden);a(!nodes.done.hidden);a.equal(saved(),1);hit('save');a.equal(saved(),2);
  const csv=(await loaded()).trim().split('\r\n');a.equal(csv.shift(),header);a.equal(csv.length,12);
  let ids='',modes='';
  const outcomes=new Set();
  for(const [i,r] of csv.entries()){
   const [s,p,id,c,add,swap,conf,time,interrupt]=r.split(',');
   a.deepEqual([+s,+p,id,c,add+swap,+conf,+time,+interrupt],[schedule,i+1,...displayed[i],4,90+i,Number(i===4)]);
   outcomes.add(key[id]+c);bump(positions,[id,c,p].join('/'));
   if(i){bump(carry,modes[i-1]+c);bump(pairs,ids[i-1]+id)}
   ids+=id;modes+=c
  }
  const n=Math.floor((schedule-1)/3),alphabet='TGD';
  const expected=[0,1,11,2,10,3,9,4,8,5,7,6].map(j=>'ABCDEFGHIJKL'[(j+n)%12]).join('');
  const fmt=[...'TGDTDGTDGDTG'].map(c=>alphabet[(3+(schedule-1)%3+(n%2?-1:1)*alphabet.indexOf(c))%3]).join('');
  a.equal(ids,expected);a.equal(modes,fmt);
  a.equal(outcomes.size,12);orders.add(ids+modes);
  hit('stop');hit('save');a.equal(saved(),2);a(!nodes.stopped.hidden);a(nodes.done.hidden)
 }
 a.equal(orders.size,36);
 for(const [m,n,value] of [[positions,432,1],[carry,6,66],[pairs,132,3]]){
  a.equal(m.size,n);a([...m.values()].every(x=>x===value))
 }
 const stop=session();stop.nodes.schedule.value='2';stop.hit('start');stop.hit('next');
 stop.nodes.initial.value='N';stop.nodes.revised.value='Y';stop.nodes.confidence.value='2';stop.hit('submit');
 a.equal(stop.state('rows').length,1);stop.hit('next');stop.nodes.initial.value='Y';stop.hit('stop');
 stop.hit('save');stop.hit('start');stop.hit('next');
 a.equal(stop.state('rows').length,0);a(stop.nodes.trial.hidden);a(!stop.nodes.stopped.hidden);a.equal(stop.nodes.initial.value,'');a.equal(stop.saved(),0);
 console.log('Evidence pilot software only. 36 schedules, 432 scripted trials, 26 signed diagrams, rule equivalence, 26 independent grouping decisions, order balance, clock, interruption, voluntary export and discard passed. No human data.')
}
main().catch(e=>{console.error(e);process.exitCode=1});
