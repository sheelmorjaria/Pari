// Simulation only. No human observations and no live browser measurements.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict');
const path=require('node:path'),{Origin12:O,Glyph12:G}=require(process.argv[3]||'./pari.js');
const html=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../study/Ontology-study.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest|sendBeacon|sessionStorage|document.cookie/);
const schedules={},positions={},carry={},items={};
function bump(map,key){map[key]=(map[key]||0)+1}
const answers={A:'NYFYN',B:'YNYNF',C:'YYNFN',D:'YFNNY'};
function session(){
 const entries=Array.from(html.matchAll(/<[^<>]+ id="(\w+)"([^<>]*)>/g),m=>[m[1],{hidden:m[2].includes('hidden')}]);
 const nodes=Object.fromEntries(entries);a.equal(entries.length,Object.keys(nodes).length);
 let now=0,file,count=0,listener;
 const document={hidden:false,getElementById:k=>nodes[k],createElement:()=>({click(){count++}}),addEventListener:(k,f)=>{a.equal(k,'visibilitychange');listener=f}};
 const ctx=vm.createContext({document,performance:{now:()=>now},URL:{createObjectURL:b=>{file=b}},Blob,setTimeout(){}});
 vm.runInContext(script,ctx);
 return {nodes,all:JSON.parse(JSON.stringify(vm.runInContext('items',ctx))),hit:k=>nodes[k].onclick(),advance:n=>now+=n,loaded:()=>file.text(),saved:()=>count,hide:()=>{document.hidden=true;listener();document.hidden=false;listener()}}
}
function compare(item){
 const plain=G.read(item.forms.G),compact=G.read(item.forms.H);
 a.deepEqual(plain.defs,[]);a.equal(plain.tree.length,2);a.equal(compact.defs.length,3);
 const print=doc=>'<pre>'+O.write(doc.tree,doc.defs).replaceAll('&','&amp;')+'</pre>';
 a.equal(item.forms.T,print(plain));a.equal(item.forms.C,print(compact));
 a.deepEqual(O.expand(compact.tree,compact.defs),plain.tree);
 const target=plain.tree.find(r=>r[1]===item.target)[2],nested=compact.tree.find(r=>r[1]===item.target)[2];
 const lib=new Map(compact.defs.map(d=>[d.name,d.body]));
 const depth=x=>typeof x==='string'?(lib.has(x)?1+depth(lib.get(x)):0):Math.max(...x.slice(1).map(depth));
 a.equal(depth(nested),'AD'.includes(item.id)?3:2);
 const yes=[];a.equal(new Set(item.order).size,5);
 for(let mask=0;mask<32;mask++){
  const data=Object.fromEntries(item.order.map((k,i)=>[k,!!(mask&(1<<i))]));
  const solve=x=>{
   if(typeof x==='string'){if(lib.has(x))return solve(lib.get(x));a(Object.hasOwn(data,x));return data[x]}
   if(x[0]==='not')return !solve(x[1]);a.equal(x[0],'and');return solve(x[1])&&solve(x[2])
  };
  a.equal(solve(target),solve(nested));if(solve(target))yes.push(data)
 }
 a.equal(yes.length,2);
 a.equal(item.order.map(k=>yes.every(v=>v[k])?'Y':yes.every(v=>!v[k])?'N':'F').join(''),answers[item.id])
}
async function check(){
 const trial=session();
 a.equal(trial.all.length,4);
 for(const item of trial.all)compare(item);
 const practice=[...html.matchAll(/<svg\b[\s\S]*?<\/svg>/g)].slice(0,2).map(m=>G.read(m[0]));
 a.deepEqual(O.expand(practice[1].tree,practice[1].defs),practice[0].tree);
 a.equal(O.write(practice[0].tree,[]),'cause Tour Day & Open & !Storm & Key\ncause Visit Day & Open & !Storm & Staff');
 for(let schedule=1;schedule<=16;schedule++){
   const {nodes,all,hit,advance,loaded,saved,hide}=session();
   hit('next');hit('save');a(nodes.trial.hidden);a.equal(saved(),0);
   hit('blank');const header=await loaded();a.equal(header.trim(),'schedule,position,item,condition,answer,confidence,elapsed_ms,interrupted');
   for(const s of [0,17,1.5]){nodes.schedule.value=s;hit('start');a(nodes.pause.hidden)}
   nodes.schedule.value=schedule;hit('start');a(nodes.intro.hidden);a(!nodes.pause.hidden);
   const displayed=[];
   for(let i=0;i<4;i++){
     advance(8000);hide();hit('next');a(!nodes.trial.hidden);hit('submit');a(!nodes.trial.hidden);
     const item=all.find(z=>'What must be true for '+z.target+'?'===nodes.target.textContent);a(item);
     const mode=Object.keys(item.forms).find(k=>item.forms[k]===nodes.forms.innerHTML);a(mode);displayed.push([item.id,mode]);
     const reply=answers[item.id];
     item.order.forEach((name,j)=>{a.equal(name,nodes['name'+j].textContent);nodes['q'+j].value=reply[j]});
     hit('submit');a(!nodes.trial.hidden);nodes.confidence.value='4';
     if(i===1)hide();advance(20+i);hit('submit');a(nodes.trial.hidden);a.equal(nodes.forms.innerHTML,'');hit('submit')
   }
   a(!nodes.done.hidden);hit('save');a.equal(saved(),2);const data=(await loaded()).trim().split('\r\n');a.equal(data.shift(),header.trim());a.equal(data.length,4);
   let last='',order='';
   for(const [i,row] of data.entries()){
     const [s,p,id,c,answer,conf,time,interrupt]=row.split(',');
     a.deepEqual([+s,+p,answer,conf,+time,+interrupt],[schedule,i+1,answers[id],'4',20+i,Number(i===1)]);
     a.deepEqual([id,c],displayed[i]);
     order+=c;bump(positions,c+p);bump(items,id+c);bump(schedules,id+p+c);if(last)bump(carry,last+c);last=c
   }
   a.equal([...order].sort().join(''),'CGHT');
   hit('stop');hit('save');a.equal(saved(),2);a(!nodes.stopped.hidden);a(nodes.done.hidden)
 }
 const stop=session();stop.nodes.schedule.value=1;stop.hit('start');stop.hit('next');stop.nodes.q1.value='N';stop.hit('stop');
 a(stop.nodes.trial.hidden);a(!stop.nodes.stopped.hidden);a.equal(stop.nodes.q1.value,'');stop.hit('save');a.equal(stop.saved(),0);
 for(const [map,count,value] of [[schedules,64,1],[carry,12,4],[items,16,4],[positions,16,4]]){
   a.equal(Object.keys(map).length,count);a(Object.values(map).every(n=>n===value))
 }
 console.log('Ontology pilot software simulation only. 16 schedules, 64 trials, 128 truth assignments, two-level and three-level recovery, interruption, consent, discard, CSV and balance checks passed. No volunteer results.')
}
check().catch(error=>{console.error(error);process.exitCode=1});
