// Synthetic verification only. No participant data are read or saved.
'use strict';
console.log('Synthetic software checks only. No volunteer data or human outcomes.');
const fs=require('fs'),vm=require('vm'),a=require('assert').strict;
const path=require('node:path');
const locate=name=>[__dirname,path.resolve(__dirname,'..'),path.resolve(__dirname,'../..')].map(d=>path.join(d,name)).find(f=>fs.existsSync(f));
const src=fs.readFileSync(locate('Pari-0.6-Study.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
let time=100, elStore={}, handler,saved;
function el(id){
 if(!elStore[id])elStore[id]={id,value:'',hidden:false,checked:false,textContent:'',showModal(){this.open=true},close(){this.open=false},click(){if(this.onclick)this.onclick()},remove(){}};
 return elStore[id];
}
const doc={hidden:false, addEventListener(k,f){handler=f},getElementById:el, createElement:k=>el('dl'),body:{appendChild(){}}};
const ctx=vm.createContext({document:doc,window:{scrollTo(){}},performance:{now:()=>time},requestAnimationFrame:cb=>cb(),Blob,URL:{createObjectURL(b){saved=b;return 'blob:local'}},setTimeout:()=>{}});
function ev(s){return vm.runInContext(s,ctx)}
ev(src);
const data=ev('({bank,practice,pairBank,schedule,renderFacts,iconic,written,csv,fields,record})');
const refs=[...data.bank,...data.practice,...data.pairBank];
// Independent checker on closed, one-step examples. Duplicate signed evidence collapses.
for(const p of refs){
 const svg=data.iconic(p);
 a(!/undefined|NaN/.test(svg));
 a.equal(data.renderFacts(p,'diagram').includes('class="lines"'),false);
 a.equal(data.renderFacts(p,'text').includes('<svg'),false);
 a.equal(data.renderFacts(p,'paired').includes('<svg'),true);
 a(data.written(p).includes('class="lines"'));
 if(p.family==='match'){
  a.equal(p.correct,JSON.stringify(p.steps)===JSON.stringify(p.other||p.steps)?'same':'different'); continue;
 }
 const signs=new Set(),dict=new Map();
 let stock;
 for(const [k,x,y,z,t] of p.steps)if(k==='map'){dict.set(x,y);if(z)dict.set(z,t)}
 for(const [k,x,y,z,t] of p.steps){
  if(['yes','add'].includes(k))signs.add(x);
  if(k==='no')signs.add('!'+x);
  if(k==='drop')a(signs.delete(x));
  if(k==='inYes'||k==='inNo')signs.add((k==='inYes'?'':'!')+x.split(' ').map(n=>dict.get(n)||n).join(' '));
  if(k==='stock')stock=x+y;
  if(k==='test'){
   const v=x==='S'?stock:x;
   const result={'>':v>z,'<':v<z,'≥':v>=z,'≤':v<=z}[y];
   a.equal(typeof result,'boolean');signs.add((result?'':'!')+t);
  }
  if(k==='rule'&&signs.has(x))signs.add(y);
 }
 a.equal(p.correct, ['neither','supported','denied','both'][+signs.has(p.q)+2*signs.has('!'+p.q)]);
}
console.log('All 18 scored items, 3 practice items and 6 optional checks agree with the independent evaluator.');
// Optional cross-check against the shipped engine using actual actions, maps and tests.
if(process.argv[2]){
 const {Pari:P,Packs:K}=require(require('node:path').resolve(process.argv[2]));
 const states={yes:'supported',no:'denied',both:'both',unknown:'neither'};
 for(const p of [...data.bank,...data.practice]){
  const facts=[],rels=new Set(),names=new Set(),incoming=[],mapping=[],edits=[];
  function declare(triple){const [x,y,z]=triple.split(' ');names.add(x);names.add(z);rels.add(y)}
  const type='type Thing box',rel=y=>'relation '+y+' Thing Thing solid',obj=x=>'object '+x+' Thing';
  declare(p.q);
  let next=1;
  for(const [k,x,y,z,t] of p.steps){
   if(['yes','no','drop','add'].includes(k))declare(x);
   if(k==='yes'||k==='no')facts.push((k==='yes'?'tell ':'deny ')+x);
   if(k==='drop'||k==='add')edits.push((k==='drop'?'remove ':'add ')+x);
   if(k==='stock'){
    facts.push('value Stock number '+x,'value Step number '+Math.abs(y),'calc Next '+(y>0?'add':'subtract')+' Stock Step');
    edits.push('set Stock Next');
   }
   if(k==='test'){
    declare(t);
    const name=x==='S'?'Stock':'Value'+next,op={'>':'gt','<':'lt','≥':'ge','≤':'le'}[y];
    if(x!=='S')facts.push('value '+name+' number '+x);
    facts.push('value Limit'+next+' number '+z,'test Test'+next+': '+name+' '+op+' Limit'+next+' -> '+t);next++;
   }
   if(k==='rule'){declare(x);declare(y);facts.push('rule apply: '+x+' -> '+y)}
   if(k==='map'){
    const kind=/^[a-z]/.test(x)?'relation':'object';
    mapping.push(kind+' '+x+' -> '+y);if(z)mapping.push('object '+z+' -> '+t);
   }
   if(k==='inYes'||k==='inNo'){
    const [a,r,b]=x.split(' ');incoming.push(type,obj(a),obj(b),rel(r),(k==='inNo'?'deny ':'tell ')+x);
   }
  }
  if(edits.length){declare('Start marks End');facts.push('tell Start marks End','action change: Start marks End -> '+edits.join(' & '))}
  let source=[type,...[...names].map(obj),...[...rels].map(rel),...facts].join('\n');
  if(incoming.length)source=K.merge(source,incoming.join('\n'),{map:mapping.join('\n')}).source;
  let solved=P.solve(source);
  if(edits.length)solved=P.transition(source,'change',P.matches(solved,'change')[0]).model;
  a.equal(states[P.status(solved,...p.q.split(' '))],p.correct,p.item+' engine check');
 }
 console.log('All 21 scored and practice keys agree with the supplied Pari engine.');
}
const exported=[];let count={};
for(let i=1;i<=18;i++){
 const items=data.schedule(i);
 a.equal(new Set(items.map(t=>t.item)).size,24);
 for(let b=1;b<=3;b++){
  const subset=items.filter(t=>t.block===b);
  a.equal(new Set(subset.map(t=>t.correct)).size,4);
  a.equal(new Set(subset.map(t=>t.family)).size,6);
 }
 for(let p of items.filter(p=>p.phase==='main')){
  const key=[p.item,p.condition,p.block].join('-');count[key]=(count[key]||0)+1;
 }
}
a.equal(Object.keys(count).length,162);
for(let n of Object.values(count))a.equal(n,2);
console.log('18 sessions fully balance item × format × block.');
function click(act){
 a((el('screen').innerHTML+el('feedback').innerHTML).includes('data-act="'+act+'"'),act+' not found');
 el('screen').onclick({target:{closest(){return {dataset:{act}}}},detail:1});
}
function simulate(id,check){
 ev('intro()');
 el('code').value=String(id);el('consent').checked=true;click('begin');click('lesson1');click('lesson2');click('lesson3');click('practice0');
 for(let i=0;i<3;i++){time+=500;click('answer-neither');click(i<2?'practice'+(i+1):'startMain')}
 for(let j=0;j<(check?24:18);j++){
  if(j===0||j===6||j===12)click('continue');
  if(j===18)click('checks');
  const t=ev('active');
  if(j===2){doc.hidden=true;handler();doc.hidden=false;handler()}
  if(j===3){el('stop').click();el('cancelQuit').click()}
  time+=500+j;click('answer-'+(j===1?'unsure':t.correct));time+=157;click('confidence-75');
 }
 if(!check&&id===1){
 click('checks');time+=625;click('answer-same');click('confidence-50');
 a.equal(ev('rows.length'),19);click('skipChecks');a.equal(ev('rows.length'),18);
 }else if(!check)click('finish');
 click('export');a(saved);exported.push(saved.text());const rows=ev('rows');
 a.equal(rows.length,check?24:18);
 for(let j=0;j<rows.length;j++){let r=rows[j];a.equal(r.rt_ms,500+j);a.equal(r.hidden,+[2,3].includes(j));a.equal(r.confidence,75);a.equal(r.accuracy,+(j!==1));a.equal(r.response,j===1?'unsure':r.correct);}
 const csv=data.csv(rows);a.equal(csv.trim().split('\r\n').length,1+rows.length);
 for(let line of csv.trim().split('\r\n'))a.equal(line.split(',').length,18);
 el('stop').click();el('discard').click();a.equal(ev('rows.length'),0);
}
el('code').value='1';el('consent').checked=false;click('begin');a.match(el('error').textContent,/age requirement/);
for(let i=1;i<=18;i++)simulate(i,i%2===0);
console.log('18 simulated sessions, assigned practice, response, timer, visibility, export and discard passed.');

{
const orig=fs.readFileSync(locate('Pari-0.6-Study.html'),'utf8').split('<script>')[1].split('const el=id=>')[0];
const runner=vm.createContext({});
vm.runInContext(orig,runner);
const schedule=id=>vm.runInContext('schedule('+id+')',runner);
const analysis=locate('Pari-0.6-Analysis.html');
const html=fs.readFileSync(analysis,'utf8');
const js=html.split('<script>')[1].split('</script>')[0];
const els={};
for(const [,id] of html.matchAll(/\sid="([a-z]+)"/g)){
 if(els[id])continue;
 els[id]={classList:{toggle(){}},replaceChildren(){this.innerHTML=''},focus(){}};
}
let printed=false;
const env=vm.createContext({window:{print(){printed=true},scrollTo(){}},document:{getElementById(id){a(els[id],id);return els[id]}}});
vm.runInContext(js,env);
const A=vm.runInContext('Analyst',env);
function all(id,resp=q=>q.correct,full=true,hidden=()=>0){
 const rows=schedule(id).slice(0,full?24:18).map((q,k)=>{
  const answer=resp(q,k);
  return ['0.6',id,q.order,q.offset,q.phase,q.trial,q.block,q.position,q.item,q.family,q.variant,q.condition,q.correct,answer,+(q.correct===answer),1000+200*k,75,hidden(q,k)].join(',');
 });
 return [A.header,...rows].join('\r\n')+'\r\n';
}
const wrong=q=>q.correct==='neither'?'denied':'neither';
for(const id of [...Array.from({length:36},(_,i)=>i+1),4567,999999]){
 for(const count of [18,24]){
   const data=vm.runInContext('csv(schedule('+id+').slice(0,'+count+').map(p=>record('+id+',p,p.correct,3200.8,75,false)))',runner);
   const parsed=A.parse(data);
   a.equal(parsed.code,id);a.equal(parsed.checks.length,count-18);
   a.equal(parsed.main[0].ms,3201);
 }
}
console.log('Loaded 76 CSVs from actual pilot record(), schedule() and csv() functions across 38 session codes.');
const reports=Array.from({length:18},(_,i)=>all(i+1));
a.equal(A.parse('\uFEFF'+all(999999)).code,999999);
a.equal(A.parse(all(1,q=>q.correct,false)).checks.length,0);
a.equal(A.ingest([...reports,...reports]).sessions.length,0);
a.equal(A.ingest([...reports,...reports]).duplicateGroups,18);
a.equal(A.ingest([all(1),null,'',all(1).replace('action1','foreign1'),all(2)]).sessions.length,2);
let x=A.summarise(A.ingest(reports).sessions);
a.equal(x.n,18);a.equal(x.checkN,18);
a(x.orderCounts.flat().every(n=>n===1));
a(x.summary.every(v=>v.acc===100&&v.unsure===0&&v.conf===75&&v.gap===-25&&v.timedCount===18&&v.timedTrials===108));
a(x.paired.every(t=>t.delta===0&&t.tie===18&&t.interval===null));
a.equal(x.match[0].good,54);a.equal(x.match[1].good,54);
a.equal(x.collision.n,18);a.equal(x.collision.value,0);
a(x.collision.items.every(v=>v.n===6&&v.m===6&&v.paired===6));
x=A.summarise(A.ingest([all(1)]).sessions);
a.equal(x.collision.n,0);a.equal(x.collision.value,null);
a.equal(x.summary[0].rt,1500);a.equal(x.summary[1].rt,2700);a.equal(x.summary[2].rt,3900);
x=A.summarise(A.ingest(Array.from({length:18},(_,i)=>all(i+1,q=>q.condition==='paired'?q.correct:wrong(q),false))).sessions);
a.equal(x.paired[0].delta,100);a.equal(x.paired[1].delta,100);a.equal(x.collision.value,100);
x=A.summarise(A.ingest(Array.from({length:18},(_,i)=>all(i+1,()=>'unsure'))).sessions);
a.equal(x.collision.value,0);a.equal(x.summary[0].unsure,100);a.equal(x.summary[1].rt,null);a.equal(x.match[0].unsure,54);
const varying=A.ingest(Array.from({length:18},(_,i)=>all(i+1,q=>q.condition==='text'&&i<6?wrong(q):q.correct,true,q=>+(q.condition==='text'))));
x=A.summarise(varying.sessions);
a.equal(x.hidden,108);a.equal(x.summary[0].rt,null);
a.equal(A.summarise(varying.sessions,false).summary[0].timedCount,12);
a(Math.abs(x.paired[0].delta-100/3)<0.0001);
a(x.paired[0].interval[0]<x.paired[0].delta&&x.paired[0].interval[1]>x.paired[0].delta);
a.deepEqual(x.paired[0].interval,A.summarise(varying.sessions).paired[0].interval);
const fixture=[];
for(const condition of ['text','diagram']){
 const n=condition==='text'?2:4;
 for(let i=0;i<n;i++)fixture.push({condition,item:'action1',response:i===0?'denied':'unsure'});
}
a.equal(A.collision(fixture).value,12.5);
const source=all(3).trim().split('\r\n');
for(let j=0;j<A.header.split(',').length;j++){
 let row=source[1].split(',');row[j]='__invalid__';let tmp=source.slice();tmp[1]=row.join(',');
 a.throws(()=>A.parse(tmp.join('\n')));
}
a.throws(()=>A.parse(source.slice(0,18).join('\n')));
a.throws(()=>A.parse('a'.repeat(65537)));
a.throws(()=>A.parse(source.slice(0,20).join('\n')));
const read=async files=>env.load(files.map(t=>({size:t.length,text:async()=>t})));
(async()=>{
 const generated=await Promise.all(exported);
 await read(generated);
 a.equal(A.ingest(generated).sessions.length,18);
 a.equal(A.summarise(A.ingest(generated).sessions).checkN,9);
 a(els.output.innerHTML.includes('Mapping and rule'));
 a.equal(A.ingest([generated[0].replace('0.6,','0.3,')]).sessions.length,0);
 a(A.summarise(A.ingest(reports).sessions).topic.every(x=>x.hits.every(y=>y===100)));
 await read(reports);a(els.output.innerHTML.includes('18 / 18'));a.equal(els.print.disabled,false);
 els.print.onclick();a(printed);
 els.timing.onchange({target:{checked:false}});a(els.output.innerHTML.includes('correct trials only'));
 await read([all(100),'evil,html,</table><img>']);
 a(els.quality.innerHTML.includes('1 excluded'));a(!els.quality.innerHTML.includes('evil'));a(!els.quality.innerHTML.includes('img'));
 await read([all(999),all(999)]);a.equal(els.print.disabled,true);a(els.quality.innerHTML.includes('Repeated session code'));
 const inProgress=read(reports);els.clear.onclick();await inProgress;
 a.equal(els.output.innerHTML,'');a.equal(els.quality.innerHTML,'');
 console.log('Pilot analysis passed all 18 schedules, perfect / wrong / unsure, matched 12.5% collision, grouped bootstrap, invalid inputs, duplicate quarantine, optional checks, timing flags and offline report controls.');
})().catch(e=>{console.error(e);process.exitCode=1});

}
