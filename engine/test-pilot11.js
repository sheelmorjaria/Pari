// Simulates HTML controls and the clock. No people, real browser or timing observations.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict');
const path=require('node:path'),{Syntax10:S,Glyph11:G}=require(process.argv[3]||'./pari.js');
const html=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../study/Concepts-study.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest/);
const schedules={},positions={},carry={},items={};
function bump(map,key){map[key]=(map[key]||0)+1}
const answers={A:'first',B:'neither',C:'second',D:'both'};
async function check(){
 for(let schedule=1;schedule<=16;schedule++){
   const nodes=Object.fromEntries(Array.from(html.matchAll(/<[^<>]+ id="(\w+)"([^<>]*)>/g),m=>[m[1],{hidden:m[2].includes('hidden')}]));
   let now=0,file;
   const ctx=vm.createContext({document:{getElementById:k=>nodes[k],createElement:()=>({click(){}})},performance:{now:()=>now},URL:{createObjectURL:b=>{file=b}},Blob,setTimeout(){}});
   vm.runInContext(script,ctx);
   const all=vm.runInContext('items',ctx);
   const hit=k=>nodes[k].onclick();
   hit('blank');const header=await file.text();a.equal(header.trim(),'schedule,position,item,condition,answer,confidence,elapsed_ms');
   for(const s of [0,17,1.5]){nodes.schedule.value=s;hit('start');a(nodes.pause.hidden)}
   nodes.schedule.value=schedule;hit('start');a(nodes.intro.hidden);a(!nodes.pause.hidden);
   for(let i=0;i<4;i++){
     now+=8000;hit('next');a(!nodes.trial.hidden);hit('submit');a(!nodes.trial.hidden);
     const item=all.find(z=>z.facts===nodes.facts.textContent);a(item);
     const lines=item.forms.T.replace(/<\/?pre>/g,'').replaceAll('&amp;','&').split('\n');
     const truth=Object.fromEntries(item.facts.split(' · ').map(f=>f.split(' = ')).map(([k,v])=>[k,v==='yes']));
     const formulae=lines.map(l=>l.split(' ').slice(2).join(' ')),values=formulae.map(f=>f.split(' & ').every(k=>k.startsWith('!')?!truth[k.slice(1)]:truth[k]));
     a.equal(values[0]?values[1]?'both':'first':values[1]?'second':'neither',answers[item.id]);
     const full=formulae.map((f,j)=>['cause',item.outputs[j],S.expression(f)]);
     const defs=[{name:'Group',params:[],body:full[0][2][1]}];a.deepEqual(defs[0].body,full[1][2][1]);
     a.equal(item.forms.G,full.map(t=>G.figure(t,[])).join(''));
     a.equal(item.forms.H,G.definition(defs[0],defs)+full.map(t=>G.figure(['cause',t[1],['and','Group',t[2][2]]],defs)).join(''));
     a(Object.values(item.forms).includes(nodes.forms.innerHTML));
     nodes.answer.value=answers[item.id];hit('submit');a(!nodes.trial.hidden);
     nodes.confidence.value='4';now+=20+i;hit('submit');a(nodes.trial.hidden);a.equal(nodes.forms.innerHTML,'')
   }
   a(!nodes.done.hidden);hit('save');const data=(await file.text()).trim().split('\r\n');a.equal(data.shift(),header.trim());a.equal(data.length,4);
   let last='',order='';
   for(const [i,row] of data.entries()){
     const [s,p,id,c,answer,conf,time]=row.split(',');
     a.deepEqual([+s,+p,answer,conf,+time],[schedule,i+1,answers[id],'4',20+i]);
     order+=c;bump(positions,c+p);bump(items,id+c);bump(schedules,id+p+c);if(last)bump(carry,last+c);last=c
   }
   a.equal([...order].sort().join(''),'CGHT')
 }
 for(const [map,count,value] of [[schedules,64,1],[carry,12,4],[items,16,4],[positions,16,4]]){
   a.equal(Object.keys(map).length,count);a(Object.values(map).every(n=>n===value))
 }
 console.log('Software simulation only. All 16 pilot schedules, 64 trials, drawing equivalence, scoring key, balanced allocations, timer and CSV controls passed. No volunteer results.')
}
check().catch(error=>{console.error(error);process.exitCode=1});
