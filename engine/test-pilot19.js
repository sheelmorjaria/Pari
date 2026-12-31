// Software checks only. No volunteer data. Simulate the page and clock, then
// reconstruct each semantic and geometric stimulus from the visible content.
'use strict';
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),vm=require('node:vm');
const {Sign19:S,Proof19:P}=require(process.argv[3]||'./pari.js');
const file=process.argv[2]||path.resolve(__dirname,'../study/Limit-study.html');
const html=fs.readFileSync(file,'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const intro=html.split('<script>')[0];
const header='schedule,position,item,condition,world_true,proof_result,confidence,elapsed_ms,interrupted';
a.equal(fs.readFileSync(path.join(path.dirname(file),'Limit-responses.csv'),'utf8'),header+'\r\n');
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest|sendBeacon|sessionStorage|document.cookie|<img\b/i);
const key={A:'YY',B:'YU',C:'NO',D:'NU',E:'YY',F:'YU',G:'NO',H:'NU',I:'YY',J:'YU',K:'NO',L:'NU',P:'YU'};
const rules={};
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
const decode=s=>s.replaceAll('&gt;','>').replaceAll('&lt;','<').replaceAll('&amp;','&');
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
 // Independent semantic check, including the result of every rule.
 const opposite=s=>s.startsWith('!')?s.slice(1):'!'+s;
 const state=r.atoms.map((k,i)=>r.actual[i]==='1'?k:opposite(k));
 const satisfies=group=>r.facts.every(f=>group.includes(f))&&r.rules.every(rule=>rule.if.some(f=>!group.includes(f))||group.includes(rule.then));
 a(satisfies(state));
 const truth=state.includes(r.query);
 // Forward closure equals the intersection of all closed supersets of
 // facts in the independent alphabet A, !A, B, !B, C, !C.
 const symbols=r.atoms.flatMap(k=>[k,opposite(k)]);
 const closed=symbols.reduce((gs,k)=>gs.concat(gs.map(q=>q.concat(k))),[[]]).filter(satisfies);
 const forced=symbols.filter(k=>closed.every(g=>g.includes(k)));
 a(closed.length>0);
 const match=forced.includes(r.query),contra=forced.includes(opposite(r.query));a(!(match&&contra));
 const checked=P.run(r);a(checked.checked&&checked.actualValid);a.equal(checked.actualTruth,truth);
 a.deepEqual(checked.closure.slice().sort(),forced.slice().sort());
 a.equal(checked.derived,match);a.equal(checked.refuted,contra);
 a.equal((truth?'Y':'N')+(match?'Y':contra?'O':'U'),key[id]);
 rules[id]=r;conclusions+=2;readings++
}
const frequency=()=>new Map();
function bump(m,k){m.set(k,(m.get(k)||0)+1)}
async function main(){
 const {state}=session(),items=state('items');a.equal(items.length,12);
 for(const item of items)compare(item);
 const practice=Array.from(intro.matchAll(/<\/summary><div>([\s\S]*?)<\/div><\/details>/g),m=>m[1]);
 a.equal(practice.length,3);compare({id:'P',forms:{T:practice[0],G:practice[1],D:practice[2]}});
 a.equal(drawings,26);a.equal(readings,13);a.equal(conclusions,26);
 for(const [field,values] of [['initial',{Y:'Yes',N:'No'}],['revised',{Y:'Claim',O:'Opposite',U:'Neither'}]]){
  const s=intro.split('<select id="'+field+'">')[1].split('</select>')[0];
  for(const [k,v] of Object.entries(values))a(s.includes('value="'+k+'">'+v+'</option>'))
 }
 for(const [f,n] of [[r=>r.query,2],[r=>r.query.slice(-1),4],[r=>r.query.length,6],[(_,id)=>key[id],3]]){
   const cells=frequency();for(const v of items)bump(cells,f(rules[v.id],v.id));
   a.equal(cells.size,12/n);a([...cells.values()].every(x=>x===n))
 }
 a.equal(new Set(items.map(v=>JSON.stringify(rules[v.id]))).size,12);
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
   const reply=key[item.id];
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
 stop.nodes.initial.value='N';stop.nodes.revised.value='U';stop.nodes.confidence.value='2';stop.hit('submit');
 a.equal(stop.state('rows').length,1);stop.hit('next');stop.nodes.initial.value='B';stop.hit('stop');
 stop.hit('save');stop.hit('start');stop.hit('next');
 a.equal(stop.state('rows').length,0);a(stop.nodes.trial.hidden);a(!stop.nodes.stopped.hidden);a.equal(stop.nodes.initial.value,'');a.equal(stop.saved(),0);
 console.log('Limit pilot software only. 36 schedules, 432 scripted trials, 26 signed diagrams, form equivalence, 26 independent truth and proof checks, item, outcome and format balance, clock, interruption, voluntary export and discard passed. No human data.')
}
main().catch(e=>{console.error(e);process.exitCode=1});
