// Software simulation only. No human observations or real browser timings.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict');
const path=require('node:path'),{Origin12:O,Glyph12:G,Sign14:S,Bound14:B,Features14:F,Logic14:L,Policy14:P}=require(process.argv[3]||'./pari.js');
const html=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../study/Review-study.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
a.doesNotMatch(html,/fetch\(|localStorage|<script src|XMLHttpRequest|sendBeacon|sessionStorage|document.cookie/);
const schedules={},positions={},carry={},items={},pairs={};
function bump(map,key){map[key]=(map[key]||0)+1}
const answers={A:'NNU',B:'NYY',C:'YYN',D:'YNN'};
function session(){
 const entries=Array.from(html.matchAll(/<[^<>]+ id="(\w+)"([^<>]*)>/g),m=>[m[1],{hidden:m[2].includes('hidden')}]);
 const nodes=Object.fromEntries(entries);a.equal(entries.length,Object.keys(nodes).length);
 let now=0,file,count=0,listener;
 const document={hidden:false,getElementById:k=>nodes[k],createElement:()=>({click(){count++}}),addEventListener:(k,f)=>{a.equal(k,'visibilitychange');listener=f}};
 const ctx=vm.createContext({document,performance:{now:()=>now},URL:{createObjectURL:b=>{file=b}},Blob,setTimeout(){}});
 vm.runInContext(script,ctx);
 return {nodes,all:JSON.parse(JSON.stringify(vm.runInContext('items',ctx))),hit:k=>nodes[k].onclick(),advance:n=>now+=n,loaded:()=>file.text(),saved:()=>count,hide:()=>{document.hidden=true;listener();document.hidden=false;listener()}}
}
// Parse the actual rule images and records shown to the volunteer. Reconstruct
// the word-for-word text panels and evaluate the questions separately.
const drawings=s=>[...s.matchAll(/<svg\b[\s\S]*?<\/svg>/g)].map(m=>m[0]);
const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let cases=0;
function terms(x){
 const d=G.read(x);a.equal(d.defs.length,1);a.equal(d.tree.length,0);
 const [def]=d.defs;return {...def,text:O.declare(def)}
}
function threshold(x){const d=B.readSVG(x);return {...d,text:B.write(d.field,d.cut).text}}
function op(x){const d=S.readSVG(x);return {...d,text:S.write(d.fields,d).text}}
function evalRule(d,v,t=d.body){
 if(typeof t==='string'){a(Object.hasOwn(v,t));return v[t]}
 const m=evalRule(d,v,t[1]),n=evalRule(d,v,t[2]);
 if(t[0]==='and')return Math.min(m,n);
 if(t[0]==='or')return Math.max(m,n);
 a.equal(t[0],'op');return Number(d.table[2*m+n])
}
const yn=b=>b?'Y':'N';
function compare(item){
 const dec={A:terms,B:threshold,C:op,D:terms}[item.id],g=item.forms.G;
 const data=[...g.matchAll(/<tbody>(.*?)<\/tbody>/g)];a.equal(data.length,1);
 const rows=[...data[0][1].matchAll(/<tr>(.*?)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td>([0-9]+)<\/td>/g)].map(m=>+m[1]));
 const headings=[...g.matchAll(/<th scope="col">(.*?)<\/th>/g)].map(x=>x[1]);
 a(rows.every(r=>r.length===headings.length));
 const defs=drawings(g).map(dec);
 const reconstructed=g.replace(/<svg\b[\s\S]*?<\/svg>/g,s=>'<pre>'+safe(dec(s).text)+'</pre>');
 a.equal(reconstructed,item.forms.T);
 a.equal(defs.length,'AB'.includes(item.id)?2:1);
 a.equal(item.questions.length,3);a(item.questions.every(q=>q.endsWith('?')));
 let key;
 if(item.id==='A'){
   a.deepEqual(headings,['Dry','Wind','Fan','Spray']);a.equal(rows.length,4);
   const fit=defs.filter(d=>rows.every(([Dry,Wind,Fan,y])=>evalRule(d,{Dry,Wind,Fan})===y));
   const single=[0,1,2,3].some(t=>rows.every(([Dry,,,y])=>(t>>Dry&1)===y));
   const answers=fit.map(d=>evalRule(d,{Dry:1,Wind:1,Fan:0}));
   key=yn(single)+yn(fit.length===1)+(new Set(answers).size===2?'U':yn(answers[0]));
   const d=F.learn({fields:['Dry'],probes:['Wind','Fan']},rows.map(([Dry,Wind,Fan,y],i)=>({id:'R'+i,v:{Dry},extra:{Wind,Fan},y})));
   a.equal(d.status,'ambiguous');a(d.separate);a.equal(d.trials.filter(z=>z.consistent).length,2);
   cases+=rows.length*2
 }else if(item.id==='B'){
   a.deepEqual(headings,['Temperature','Lamp']);a.equal(rows.length,4);
   const [old,newer]=defs.map(d=>d.cut);
   const low=rows.every(([x,y])=>rows.every(([q,z])=>y===z||(x>=old)!==(q>=old)));
   key=yn(low)+yn(rows.every(([x,y])=>Number(x>=newer)===y))+yn(21>=newer);
   const d=F.learn({fields:['Heat'],categories:['Heat']},rows.map(([Heat,y],i)=>({id:'R'+i,v:{Heat:Number(Heat>=old)},raw:{Heat},y})));
   a.equal(d.status,'candidate');a.equal(d.candidate.cut,newer);
   cases+=rows.length*2
 }else if(item.id==='C'){
   a.deepEqual(headings,['Pump','Gate','Valve','Signal']);a.equal(rows.length,8);
   const d=defs[0];a.deepEqual(d.fields,headings.slice(0,3));
   const values=rows.map(([Pump,Gate,Valve,y],j)=>({id:'R'+j,v:{Pump,Gate,Valve},y}));
   const leaves=t=>typeof t==='string'?[t]:[...leaves(t[1]),...leaves(t[2])];
   const inputs=leaves(d.body);
   key=yn(inputs.every(x=>d.fields.includes(x)))+yn(inputs.length<=4&&values.every(t=>evalRule(d,t.v)===t.y))+yn(evalRule(d,{Pump:1,Gate:0,Valve:1}));
   const model=L.learn(d.fields,values);a.equal(model.base.consistent,0);a(model.proposal);
   for(const z of values)a.equal(L.predict(model.proposal.body,model.proposal.table,z.v),z.y);
   cases+=rows.length
 }else{
   a.equal(item.id,'D');a.equal(rows.length,4);
   const [d]=defs,names=headings.slice(2).map(n=>n.split(' · ')[1]);a.deepEqual(names,['A','B','A']);
   const panel=['study','check','repeat'].flatMap((phase,i)=>rows.map(([Power,Manual,...ys])=>({phase,key:''+Power+Manual,source:names[i],predicted:evalRule(d,{Power,Manual}),y:ys[i]})));
   const fits=panel.every(t=>t.predicted===t.y),pass=fits&&new Set(names).size===3;
   key=yn(fits)+yn(pass)+yn(evalRule(d,{Power:0,Manual:0}));
   const verdict=P.apply(P.develop(),4,panel);a.equal(verdict.pass,pass);a.deepEqual(verdict.shared,['A']);
   cases+=panel.length
 }
 a.equal(key,answers[item.id])
}
async function check(){
 const trial=session();
 a.equal(trial.all.length,4);
 for(const item of trial.all)compare(item);
 const practice=drawings(html.split('<script>')[0]);a.equal(practice.length,3);
 const rule=terms(practice[0]),cut=threshold(practice[1]),order=op(practice[2]);
 a.equal(evalRule(rule,{Day:1,Door:1}),1);a.equal(evalRule(rule,{Day:1,Door:0}),0);
 a.equal(cut.cut,5);a.equal(evalRule(order,{A:0,B:1,C:0}),1);
 for(const t of [rule,cut,order])a(html.includes('<pre>'+safe(t.text)+'</pre>'));
 for(let schedule=1;schedule<=16;schedule++){
   const {nodes,all,hit,advance,loaded,saved,hide}=session();
   hit('next');hit('save');a(nodes.trial.hidden);a.equal(saved(),0);
   hit('blank');const header=await loaded();a.equal(header.trim(),'schedule,position,item,condition,answer,confidence,elapsed_ms,interrupted');
   for(const s of [0,17,1.5]){nodes.schedule.value=s;hit('start');a(nodes.pause.hidden)}
   nodes.schedule.value=schedule;hit('start');a(nodes.intro.hidden);a(!nodes.pause.hidden);
   const displayed=[];
   for(let i=0;i<4;i++){
     advance(8000);hide();hit('next');a(!nodes.trial.hidden);hit('submit');a(!nodes.trial.hidden);
     const item=all.find(z=>'Questions · '+z.title===nodes.target.textContent);a(item);
     for(let j=0;j<3;j++)a.equal(nodes['name'+j].textContent,item.questions[j]);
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
 console.log('Review pilot software simulation only. All 16 schedules, 64 trials, '+cases+' record comparisons, candidate ambiguity, threshold, operator, source reuse, consent, discard, balance, interruption and CSV checks passed. No human results.')
}
check().catch(error=>{console.error(error);process.exitCode=1});
