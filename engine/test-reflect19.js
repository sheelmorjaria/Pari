// Independent check of local, complete and certificate semantics. Enumerate
// three-valued fixed points as well as binary ones for every small graph.
// Read truth values directly from tables, without the runtime evaluator.
'use strict';
const a=require('node:assert/strict');
const {Reflect19:R}=require(process.argv[2]||'./pari.js');
const same=(a1,b1)=>a.deepEqual(a1.slice().sort(),b1.slice().sort());
const copy=x=>JSON.parse(JSON.stringify(x));
const source=(id,value)=>({id,op:'source',value}),rule=(id,op,...args)=>({id,op,args});
const tables={is:'01?',not:'10?',and:['000','01?','0??'],or:['01?','111','?1?']};
const letter=x=>x===null?'?':String(x),number=x=>x==='?'?null:Number(x);
const alphabet='01?',catalogue=new Map();
function words(n,letters){
 const key=letters+n;
 if(catalogue.has(key))return catalogue.get(key);
 const xs=n?words(n-1,letters).flatMap(w=>Array.from(letters,c=>w+c)):[''];
 catalogue.set(key,xs);
 return xs
}
function compile(nodes){
 const ids=nodes.map(t=>t.id);
 return nodes.map(t=>{
   if(t.op==='source')return ()=>letter(t.value);
   const table=tables[t.op],[p,q]=t.args.map(k=>ids.indexOf(k));
   if(q===undefined)return w=>table[alphabet.indexOf(w[p])];
   return w=>table[alphabet.indexOf(w[p])][alphabet.indexOf(w[q])]
 })
}
let cases=0,assignments=0,partial=0,cores=0,removals=0,ambiguities=0,lifts=0,refusals=0;
const reject=f=>{a.throws(f);refusals++};
const tally={inconsistent:0,grounded:0,global:0,circular:0,open:0};
function check(raw,given){
 cases++;
 const d=given||R.run(raw),{goal,nodes}=raw,ids=nodes.map(t=>t.id),n=nodes.length,j=ids.indexOf(goal);
 const equations=compile(nodes),rows=words(n,'01'),values='?'.repeat(n).split(''),steps=[];
 a.deepEqual(d.input,raw);a.deepEqual(d.ids,ids);
 // Replay simultaneous local steps including short-circuiting cycles.
 for(let round=0;round<=n;round++){
   const next=equations.map(f=>f(values));
   const start=steps.length;
   for(let i=0;i<n;i++)if(values[i]!==next[i]){
     a.equal(values[i],'?');steps.push({round,id:ids[i],value:number(next[i])});values[i]=next[i]
   }
   if(steps.length===start)break
 }
 a.deepEqual(d.steps,steps);a.deepEqual(d.values,values.map(number));a.equal(d.local,number(values[j]));
 if(n<=4){
   const all=words(n,alphabet);partial+=all.length;
   const fixed=all.filter(w=>equations.every((f,i)=>w[i]===f(w)));
   a(fixed.includes(values.join('')));
   for(const w of fixed)a(values.every((c,i)=>c==='?'||w[i]===c))
 }
 // Independent dependency closure and bottom-up depth calculation.
 const reach=new Set([goal]);
 for(const id of reach)for(const k of nodes[ids.indexOf(id)].args||[])reach.add(k);
 same([...reach],d.relevant);
 const terminals=nodes.filter(t=>reach.has(t.id)&&t.op==='source').map(t=>t.id);
 same(terminals,d.sources);
 const levels=new Map(terminals.map(id=>[id,0]));
 for(let p=0;p<n;p++)for(const t of nodes)if(t.args&&t.args.every(k=>levels.has(k)))levels.set(t.id,1+Math.max(...t.args.map(k=>levels.get(k))));
 a.equal(d.level,levels.get(goal)??null);a.equal(!!d.cycles.length,!levels.has(goal));
 for(const loop of d.cycles){
   a(loop.length>1);a.equal(loop[0],loop.at(-1));a(reach.has(loop[0]));
   for(let i=1;i<loop.length;i++)a(nodes[ids.indexOf(loop[i-1])].args.includes(loop[i]))
 }
 // Complete assignments allow either value for each unresolved source.
 const violated=new Map(),models=[];
 for(const w of rows){
   assignments++;
   const fails=ids.filter((id,i)=>{const v=equations[i](w);return v!=='?'&&v!==w[i]});
   violated.set(w,fails);if(!fails.length)models.push(w)
 }
 a.deepEqual(d.models,models);a.equal(d.n,models.length);
 a.deepEqual(d.tryouts,rows.slice(0,8).map(bits=>({bits,failed:violated.get(bits)})));
 const yes=models.filter(w=>w[j]==='1'),no=models.filter(w=>w[j]==='0');
 a.equal(d.yes,yes.length);a.equal(d.no,no.length);
 a.deepEqual(d.witness,{yes:yes[0]??null,no:no[0]??null});
 const forced=(yes.length>0)===(no.length>0)?null:yes.length?1:0;
 a.equal(d.forced,forced);
 if(models.length&&forced===null){
   ambiguities++;
   const sameInputs=(y,z)=>terminals.every(k=>y[ids.indexOf(k)]===z[ids.indexOf(k)]);
   const loop=yes.some(y=>no.some(z=>sameInputs(y,z)));
   const q=d.ambiguity;
   a(yes.includes(q.yes));a(no.includes(q.no));a.equal(q.kind,loop?'internal':'source');a.equal(sameInputs(q.yes,q.no),loop)
 }else a.equal(d.ambiguity,null);
 const status=!models.length?'inconsistent':d.local!==null?'grounded':forced!==null?'global':d.ambiguity.kind==='internal'?'circular':'open';
 a.equal(d.status,status);tally[status]++;
 if(!models.length||forced!==null){
   cores++;
   const keep=d.core.map(t=>t.id);
   a(keep.length);a.equal(new Set(keep).size,keep.length);a(keep.every(id=>ids.includes(id)));
   const against=rows.filter(w=>!models.length||number(w[j])!==forced);
   const consistent=(w,group)=>group.every(k=>!violated.get(w).includes(k));
   a(!against.some(w=>consistent(w,keep)));
   // The named assignment has to defeat the reduced certificate. It may
   // violate constraints outside this particular inclusion-minimal core.
   for(const {id,without} of d.core){
     removals++;
     const reduced=keep.filter(k=>k!==id);
     a(against.includes(without));a(consistent(without,reduced));a(violated.get(without).includes(id));
     a(against.some(w=>consistent(w,reduced)))
   }
 }else a.deepEqual(d.core,[]);
 return d
}
const status={echo:'circular',opposed:'inconsistent',excluded:'global',tower:'open',external:'grounded',mutual:'circular',override:'grounded',mixed:'inconsistent'};
for(const k of Object.keys(status)){
 const x=R.example(k),d=check(x,R.demo(k));a.equal(d.status,status[k]);a(R.verify(d));
 const permuted=check({goal:x.goal,nodes:x.nodes.slice().reverse()});
 a.equal(permuted.status,d.status);a.equal(permuted.local,d.local);a.equal(permuted.forced,d.forced);a.equal(permuted.n,d.n)
}
a.equal(R.demo('excluded').forced,1);a.equal(R.demo('excluded').local,null);
a.equal(R.demo('mixed').local,1);a.equal(R.demo('mixed').forced,null);
a.equal(R.demo('override').level,null);a.equal(R.demo('override').local,1);
function choices(id,ids){
 return [source(id,null),source(id,0),source(id,1),
   ...['is','not'].flatMap(op=>ids.map(k=>rule(id,op,k))),
   ...['or','and'].flatMap(op=>ids.flatMap(k=>ids.map(v=>rule(id,op,k,v))))]
}
// Exhaustive equation lists on up to three named nodes. Rotate the goal for
// three-node lists and exercise every goal on the one- and two-node systems.
for(const ids of [['A'],['A','B'],['A','B','C']]){
 let serial=0;
 function visit(nodes){
   if(nodes.length===ids.length){
     for(const goal of ids.length===3?[ids[(serial++)%3]]:ids)check({nodes,goal});
     return
   }
   for(const t of choices(ids[nodes.length],ids))visit(nodes.concat(t))
 }
 visit([])
}
// Consumer equations may restrict a source from outside its local graph.
const tail=check({nodes:[source('X',null),rule('Y','not','Z'),rule('Z','and','X','Y')],goal:'X'});
a.equal(tail.level,0);a.equal(tail.forced,0);a.equal(tail.local,null);a.deepEqual(tail.relevant,['X']);
const x=R.demo('external');
let prev=x;
for(let i=1;i<=5;i++){
 const base=copy(prev),d=R.lift(prev);
 lifts++;a.deepEqual(prev,base);check(d.input,d);a(R.verify(d));
 a.equal(d.input.goal,'Review'+i);a.deepEqual(d.input.nodes.slice(0,-2),prev.input.nodes);
 a.deepEqual(d.input.nodes.at(-2),source('Peer'+i,null));
 a.deepEqual(d.input.nodes.at(-1),rule('Review'+i,'and',prev.input.goal,'Peer'+i));
 a.equal(d.level,prev.level+1);a.equal(d.n,prev.n*2);a.equal(d.local,null);a.equal(d.status,'open');
 for(const v of [0,1]){
   const r=R.resolve(d,'Peer'+i,v);check(r.input,r);a(R.verify(r));
   a.equal(r.forced,v);a.equal(r.local,v);a.equal(r.n,prev.n);
   reject(()=>R.resolve(r,'Peer'+i,1-v))
 }
 prev=R.resolve(d,'Peer'+i,1)
}
a.equal(prev.ids.length,12);reject(()=>R.lift(prev));
const names=R.run({nodes:[source('Peer1',1),source('Review2',1)],goal:'Peer1'});
a.equal(R.lift(names).input.goal,'Review3');
const opposed=R.lift(R.demo('opposed'));a.equal(opposed.status,'inconsistent');a.equal(R.resolve(opposed,'Peer1',0).forced,null);
const extreme=check({nodes:Array.from({length:12},(_,i)=>source('U'+i,null)),goal:'U0'});a.equal(extreme.n,4096);
for(const edit of [t=>t.local=1,t=>t.forced=0,t=>t.models.pop(),t=>t.core[0].without='BAD',t=>t.core=[],t=>t.tryouts[0].failed=[],
 t=>t.values[0]=1,t=>t.input.goal='Verdict',t=>t.summary='',t=>t.sources.push('Verdict'),t=>t.level=3,t=>t.extra=true]){
 const bad=R.demo('excluded');edit(bad);a(!R.verify(bad));reject(()=>R.lift(bad))
}
const review=R.demo('tower');
for(const [id,value] of [['Reviewer',2],['Reviewer',null],['Reviewer','1'],['Reviewer',false],['Original',0],['Third',0],['Absent',0]])reject(()=>R.resolve(review,id,value));
const stale=copy(review);stale.steps[0].round=3;reject(()=>R.resolve(stale,'Reviewer',0));
const invalid=[t=>t.nodes=[],t=>t.nodes=Array(13).fill(t.nodes[0]),t=>t.goal='Absent',t=>t.nodes[1].id='Observation',
 t=>t.nodes[0].value=NaN,t=>t.nodes[0].value=Infinity,t=>t.nodes[0].value=-Infinity,t=>delete t.nodes[0],
 t=>t.nodes[1].args=new Array(1),t=>t.nodes[0].value='0',t=>t.nodes[0].value=true,t=>t.nodes[0].value=-1,t=>t.nodes[0].value=2,t=>delete t.nodes[0].value,
 t=>t.nodes[0].extra=0,t=>t.nodes[0]=null,t=>t.nodes[1].args=['Unknown'],t=>t.nodes[1].args='Observation',t=>t.nodes[1].args=[],
 t=>t.nodes[1].args=['Observation','Observation'],t=>t.nodes[1].op='xor',t=>t.nodes[1].op='and',t=>t.nodes[1].op='or',
 t=>t.nodes[1].value=null,t=>t.extra=true,t=>t.nodes[0].id='1bad',t=>t.nodes[0].id='x'.repeat(33)];
for(const edit of invalid){const raw=R.example('external');edit(raw);reject(()=>R.run(raw))}
reject(()=>R.example(['echo']));reject(()=>R.example('constructor'));reject(()=>R.run(null));a(!R.verify(null));
for(const n of Object.values(tally))a(n>0);
console.log('Reflect19 passed. '+cases+' systems, '+assignments+' binary assignments, '+partial+' partial assignments, '+cores+' minimal cores, '+removals+' counterassignments, '+ambiguities+' ambiguity witnesses, '+lifts+' review levels and '+refusals+' refusals.')
