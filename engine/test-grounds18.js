// Proof reconstruction by independent backward search. Each branch of a
// proof must terminate in an enabled leaf. An optional diagnostic permits
// a back-edge as a provisional premise, without certifying a conclusion.
'use strict';
const a=require('node:assert/strict');
const {Grounds18:G}=require(process.argv[2]||'./pari.js');
const dup=x=>JSON.parse(JSON.stringify(x));
const sort=a=>a.slice().sort(),key=xs=>sort(xs).join('/');
const same=(actual,expected)=>a.deepEqual(sort(actual),sort(expected));
const power=xs=>xs.reduce((p,x)=>[...p,...p.map(s=>s.concat(x))],[[]]);
const included=(xs,ys)=>xs.every(n=>ys.includes(n));
const without=(xs,ys)=>xs.filter(n=>!ys.includes(n));
const minimal=sets=>sets.filter(t=>!sets.some(u=>u.length<t.length&&included(u,t)));
let runs=0,assignments=0,proofs=0,diagnostics=0,removed=0,cycles=0,rejected=0;
function backward(x,enabled,permissions=[]){
 const leaves=x.observations.concat(x.assumptions);
 function prove(claim,trail){
   if(leaves.includes(claim))return enabled.includes(claim);
   if(trail.includes(claim))return permissions.includes('circular');
   const chain=x.chains.find(t=>t.claim===claim);
   if(chain)return chain.base===null?permissions.includes('regress'):enabled.includes(chain.anchor);
   const options=x.rules.filter(r=>r.then===claim);
   if(!options.length)return permissions.includes('open');
   const path=trail.concat(claim);
   return options.some(r=>r.if.every(n=>prove(n,path)))
 }
 return prove(x.goal,[])
}
function proof(s,x){
 const seen=new Set(),assumptions=[],observations=[];
 for(const step of s.proof){
   const {claim,by,from}=step;
   a(!seen.has(claim));a(from.every(n=>seen.has(n)));
   if(by==='assumption'||by==='observation'){
     a(!from.length);a(x[by+'s'].includes(claim));
     (by==='observation'?observations:assumptions).push(claim)
   }else if(by==='chain'){
     const c=x.chains.find(v=>v.claim===claim);a(Number.isInteger(c.base));a.equal(step.base,c.base);a.deepEqual(from,[c.anchor])
   }else {
     const rule=x.rules.find(t=>t.id===by);
     a.equal(rule.then,claim);a.deepEqual(from,rule.if)
   }
   seen.add(claim)
 }
 a.equal(s.proof[s.proof.length-1].claim,x.goal);
 same(assumptions,s.assumptions);same(observations,s.observations);proofs++
}
function audit(x){
 const raw=dup(x),d=G.run(x);runs++;a.deepEqual(x,raw);a.deepEqual(d.input,x);
 const all=x.observations.concat(x.assumptions),combos=power(all);
 const ok=combos.filter(q=>backward(x,q));assignments+=combos.length;
 const answer=ok.length>0,sub=minimal(ok);
 a.equal(d.grounded,answer);
 same(d.supports.map(v=>key([...v.assumptions,...v.observations])),sub.map(key));
 for(const s of d.supports)proof(s,x);
 const deletions=answer?minimal(combos.filter(q=>!backward(x,without(all,q)))):[];
 same(d.cuts.map(v=>key([...v.assumptions,...v.observations])),deletions.map(key));removed+=deletions.length;
 const required=all.filter(v=>answer&&!backward(x,all.filter(u=>u!==v)));
 same(d.necessary,required.filter(v=>x.assumptions.includes(v)));
 same(d.observations,required.filter(v=>x.observations.includes(v)));
 same(d.dispensable,answer?without(x.assumptions,required):[]);
 same(d.foundations.map(key),minimal(power(x.assumptions).filter(t=>backward(x,x.observations.concat(t)))).map(key));
 const successes=[],common=[];
 for(const s of x.systems){
   const out=d.systems.find(t=>t.name===s.name),base=x.observations.concat(s.accept),found=backward(x,base);
   a.equal(out.grounded,found);
   const possible=d.supports.filter(t=>included(t.assumptions,s.accept));
   same(out.supports,possible.map(t=>t.id));
   const needed=s.accept.filter(k=>found&&!backward(x,base.filter(q=>q!==k)));
   same(out.necessary,needed);
   if(found){
     successes.push(s.name);common.push(needed);
     a.deepEqual(out.additions,[])
   }else{
     const repair=power(without(x.assumptions,s.accept)).filter(q=>backward(x,base.concat(q)));
     same(out.additions.map(key),minimal(repair).map(key))
   }
 }
 same(d.successful,successes);
 same(d.common,x.assumptions.filter(p=>common.length&&common.every(ps=>ps.includes(p))));
 same(d.available,d.supports.filter(s=>x.systems.some(t=>included(s.assumptions,t.accept))).map(t=>t.id));
 same(d.challenges.map(t=>t.assumption),without(d.common,d.necessary));
 for(const w of d.challenges){
   a(!d.supports.find(t=>t.id===w.support).assumptions.includes(w.assumption));
   a(!d.available.includes(w.support))
 }
 const relax=power(['open','circular','regress']).filter(q=>backward(x,all,q));
 diagnostics+=8;
 const bad=answer?[]:minimal(relax);same(d.obstacles.map(key),bad.map(key));
 const status=answer?'grounded':bad.length===1&&bad[0].length===1?bad[0][0]:'blocked';
 a.equal(d.status,status);
 const graph=from=>x.rules.filter(r=>r.then===from).flatMap(r=>r.if);
 function reaches(from){
   const seen=new Set(),q=graph(from);
   while(q.length){
     const t=q.pop();if(seen.has(t))continue;
     seen.add(t);q.push(...graph(t))
   }
   return seen
 }
 const nodes=[...new Set([x.goal,...reaches(x.goal)])];
 const cyc=nodes.filter(k=>reaches(k).has(k));same(cyc,d.cycles.flatMap(c=>c.members));
 for(const c of d.cycles){
   a(c.path.length>=2);a.equal(c.path[0],c.path.at(-1));a.equal(c.path.length,c.via.length+1);
   for(let i=0;i<c.via.length;i++){
     const rule=x.rules.find(r=>r.id===c.via[i]);a.equal(rule.then,c.path[i]);a(rule.if.includes(c.path[i+1]))
   }
   for(const who of c.members)same(c.members,cyc.filter(q=>reaches(q).has(who)&&reaches(who).has(q)));
   const holds=(goal,flags=[])=>backward({...x,goal},all,flags);
   a.equal(c.anchored,c.members.every(goal=>holds(goal)));
   a.equal(c.kind,c.anchored?'anchored':c.members.some(goal=>holds(goal))?'partial':c.members.some(goal=>holds(goal,['circular']))?'circular':'blocked');
   cycles++
 }
 return d
}
for(const k of Object.keys(G.modes)){
 const y=audit(G.example(k));a.deepEqual(y,G.demo(k));a(G.verify(y));a(G.verify(dup(y)));
 const t=dup(y);t.status='overridden';a(!G.verify(t))
}
const r=G.demo(),q=G.demo('alternative');
a.deepEqual(r.necessary,['SameLamp']);a.equal(r.cuts.length,5);
a.deepEqual(q.necessary,[]);a.deepEqual(q.common,['SameLamp']);
a.deepEqual(q.challenges,[{assumption:'SameLamp',support:'S3'}]);
a.deepEqual(G.demo('cycle').cycles[0].path,['BulletinSound','PublisherTrusted','BulletinSound']);
a.deepEqual(G.demo('self').cycles[0].path,['Certified','Certified']);
a.equal(G.demo('anchored').cycles[0].anchored,true);
a.equal(G.demo('open').status,'open');a.equal(G.demo('regress').status,'regress');
a.equal(G.demo('finite').chains[0].terminal,'Audit(250000)');
a.deepEqual(G.demo('blocked').obstacles,[['open','circular']]);
// Exhaust all 12-rule subgraphs on three claims. Every claim can use an
// external leaf, a direct predecessor or either of two conjunctive rules.
const rules=[];
for(let i=0;i<3;i++){
 const n='XYZ'[i],p='XYZ'[(i+1)%3],q='XYZ'[(i+2)%3],leaf='ABC'[i];
 for(const body of [[leaf],[p],[p,q],[q,leaf]])rules.push({id:'R'+rules.length,if:body,then:n})
}
const schemes=[{name:'Left',accept:['B']},{name:'Right',accept:['C']},{name:'Full',accept:['B','C']}];
const graph={goal:'X',observations:['A'],assumptions:['B','C'],systems:schemes,chains:[],rules:[]};
for(let i=0;i<4096;i++)audit({...graph,rules:rules.filter((_,j)=>i&(1<<j))});
// Explicit symbols reserve the chain, so arbitrary proof depth does not
// turn a finite derivation into an unbounded one.
for(const depth of [0,1,2,3,4,199,1000000000]){
 const z=G.example('finite');z.chains[0].base=depth;
 const out=audit(z);a(out.grounded);a.equal(out.chains[0].terminal,'Audit('+depth+')');
 a.deepEqual(out.necessary,['FinalReviewerTrusted'])
}
const mixed={...graph,chains:[{claim:'T',base:null,anchor:null}],rules:[
 {id:'a',then:'X',if:['X']},{id:'b',then:'X',if:['Missing']},{id:'c',then:'X',if:['T']}]};
same(audit(mixed).obstacles.map(key),['open','circular','regress']);
const irrelevant={...graph,goal:'A',chains:mixed.chains,rules:mixed.rules};
const leafOnly=audit(irrelevant);a(leafOnly.grounded);a.deepEqual(leafOnly.cycles,[]);a.deepEqual(leafOnly.missing,[]);a.deepEqual(leafOnly.chains,[]);
const plenty={...graph,observations:[],assumptions:[],systems:[],rules:[]};
for(let j=0;j<5;j++){
 plenty.observations.push('O'+j);plenty.assumptions.push('L'+j);
 for(const n of ['O','L'])plenty.rules.push({id:n+j,then:'Mid'+j,if:[n+j]})
}
plenty.rules.push({id:'R',then:'X',if:Array.from({length:5},(_,i)=>'Mid'+i)});
const rich=audit(plenty);a.equal(rich.supports.length,32);a.equal(rich.cuts.length,5);
const reject=f=>{a.throws(f);rejected++};
for(const k of ['toString','__proto__','constructor','unknown'])reject(()=>G.demo(k));
for(const change of [
 x=>x.goal='',x=>x.goal='Bad Name',x=>x.goal='Q'.repeat(33),x=>delete x.assumptions,x=>x.extra=2,
 x=>x.observations.push(x.assumptions[0]),x=>x.observations.push(x.observations[0]),x=>x.assumptions.push('LampOn'),
 x=>x.assumptions.push(...Array.from({length:6},(_,j)=>'V'+j)),x=>x.systems[0].accept.push('Image'),
 x=>x.systems.push(x.systems[0]),x=>x.rules[0].id='assumption',x=>x.rules[0].if=[],x=>x.rules[0].if=['Z','Z'],
 x=>x.rules[0].if=Array.from('ABCDEFG'),x=>x.rules.push(x.rules[0]),x=>x.rules[0].then='Image',
 x=>x.rules[0].id='observation',x=>x.rules[0].id='chain',x=>x.systems[0].accept=['SameLamp','SameLamp'],
 x=>x.systems[0].name='',x=>x.rules[0].id='',x=>x.rules[0].if=null,x=>x.rules[0].if=['<tag>'],
 x=>x.rules[0].then='bad()',x=>x.systems=null,x=>x.chains=null,x=>x.chains.push({claim:'LampOn',base:null,anchor:null}),
 x=>x.chains.push({claim:'Image',base:null,anchor:null}),x=>x.chains.push({claim:'Q',base:1,anchor:'Unknown'}),
 x=>x.chains.push({claim:'Q',base:null,anchor:'Image'}),x=>x.chains.push({claim:'Q',base:1,anchor:null}),
 x=>x.chains.push({claim:'Q',base:-1,anchor:'Image'}),x=>x.chains.push({claim:'Q',base:1.2,anchor:'Image'}),
 x=>x.chains.push({claim:'Q',base:1000000001,anchor:'Image'}),x=>x.chains.push({claim:'Q',base:null}),
 x=>x.rules=Array.from({length:33},(_,j)=>({id:'R'+j,then:'LampOn',if:['Image']})),
 x=>x.rules=Array.from({length:32},(_,j)=>({id:'R'+j,then:'X'+j,if:['Y'+j]})),
 x=>x.systems=Array.from({length:9},(_,j)=>({name:'S'+j,accept:[]})),
 x=>x.chains=Array.from({length:7},(_,j)=>({claim:'V'+j,base:null,anchor:null}))
]){
 const x=G.example();change(x);reject(()=>G.run(x))
}
a(!G.verify(null));a(!G.verify({input:G.example()}));
console.log('Grounds18 passed. '+runs+' graphs, '+assignments+' leaf assignments, '+proofs+' finite proofs, '+removed+' minimal cuts, '+diagnostics+' diagnostic cases, '+cycles+' cyclic components and '+rejected+' refusals.');
