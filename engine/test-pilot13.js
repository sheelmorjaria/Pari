// Software simulation only. No human observations or real browser timings.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict');
const path=require('node:path'),{Origin12:O,Glyph12:G,Syntax10:S,Alignment13:L}=require(process.argv[3]||'./pari.js');
const html=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../study/Grounding-study.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest|sendBeacon|sessionStorage|document.cookie/);
const schedules={},positions={},carry={},items={},pairs={};
function bump(map,key){map[key]=(map[key]||0)+1}
const answers={A:'YNY',B:'NYN',C:'YYY',D:'UUN'};
function session(){
 const entries=Array.from(html.matchAll(/<[^<>]+ id="(\w+)"([^<>]*)>/g),m=>[m[1],{hidden:m[2].includes('hidden')}]);
 const nodes=Object.fromEntries(entries);a.equal(entries.length,Object.keys(nodes).length);
 let now=0,file,count=0,listener;
 const document={hidden:false,getElementById:k=>nodes[k],createElement:()=>({click(){count++}}),addEventListener:(k,f)=>{a.equal(k,'visibilitychange');listener=f}};
 const ctx=vm.createContext({document,performance:{now:()=>now},URL:{createObjectURL:b=>{file=b}},Blob,setTimeout(){}});
 vm.runInContext(script,ctx);
 return {nodes,all:JSON.parse(JSON.stringify(vm.runInContext('items',ctx))),hit:k=>nodes[k].onclick(),advance:n=>now+=n,loaded:()=>file.text(),saved:()=>count,hide:()=>{document.hidden=true;listener();document.hidden=false;listener()}}
}
const drawings=s=>[...s.matchAll(/<svg\b[\s\S]*?<\/svg>/g)].map(m=>G.read(m[0]));
let cases=0;
function compare(item){
 const versions=drawings(item.forms.G);
 const fromSVG=item.forms.G.replace(/<svg\b[\s\S]*?<\/svg>/g,s=>{
   const z=G.read(s);return '<pre>'+O.write(z.tree,z.defs).replaceAll('&','&amp;')+'</pre>'
 });
 a.equal(item.forms.T,fromSVG);
 a.equal(versions.length,item.id==='D'?3:2);
 const solutions=versions.map(z=>{
   a.equal(z.tree.length,1);a.equal(z.tree[0][0],'cause');a.equal(z.tree[0][1],item.output);a.equal(z.defs.length,2);
   const full=O.expand(z.tree,z.defs)[0][2],vars=Object.fromEntries(z.defs.map(d=>[d.name,d.body]));
   const truth=[];
   for(let k=0;k<4;k++){
     const env={[item.x]:!!(k&2),[item.y]:!!(k&1)};
     function solve(n){
       if(typeof n==='string'){
         if(Object.hasOwn(vars,n))return solve(vars[n]);
         a(Object.hasOwn(env,n));return env[n]
       }
       if(n[0]==='not')return !solve(n[1]);
       a.equal(n[0],'and');return solve(n[1])&&solve(n[2])
     }
     const out=solve(z.tree[0][2]);a.equal(out,solve(full));
     const sensors=Object.keys(vars).sort().map(name=>[name,solve(vars[name])]);
     truth.push({sensors,out});cases++
   }
   return {map:JSON.stringify(truth.map(x=>x.sensors)),rule:JSON.stringify(truth.map(x=>x.out)),probe:truth[item.a*2+item.b].out}
 });
 const [base,...later]=solutions,code=xs=>xs.every(Boolean)?'Y':xs.some(Boolean)?'U':'N';
 const key=code(later.map(v=>v.map!==base.map))+code(later.map(v=>v.rule!==base.rule))+code(later.map(v=>v.probe));
 a.equal(key,answers[item.id]);
 if(item.id==='D'){
   const pairs=[0,1].map(bit=>({id:'Obs'+bit,l:{Fog:bit,Cold:bit},r:{T:bit,U:bit}}));
   const aligns=L.infer(['Fog','Cold'],['T','U'],pairs);
   a.equal(aligns.count,2)
 }
}
async function check(){
 const trial=session();
 a.equal(trial.all.length,4);
 for(const item of trial.all)compare(item);
 const practice=drawings(html.split('<script>')[0]);a.equal(practice.length,2);
 const source=practice.map(z=>S.formula(O.expand(z.tree,z.defs)[0][2]));
 a.deepEqual(source,['Door & Day','Day & Door']);
 for(let schedule=1;schedule<=16;schedule++){
   const {nodes,all,hit,advance,loaded,saved,hide}=session();
   hit('next');hit('save');a(nodes.trial.hidden);a.equal(saved(),0);
   hit('blank');const header=await loaded();a.equal(header.trim(),'schedule,position,item,condition,answer,confidence,elapsed_ms,interrupted');
   for(const s of [0,17,1.5]){nodes.schedule.value=s;hit('start');a(nodes.pause.hidden)}
   nodes.schedule.value=schedule;hit('start');a(nodes.intro.hidden);a(!nodes.pause.hidden);
   const displayed=[];
   for(let i=0;i<4;i++){
     advance(8000);hide();hit('next');a(!nodes.trial.hidden);hit('submit');a(!nodes.trial.hidden);
     const item=all.find(z=>'Output · '+z.output===nodes.target.textContent);a(item);
     a.equal(nodes.name2.textContent,'Is the later output yes when '+item.x+' is '+(item.a?'yes':'no')+' and '+item.y+' is '+(item.b?'yes':'no')+'?');
     const mode=Object.keys(item.forms).find(k=>item.forms[k]===nodes.forms.innerHTML);a(mode);displayed.push([item.id,mode]);
     const reply=answers[item.id];
     for(let j=0;j<3;j++)nodes['q'+j].value=reply[j];
     hit('submit');a(!nodes.trial.hidden);nodes.confidence.value='4';
     if(i===1)hide();advance(20+i);hit('submit');a(nodes.trial.hidden);a.equal(nodes.forms.innerHTML,'');hit('submit')
   }
   a(!nodes.done.hidden);a.equal(saved(),1);hit('save');a.equal(saved(),2);const data=(await loaded()).trim().split('\r\n');a.equal(data.shift(),header.trim());a.equal(data.length,4);
   let last='',order='',prev='',ids='';
   for(const [i,row] of data.entries()){
     const [s,p,id,c,answer,conf,time,interrupt]=row.split(',');
     a.deepEqual([+s,+p,answer,conf,+time,+interrupt],[schedule,i+1,answers[id],'4',20+i,Number(i===1)]);
     a.deepEqual([id,c],displayed[i]);
     ids+=id;order+=c;bump(positions,c+p);bump(items,id+c);bump(schedules,id+p+c);
     if(last)bump(carry,last+c);if(prev)bump(pairs,prev+id);last=c;prev=id
   }
   a.equal([...order].sort().join(''),'GGTT');a.equal([...ids].sort().join(''),'ABCD');
   hit('stop');hit('save');a.equal(saved(),2);a(!nodes.stopped.hidden);a(nodes.done.hidden)
 }
 const stop=session();stop.nodes.schedule.value=1;stop.hit('start');stop.hit('next');stop.nodes.q1.value='N';stop.hit('stop');
 a(stop.nodes.trial.hidden);a(!stop.nodes.stopped.hidden);a.equal(stop.nodes.q1.value,'');stop.hit('save');a.equal(stop.saved(),0);
 for(const [map,count,value] of [[schedules,32,2],[pairs,12,4],[items,8,8],[positions,8,8]]){
   a.equal(Object.keys(map).length,count);a(Object.values(map).every(n=>n===value))
 }
 a.deepEqual(carry,{TT:12,TG:12,GG:12,GT:12});
 console.log('Grounding pilot software simulation only. All 16 schedules, 64 trials, '+cases+' assignments, translation and rule judgements, unresolved alignment, consent, discard, balance, interruption and CSV checks passed. No human results.')
}
check().catch(error=>{console.error(error);process.exitCode=1});
