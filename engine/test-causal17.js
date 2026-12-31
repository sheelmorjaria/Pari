// Independent counterfactual audit. Generate natural assignments and all four
// potential outcomes separately. Reference intervention scores use an explicit
// cross product of opposed worlds rather than the engine's branch counts.
'use strict';
const a=require('node:assert/strict'),C=require(process.argv[2]||'./pari.js').Causal17;
const assumptionNames=['same0','same1','sameEffect','noHarm'],goals=['positive','both','A','B'];
const bits=[0,1],groups=['A','B'],all=[];
for(const a0 of bits)for(const a1 of bits)for(const b0 of bits)for(const b1 of bits)
 for(const ax of bits)for(const bx of bits){
  const u=a1-a0,v=b1-b0;
  const allowed=[a0===b0,a1===b1,u===v,u>=0&&v>=0].reduce((n,t,i)=>t?n+2**i:n,0);
  all.push({A:[a0,a1,ax],B:[b0,b1,bx],allowed,effect:(u+v)/2,
   id:32*ax+16*a0+8*a1+4*bx+2*b0+b1,q:{positive:u+v>0,both:u>0&&v>0,A:u>0,B:v>0}})
 }
const masks=Array.from({length:16},(_,i)=>i);
const names=m=>assumptionNames.filter((s,j)=>m&(1<<j));
const mask=ps=>ps.reduce((n,p)=>n+(1<<assumptionNames.indexOf(p)),0);
const subset=(x,m)=>(x&m)===x;
const minimal=xs=>xs.filter(m=>!xs.some(v=>v!==m&&subset(v,m))).sort((a,b)=>a-b);
const applies=(w,r)=>w[r.background][r.x]===r.y&&(r.mode==='do'||r.x===w[r.background][2]);
const valid=(w,rs,m)=>subset(m,w.allowed)&&rs.every(r=>applies(w,r));
const satisfies=(rs,m)=>all.filter(w=>valid(w,rs,m));
const answer=(ws,g)=>!ws.length?'conflict':ws.every(w=>w.q[g])?'supported':ws.every(w=>!w.q[g])?'refuted':'undetermined';
const fixed=k=>k==='supported'||k==='refuted';
const bounds=ws=>ws.length?[...new Set(ws.map(w=>w.effect))].sort((a,b)=>a-b).filter((v,i,z)=>!i||i===z.length-1):null;
const clone=x=>JSON.parse(JSON.stringify(x));
let checked=0,governed=0,probes=0,pairs=0,contradictions=0,refused=0;
function inspect(out,ws,g){
 a.equal(out.n,ws.length);
 a.equal(out.yes,ws.filter(w=>w.q[g]).length);a.equal(out.no,ws.filter(w=>!w.q[g]).length);
 a.equal(out.status,answer(ws,g));
 const range=bounds(ws);if(range&&range.length===1)range.push(range[0]);a.deepEqual(out.bounds,range);
 if(out.witnesses)for(const key of ['yes','no']){
   const example=out.witnesses[key];
   if(!out[key])a.equal(example,null);
   else {
    const w=ws.find(z=>z.id===Number(example.id.slice(1)));
    a(w);a.equal(w.effect,example.effect);a.equal(w.q[g],example.holds);a.equal(example.holds,key==='yes');
    for(const where of groups)a.deepEqual(w[where],[example[where].y0,example[where].y1,example[where].x])
   }
 }
}
function verifyCore(rows,ps,g,purpose){
 const matches=(rr,pp)=>answer(satisfies(rr,mask(pp)),g)===purpose;
 a(matches(rows,ps));
 for(const r of rows)a(!matches(rows.filter(q=>q!==r),ps));
 // In a proof the deleted assumption also fails on the full ledger. In a
 // conflict, the smaller core alone must regain at least one world.
 for(const p of ps)a(!matches(rows,ps.filter(q=>q!==p)))
}
function design(d,raw,ws,g){
 if(!ws.length){a.equal(d.probe,null);a.deepEqual(d.trials,[]);return}
 const different=[];
 for(const u of ws)for(const v of raw){
  if(u.q[g]===v.q[g])continue;
  if(!fixed(d.status)&&(!u.q[g]||!ws.includes(v)))continue;
  different.push([u,v])
 }
 pairs+=different.length;
 const options=[];
 for(const background of groups)for(const x of bits){
  const sep=different.filter(([u,v])=>u[background][x]!==v[background][x]).length;
  if(!sep)continue;
  const after=bits.map(y=>different.filter(([u,v])=>u[background][x]===y&&v[background][x]===y).length);
  options.push({background,x,worst:Math.max(...after),sep,after})
 }
 options.sort((p,q)=>p.worst-q.worst||q.sep-p.sep);
 a.equal(d.trials.length,options.length);
 if(!options.length){a.equal(d.probe,null);a(fixed(answer(raw,g)));return}
 a.deepEqual(d.probe,d.trials[0]);
 d.trials.forEach((t,i)=>{
   const ref=options[i];probes++;
   a.equal(t.background,ref.background);a.equal(t.x,ref.x);a.equal(t.separated,ref.sep);a.equal(t.worst,ref.worst);
   a.equal(t.pairs,different.length);a.equal(t.purpose,fixed(d.status)?'challenge':'identify');
   for(const y of bits){
    const b=t.branches[y];
    const ok=w=>w[t.background][t.x]===y;
    a.equal(y,b.y);a.equal(b.unresolved,ref.after[y]);inspect(b,ws.filter(ok),g);inspect(b.raw,raw.filter(ok),g)
   }
 })
}
function check(d){
 const rs=d.rows,m=mask(d.assumptions),g=d.goal;
 const raw=satisfies(rs,0),pool=masks.map(p=>raw.filter(w=>subset(p,w.allowed))),ws=pool[m],dec=pool.map(x=>answer(x,g));
 inspect(d,ws,g);inspect(d.raw,raw,g);checked++;
 a.deepEqual(ws.map(w=>w.id).sort((a,b)=>a-b),d.worlds.map(w=>+w.id.slice(1)));
 const modelIDs=ss=>ss.map(mask).sort((a,b)=>a-b);
 const supporting=fixed(d.status)?minimal(masks.filter(v=>subset(v,m)&&dec[v]===d.status)):[];
 a.deepEqual(modelIDs(d.minimal),supporting);
 a.deepEqual(d.necessary,supporting.length?names(supporting.reduce((u,v)=>u&v)):[]);
 a.deepEqual(modelIDs(d.hypotheses.map(t=>t.assumptions)),minimal(masks.filter(v=>fixed(dec[v]))));
 for(const t of d.hypotheses)inspect(t,pool[mask(t.assumptions)],g);
 for(const t of d.proofs)verifyCore(rs.filter(r=>t.rows.includes(r.id)),t.assumptions,g,d.status);
 a.equal(d.proofs.length,supporting.length);
 governed+=supporting.length;
 a.deepEqual(d.ablations.map(t=>t.removed),d.assumptions);
 for(const t of d.ablations)inspect(t,pool[m^mask([t.removed])],g);
 a.deepEqual(d.evidence.map(t=>t.removed),rs.map(r=>r.id));
 for(const t of d.evidence){
  const v=satisfies(rs.filter(r=>t.removed!==r.id),m);
  inspect(t,v,g);a.equal(t.necessary,fixed(d.status)&&answer(v,g)!==d.status)
 }
 if(!ws.length){
  contradictions++;
  a(d.conflict);
  verifyCore(rs.filter(r=>d.conflict.rows.includes(r.id)),d.conflict.assumptions,g,'conflict');
  a.deepEqual(modelIDs(d.repairs.map(t=>t.drop)),minimal(masks.filter(v=>subset(v,m)&&pool[m^v].length)));
  for(const t of d.repairs)inspect(t,pool[m^mask(t.drop)],g)
 }else{a.equal(d.conflict,null);a.deepEqual(d.repairs,[])}
 design(d,raw,ws,g)
}
// Every assignment of unknown, zero or one to each of the four response cells.
for(let i=0;i<81;i++){
 const rows=[];
 for(let j=0;j<4;j++){
  const k=Math.floor(i/3**j)%3;
  if(k!==2)rows.push({id:'D'+j,background:groups[j>>1],mode:'do',x:j%2,y:k})
 }
 for(const m of masks)for(const goal of goals)check(C.run({rows,goal,assumptions:names(m)}))
}
for(const k of Object.keys(C.modes)){
 const d=C.demo(k);a(C.verify(d));check(d);a.deepEqual(C.run(d.input),d)
}
const assoc=C.demo(),inv=C.demo('invariant'),risk=C.demo('challenge');
a.equal(assoc.association,1);a.equal(assoc.n,4);a.equal(assoc.yes,3);a.deepEqual(assoc.bounds,[0,1]);
a.deepEqual(inv.minimal,[['same0'],['same1']]);a.deepEqual(inv.necessary,[]);
a.deepEqual(risk.necessary,['same0','same1']);
const contradicted=C.observe(risk,0);
a.equal(contradicted.status,'conflict');a.deepEqual(contradicted.repairs[0].drop,['same1']);check(contradicted);
const repaired=C.withdraw(contradicted,['same1']);
a.deepEqual(repaired,C.demo('revision'));a.equal(repaired.status,'refuted');a.deepEqual(repaired.bounds,[.5,.5]);
a.deepEqual(repaired.raw.bounds,[0,.5]);a.equal(repaired.history[0].after.status,'conflict');
a.equal(repaired.history[1].prior.status,'conflict');a(C.verify(repaired));
const repeated=C.run({...assoc.input,rows:[...assoc.rows,{...assoc.rows[0],id:'D1'}]});
a.deepEqual(repeated.worlds,assoc.worlds);a.equal(C.observe(repeated,1).rows[3].id,'D2');
const clash=C.demo('clash');a.deepEqual(clash.repairs,[]);a.equal(clash.bounds,null);
const unstable=C.run({...assoc.input,rows:[...assoc.rows,{...assoc.rows[0],id:'X',x:1}]});
a.equal(unstable.status,'conflict');a.equal(unstable.association,null);
let trials=0,steps=0;
// Adaptive plan, driven solely by a separately generated response table.
for(const truth of all)for(const goal of goals){
 const rows=groups.map(background=>{
  const x=truth[background][2];return {background,x,y:truth[background][x],mode:'see',id:'S'+background}
 });
 let d=C.run({rows,goal,assumptions:[]});
 const used=new Set();
 while(d.probe){
  const b=d.probe;
  a(!used.has(b.background+b.x));used.add(b.background+b.x);
  const y=truth[b.background][b.x],next=C.observe(d,y);
  a.equal(next.n,b.branches[y].n);a.equal(next.status,b.branches[y].status);
  a(next.worlds.some(w=>+w.id.slice(1)===truth.id));steps++;
  d=next
 }
 a.equal(d.status,truth.q[goal]?'supported':'refuted');a(C.verify(d));trials++
}
const reject=f=>{a.throws(f);refused++};
for(const x of [null,1,{},[],{...assoc.input,steps:null},{...assoc.input,steps:Array(9).fill({})}])reject(()=>C.run(x));
for(const goal of ['constructor','unknown',null,{},['both']])reject(()=>C.run({...assoc.input,goal}));
for(const assumptions of [['noHarm','noHarm'],[null],['__proto__'],['monotonic'],'same0',{},new Array(1)])reject(()=>C.run({...assoc.input,assumptions}));
for(const bad of [{id:''},{id:'O2'},{id:'9x'},{x:2},{x:'0'},{y:1.5},{y:true},{mode:'set'},{background:'C'},{extra:1}]){
 reject(()=>C.run({...assoc.input,rows:[{...assoc.rows[0],...bad},assoc.rows[1]]}))
}
for(const step of [{op:'anything'},{op:'observe',y:0,x:0},{op:'observe',y:2},{op:'withdraw',drop:[]},{op:'withdraw',drop:['same1']}]){
 reject(()=>C.run({...assoc.input,steps:[step]}))
}
reject(()=>C.run({...assoc.input,rows:Array(65).fill(assoc.rows[0])}));
reject(()=>C.observe(C.demo('direct'),1));reject(()=>C.observe(contradicted,1));
reject(()=>C.withdraw(repaired,['same1']));reject(()=>C.demo('prototype'));
for(const mutate of [x=>x.history.reverse(),x=>x.history[0].action='x',x=>x.input.steps[0].y=1,x=>x.n++,x=>x.status='supported',x=>x.worlds.length=0]){
 const bad=clone(repaired);mutate(bad);a(!C.verify(bad));reject(()=>C.withdraw(bad,['same0']))
}
console.log('Causal17 passed. '+checked+' causal reports, '+governed+' minimal assumption sets, '+contradictions+' inconsistencies, '+pairs+' opposed world pairs, '+probes+' probe rankings, '+trials+' adaptive trials with '+steps+' interventions, '+refused+' refusals.');
