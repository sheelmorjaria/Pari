// Software simulation only. No human observations or real browser timings.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict');
const path=require('node:path'),{Grammar15:F,Glyph15:G,Bridge15:B}=require(process.argv[3]||'./pari.js');
const html=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../study/Framework-study.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest|sendBeacon|sessionStorage|document.cookie/);
const schedules={},positions={},carry={},items={},pairs={};
function bump(map,key){map[key]=(map[key]||0)+1}
const answers={A:'PHC',B:'DTL',C:'P1E',D:'DQC',E:'P0L',F:'DQE'};
function session(){
 const entries=Array.from(html.matchAll(/<[^<>]+ id="(\w+)"([^<>]*)>/g),m=>[m[1],{hidden:m[2].includes('hidden')}]);
 const nodes=Object.fromEntries(entries);a.equal(entries.length,Object.keys(nodes).length);
 let now=0,file,count=0,listener;
 const document={hidden:false,getElementById:k=>nodes[k],createElement:()=>({click(){count++}}),addEventListener:(k,f)=>{a.equal(k,'visibilitychange');listener=f}};
 const ctx=vm.createContext({document,performance:{now:()=>now},URL:{createObjectURL:b=>{file=b}},Blob,setTimeout(){}});
 vm.runInContext(script,ctx);
 return {nodes,all:JSON.parse(JSON.stringify(vm.runInContext('items',ctx))),hit:k=>nodes[k].onclick(),advance:n=>now+=n,loaded:()=>file.text(),saved:()=>count,hide:()=>{document.hidden=true;listener();document.hidden=false;listener()}}
}
// Recover all three representations from the actual item the volunteer sees.
// Compute classifications from individual settings using threshold arithmetic.
const drawings=s=>[...s.matchAll(/<svg\b[\s\S]*?<\/svg>/g)].map(m=>m[0]);
const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let cases=0;
const words=s=>[...s.matchAll(/<pre>([^<>]+)<\/pre>/g)].map(m=>m[1]);
const valueCodes={'0':'0','1/4':'Q','1/2':'H','3/4':'T','1':'1'};
const action=s=>s==='1'||s==='1/2'||s==='3/4';
function compare(item){
 const {S,M,T}=item.forms;
 const sem=words(S).map(s=>F.read(s).model);
 a.equal(sem.length,2);
 const core=S.replaceAll(/<pre>[^<>]+<\/pre>/g,'');
 for(const [s,style] of [[M,'matrix'],[T,'tree']]){
   const images=drawings(s);
   a.equal(images.length,2);
   const recovered=images.map(svg=>G.read(svg));
   a(recovered.every(x=>x.style===style));a.deepEqual(recovered.map(x=>x.model),sem);
   a.equal(s.replaceAll(/<svg\b[\s\S]*?<\/svg>/g,''),core);
 }
 const [full,small]=sem,[u,v]=full.axes.map(x=>x.name);
 a.equal(full.axes.length,2);a.deepEqual(small.axes,full.axes.slice(0,1));a.equal(full.task,small.task);
 a.equal(item.questions[0],'What does the full frame report?');
 a.equal(item.questions[2],'Across all four settings, what changes in the reduced frame?');
 const pair=[...item.questions[1].matchAll(/(\w+) = ([01])/g)];a.equal(pair.length,2);
 a.equal(pair[0][1],u);a.equal(pair[1][1],v);
 const out=full.values[2*Number(pair[0][2])+Number(pair[1][2])];
 const report=B.compare(full,small);let exact=0,retained=0;
 for(let j=0;j<4;j++){
   const x=full.values[j],y=small.values[j>>1];
   if(x===y)exact++;
   if(action(x)===action(y))retained++;
   a.equal(report.rows[j].same,x===y);a.equal(report.rows[j].decisionSame,action(x)===action(y));cases++
 }
 a.equal(exact,report.same);a.equal(retained,report.decisionSame);
 const key=(full.task==='event'?'P':'D')+valueCodes[out]+(exact===4?'E':retained===4?'C':'L');
 a.equal(key,answers[item.id],item.id+' · '+key)
}
async function check(){
 const trial=session();
 a.equal(trial.all.length,6);
 for(const item of trial.all)compare(item);
 const before=html.split('<script>')[0],practice=drawings(before),samples=words(before).map(s=>F.read(s).model);
 a.equal(practice.length,4);a.equal(samples.length,2);
 for(const i of [0,1,2,3]){
   const result=G.read(practice[i]);a.equal(result.style,i<2?'matrix':'tree');a.deepEqual(result.model,samples[i%2])
 }
 a.equal(samples[0].task,'event');a.equal(samples[0].values[2],'1');
 a.equal(samples[1].task,'degree');a.equal(samples[1].values[0],'1/4');
 for(const [i,choices] of ['PD','0QHT1','ECL'].entries()){
   const body=before.split('<select id="q'+i+'">')[1].split('</select>')[0];
   a.equal(Array.from(body.matchAll(/<option value="(\w)">/g),m=>m[1]).join(''),choices)
 }
 for(let schedule=1;schedule<=36;schedule++){
   const {nodes,all,hit,advance,loaded,saved,hide}=session();
   hit('next');hit('save');a(nodes.trial.hidden);a.equal(saved(),0);
   hit('blank');const header=await loaded();a.equal(header.trim(),'schedule,position,item,condition,answer,confidence,elapsed_ms,interrupted');
   for(const s of [0,37,1.5]){nodes.schedule.value=s;hit('start');a(nodes.pause.hidden)}
   nodes.schedule.value=schedule;hit('start');a(nodes.intro.hidden);a(!nodes.pause.hidden);
   const displayed=[];
   for(let i=0;i<6;i++){
     advance(8000);hide();hit('next');a(!nodes.trial.hidden);hit('submit');a(!nodes.trial.hidden);
     const item=all.find(z=>'Questions · '+z.title===nodes.target.textContent);a(item);
     for(let j=0;j<3;j++)a.equal(nodes['name'+j].textContent,item.questions[j]);
     const mode=Object.keys(item.forms).find(k=>item.forms[k]===nodes.forms.innerHTML);a(mode);displayed.push([item.id,mode]);
     const reply=answers[item.id];
     for(let j=0;j<3;j++)nodes['q'+j].value=reply[j];
     hit('submit');a(!nodes.trial.hidden);nodes.confidence.value='4';
     if(i===1)hide();advance(20+i);hit('submit');a(nodes.trial.hidden);a.equal(nodes.forms.innerHTML,'');hit('submit')
   }
   a(!nodes.done.hidden);a.equal(saved(),1);hit('save');a.equal(saved(),2);const data=(await loaded()).trim().split('\r\n');a.equal(data.shift(),header.trim());a.equal(data.length,6);
   let last='',order='',prev='',ids='';
   for(const [i,row] of data.entries()){
     const [s,p,id,c,answer,conf,time,interrupt]=row.split(',');
     a.deepEqual([+s,+p,answer,conf,+time,+interrupt],[schedule,i+1,answers[id],'4',20+i,Number(i===1)]);
     a.deepEqual([id,c],displayed[i]);
     ids+=id;order+=c;bump(positions,c+p);bump(items,id+c);bump(schedules,id+p+c);
     if(last)bump(carry,last+c);if(prev)bump(pairs,prev+id);last=c;prev=id
   }
   a.equal([...order].sort().join(''),'MMSSTT');a.equal([...ids].sort().join(''),'ABCDEF');
   hit('stop');hit('save');a.equal(saved(),2);a(!nodes.stopped.hidden);a(nodes.done.hidden)
 }
 const stop=session();stop.nodes.schedule.value=1;stop.hit('start');stop.hit('next');stop.nodes.q1.value='N';stop.hit('stop');
 a(stop.nodes.trial.hidden);a(!stop.nodes.stopped.hidden);a.equal(stop.nodes.q1.value,'');stop.hit('save');a.equal(stop.saved(),0);
 for(const [map,count,value] of [[schedules,108,2],[pairs,30,6],[items,18,12],[positions,18,12],[carry,6,30]]){
   a.equal(Object.keys(map).length,count);a(Object.values(map).every(n=>n===value))
 }
 a(Object.keys(carry).every(s=>s[0]!==s[1]));
 console.log('Framework reading pilot, software only. All 36 schedules, 216 scripted trials, '+cases+' setting comparisons, both drawing readers, text readings, scoring key, order balance, interruption, voluntary export and discard passed. No human data.')
}
check().catch(error=>{console.error(error);process.exitCode=1})
