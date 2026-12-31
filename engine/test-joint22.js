// Separate reference using explicit sets of weakly preferable plan IDs and
// the full powerset of agents. All guarantees use the original score units.
'use strict';
const a=require('node:assert/strict'),{Joint22:J}=require(process.argv[2]||'./pari.js');
const ids=xs=>xs.map(x=>x.id),seq=n=>Array.from({length:n},(_,i)=>i);
const copy=x=>JSON.parse(JSON.stringify(x));
const cart=(vals,n)=>seq(n).reduce(rows=>rows.flatMap(t=>vals.map(v=>t.concat(v))),[[]]);
const subsets=xs=>xs.reduce((t,id)=>t.concat(t.map(c=>c.concat([id]))),[[]]);
const eq=(x,y)=>a.deepEqual(x.slice().sort(),y.slice().sort());
function model(floors,pays){
 return {agents:floors.map((floor,i)=>({id:'A'+i,floor})),plans:pays.map((pay,i)=>({id:'P'+i,pay}))}
}
let panels=0,paths=0,coals=0,clauses=0,improvements=0,refusals=0,guarantees=0;
const statuses=new Set();
function inspect(input){
 const t=copy(input),{agents,plans}=t,z=J.run(input);panels++;paths+=plans.length;
 a.deepEqual(input,t);a.deepEqual(z.input,t);a(J.verify(copy(z)));
 const lookup=new Map(plans.map(p=>[p.id,p]));
 const indices=seq(agents.length);
 const valid=(group,p)=>group.every(i=>p.pay[i]>=agents[i].floor);
 const ideals=agents.map((u,i)=>{
   const xs=plans.slice().sort((a,b)=>b.pay[i]-a.pay[i]),best=xs[0].pay[i];
   return {id:u.id,best,plans:ids(xs.filter(x=>x.pay[i]===best))}
 });
 a.deepEqual(z.ideals,ideals);
 const all=ids(plans).filter(x=>ideals.every(i=>i.plans.includes(x)));eq(z.unanimous,all);
 const feasible=plans.filter(p=>valid(indices,p));
 eq(z.feasible,ids(feasible));
 const top=[],dominated=[];
 for(const p of plans){
   let better=plans;
   for(const i of indices)better=better.filter(q=>q.pay[i]>=p.pay[i]);
   const differences=better.filter(t=>JSON.stringify(t.pay)!==JSON.stringify(p.pay));
   if(!differences.length){top.push(p.id);continue}
   dominated.push(p.id);
   const r=z.dominated.find(u=>u.plan===p.id),b=lookup.get(r.by);
   a(differences.includes(b));a(z.frontier.includes(b.id));
   eq(r.improved,indices.filter(i=>b.pay[i]!==p.pay[i]).map(i=>agents[i].id));
   a(r.improved.length);improvements++
 }
 eq(z.frontier,top);eq(z.dominated.map(r=>r.plan),dominated);
 const accepted=top.filter(id=>feasible.includes(lookup.get(id)));
 eq(z.accepted,accepted);eq(z.purposes.flatMap(t=>t.plans),accepted);
 const vectors=new Set(accepted.map(id=>JSON.stringify(lookup.get(id).pay)));
 a.equal(z.purposes.length,vectors.size);
 for(const u of z.purposes){
   a(vectors.has(JSON.stringify(u.guarantees)));a(u.plans.length);
   let strict=true;
   for(const id of u.plans){
     const v=lookup.get(id).pay;
     a.deepEqual(v,u.guarantees);
     for(const i of indices){
       a.equal(u.gains[i]+agents[i].floor,v[i]);a(u.gains[i]>=0);
       if(v[i]===agents[i].floor)strict=false
     }
   }
   a.equal(u.strict,strict);guarantees++
 }
 const groups=subsets(indices);coals+=groups.length;
 const bad=groups.filter(g=>!plans.some(p=>valid(g,p)));
 const min=bad.filter(g=>!bad.some(h=>h.length<g.length&&h.every(i=>g.includes(i))));
 a.equal(z.conflicts.length,min.length);
 for(const g of min){
   const names=g.map(i=>agents[i].id);
   const match=z.conflicts.find(c=>names.length===c.members.length&&names.every(id=>c.members.includes(id)));
   a(match);eq(match.witnesses.map(w=>w.omit),names);
   for(const w of match.witnesses){
     const p=lookup.get(w.plan);a(p);a(!valid(g,p));
     a(valid(g.filter(i=>agents[i].id!==w.omit),p));clauses++
   }
 }
 const state=!feasible.length?'incompatible':all.length?'unanimous':vectors.size===1?'unique':'plural';
 a.equal(z.status,state);statuses.add(state);
 return z
}
// Enumerate every nonempty collection of plans in two finite lattices.
for(const [n,scores] of [[2,[-1,0,1]],[3,[0,1]]]){
 const vectors=cart(scores,n),thresholds=cart([0,1],n);
 for(const plans of subsets(vectors).slice(1))for(const floors of thresholds)inspect(model(floors,plans))
}
const agree=inspect(model([-1,-1],[[0,0],[1,1],[1,1]]));
a.equal(agree.status,'unanimous');a(agree.purposes[0].strict);
a.equal(inspect(model([2,2],[[0,4],[3,2],[4,0]])).status,'unique');
const tie=inspect(model([1,1],[[1,4],[2,3],[3,2],[4,1],[4,1],[0,0],[4,0]]));
a.equal(tie.status,'plural');a.equal(tie.purposes.length,4);a.equal(tie.accepted.length,5);
const high=inspect(model([1,1,1],[[0,1,1],[1,0,1],[1,1,0]]));
a.deepEqual(high.conflicts[0].members,['A0','A1','A2']);
a.equal(inspect(model([2,1],[[1,1]])).status,'incompatible');
const singleton=inspect(model([5,5,1,1,1],[[0,4,0,1,1],[4,0,1,0,1],[0,4,1,1,0]]));
a.deepEqual(singleton.conflicts.map(x=>x.members.length),[1,1,3]);
const symbolic=model([-10000,10000],[[10000,-10000],[-10000,10000]]);
symbolic.agents[0].id='constructor';symbolic.agents[1].id='toString';
symbolic.plans[0].id='hasOwnProperty';symbolic.plans[1].id='A'+('x'.repeat(31));inspect(symbolic);
const large=inspect(model([0,0,0,0,0],seq(512).map(i=>[i,511-i,0,1,2])));
a.equal(large.purposes.length,512);
let seed=22;const roll=n=>(seed=seed*16807%2147483647)%n;
for(let n=4;n<=5;n++)for(let t=0;t<120;t++){
 const m=model(seq(n).map(()=>roll(10)-6),seq(2+roll(18)).map(()=>seq(n).map(()=>roll(12)-5)));
 const z=inspect(m);
 // Separate positive affine changes preserve every preference and floor.
 const r=copy(m);r.agents.forEach((u,i)=>u.floor=(i+1)*u.floor-i);
 r.plans.forEach(p=>p.pay=p.pay.map((x,i)=>(i+1)*x-i));
 const w=J.run(r);
 for(const k of ['accepted','dominated','unanimous','frontier','conflicts','feasible','status'])a.deepEqual(w[k],z[k]);
 const s=copy(m);s.agents.reverse();s.plans.reverse();s.plans.forEach(p=>p.pay.reverse());
 const y=J.run(s);eq(z.accepted,y.accepted);eq(z.frontier,y.frontier);a.equal(z.status,y.status)
}
a.equal(statuses.size,4);
const base=model([0,0],[[1,2],[2,1]]);
for(const x of [null,[],{},2,{...base,extra:1},model([1],[[1]]),model(seq(6),[seq(6)]),model([1,2],[]),model([0,0],seq(513).map(i=>[0,i])),model([1,1],[[]]),model([0,0],[[1,2,3]]),model([0,0],[Array(2)]),{...base,agents:Array(2)},{...base,plans:Array(1)}]){
 a.throws(()=>J.run(x));refusals++
}
for(const x of [null,undefined,true,'1',Infinity,NaN,-10001,10001,1.2]){
 a.throws(()=>J.parse(model([x,1],[[0,1]])));a.throws(()=>J.run(model([0,1],[[1,x]])));refusals+=2
}
for(const key of ['plans','agents'])for(const id of ['','0a','x '.trimStart(),'_x','x.a','x'.repeat(33),'x\n','<p>',34,[],base[key][1].id]){
 const m=copy(base);m[key][0].id=id;a.throws(()=>J.run(m));refusals++
}
for(const fn of [x=>x.frontier.pop(),x=>x.ideal=0,x=>x.purposes[0].gains[0]++,x=>x.purposes[0].guarantees[0]--,x=>x.purposes[0].strict=!x.purposes[0].strict,x=>x.dominated[0].improved=[],x=>x.feasible=[],x=>x.input.agents[0].floor=99,x=>x.status='unique']){
 const z=copy(tie);fn(z);a(!J.verify(z));refusals++
}
const fail=copy(high);fail.conflicts[0].witnesses[1].plan='P0';a(!J.verify(fail));a(!J.verify(null));refusals+=2;
console.log('Joint22 passed. '+panels+' panels, '+paths+' plans, '+coals+' coalitions, '+clauses+' deletion witnesses, '+improvements+' improvements, '+guarantees+' guarantees, '+refusals+' refusals.');
