// Software checks only. No volunteer data. Simulate the page and clock, then
// reconstruct each semantic and geometric stimulus from the visible content.
'use strict';
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),vm=require('node:vm');
const {Roles16:R}=require(process.argv[3]||'./pari.js');
const file=process.argv[2]||path.resolve(__dirname,'../study/Receipt-study.html');
const html=fs.readFileSync(file,'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const intro=html.split('<script>')[0];
const header='schedule,position,item,condition,add_changes,swap_changes,confidence,elapsed_ms,interrupted';
a.equal(fs.readFileSync(path.join(path.dirname(file),'Receipt-responses.csv'),'utf8'),header+'\r\n');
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
const fields={Sender:'source',Receiver:'target',Level:'level',Tick:'time','Receipt ID':'id'};
const slotNames=s=>Array.from(s.matchAll(/<b>([^<>]+)<\/b>/g),m=>fields[m[1]]);
function sentences(s){
 return Array.from(s.matchAll(/<p class="fact">(R\d) at tick (\d+) · (\w+) sent (\w+) a signal at (\d+)%\.<\/p>/g),m=>({
  phase:'check',id:m[1],time:+m[2],source:m[3],target:m[4],level:+m[5]/100
 }))
}
let drawings=0;
function diagrams(s){
 return Array.from(s.matchAll(/<svg\b[\s\S]*?<\/svg>/g),([img])=>{
  const coords=Array.from(img.matchAll(/<text x="(\d+)" y="(\d+)">([^<]+)<\/text>/g),m=>[m[1],m[2],m[3]]);
  a.deepEqual(coords.map(x=>x[0]+','+x[1]),['26,39','102,39','191,27','280,39','383,25']);
  const [id,source,when,target,strength]=coords.map(x=>x[2]);
  const time=+when.match(/^tick (\d+)$/)[1],pct=+strength.match(/^(\d+)%$/)[1];
  const widths=Array.from(img.matchAll(/<rect x="343" y="32" width="(\d+)"/g),m=>+m[1]);
  a.deepEqual(widths,[80,80*pct/100]);a(img.includes('d="M223 34L236 40L223 46Z"'));
  a(img.includes('aria-label="Receipt '+id+', tick '+time+', sender '+source+', receiver '+target+', level '+pct+' percent"'));
  drawings++;return {phase:'check',id,source,target,time,level:pct/100}
 })
}
function compare({id,forms:{T,G,D}}){
 const ks=slotNames(T),rows=sentences(T);
 a.deepEqual(rows.map(x=>x.id),['R1','R2','R3']);a.notEqual(rows[0].target,rows[1].target);
 a.deepEqual(ks,slotNames(G));a.deepEqual(ks,slotNames(D));a(ks.every(Boolean)&&ks.includes('source'));
 a.deepEqual(diagrams(G),rows);a.deepEqual(sentences(D),rows);a.deepEqual(diagrams(D),rows);
 a.deepEqual(diagrams(T),[]);a.deepEqual(sentences(G),[]);
 a.equal(D.replaceAll(/<svg\b[\s\S]*?<\/svg>/g,''),T);
 a.equal(D.replaceAll(/<p class="fact">[^<]+<\/p>/g,''),G);
 const base=rows.slice(0,2),swap=base.map((r,i)=>({...r,target:base[1-i].target}));
 const project=rs=>[...new Set(rs.map(r=>ks.map(k=>r[k]).join('/')))].sort();
 const sent=rs=>JSON.stringify(R.encode(rs,'shared',ks).facts);
 const answers=[rows,swap].map(rs=>{
  const change=JSON.stringify(project(base))!==JSON.stringify(project(rs));
  a.equal(sent(base)!==sent(rs),change);
  return change?'Y':'N'
 }).join('');
 a.equal(answers,key[id])
}
const frequency=()=>new Map();
function bump(m,k){m.set(k,(m.get(k)||0)+1)}
async function main(){
 const {state}=session(),items=state('items');a.equal(items.length,12);
 for(const item of items)compare(item);
 const practice=Array.from(intro.matchAll(/<\/summary><div>(.*?)<\/div><\/details>/g),m=>m[1]);
 a.equal(practice.length,3);compare({id:'P',forms:{T:practice[0],G:practice[1],D:practice[2]}});
 a.equal(drawings,78);
 for(const k of ['add','swap']){
  const s=intro.split('<select id="'+k+'">')[1].split('</select>')[0];
  a(s.includes('value="Y">Yes, it changes'));a(s.includes('value="N">No, it stays the same'))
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
   nodes.add.value=reply[0];nodes.swap.value=reply[1];hit('submit');a(!nodes.trial.hidden);
   nodes.confidence.value='7';hit('submit');a(!nodes.trial.hidden);
   nodes.confidence.value='4';nodes.add.value='E';hit('submit');a(!nodes.trial.hidden);
   nodes.add.value=reply[0];nodes.swap.value='';hit('submit');a(!nodes.trial.hidden);
   nodes.swap.value=reply[1];
   if(i===4)hide();
   advance(90+i);hit('submit');a(nodes.trial.hidden);hit('submit');a.equal(nodes.forms.innerHTML,'');
   for(const k of ['add','swap','confidence'])a.equal(nodes[k].value,'')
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
 stop.nodes.add.value='N';stop.nodes.swap.value='Y';stop.nodes.confidence.value='2';stop.hit('submit');
 a.equal(stop.state('rows').length,1);stop.hit('next');stop.nodes.add.value='Y';stop.hit('stop');
 stop.hit('save');stop.hit('start');stop.hit('next');
 a.equal(stop.state('rows').length,0);a(stop.nodes.trial.hidden);a(!stop.nodes.stopped.hidden);a.equal(stop.nodes.add.value,'');a.equal(stop.saved(),0);
 console.log('Receipt pilot software only. 36 schedules, 432 scripted trials, 78 diagrams, sentence equivalence, both change questions, order balance, clock, interruption, voluntary export and discard passed. No human data.')
}
main().catch(e=>{console.error(e);process.exitCode=1});
