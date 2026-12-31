// Synthetic controls only. The oracle here groups duplicate measurements and
// enumerates Boolean tables independently of the workbench's hypothesis cache.
'use strict';
const a=require('node:assert/strict');
const {Features14:F}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const states=fields=>Array.from({length:2**fields.length},(_,m)=>Object.fromEntries(fields.map((k,i)=>[k,m>>i&1])));
const fields=['Heat','Dry'],meta={fields,probes:['Wind']};
function evalTree(t,v){
 if(typeof t==='string'){a(Object.hasOwn(v,t));return v[t]}
 if(t[0]==='not')return 1-evalTree(t[1],v);
 a(['and','or'].includes(t[0]));
 return Math[t[0]==='and'?'min':'max'](evalTree(t[1],v),evalTree(t[2],v))
}
function losses(obs,measure){
 const grouped=new Map();
 for(const r of obs){
   const key=measure(r);if(!grouped.has(key))grouped.set(key,[0,0]);
   grouped.get(key)[r.y]++
 }
 return [...grouped.values()].reduce((n,[no,yes])=>n+Math.min(no,yes),0)
}
function conflicts(obs){
 const f=obs.map(r=>Object.values(r.v).join(''));
 return new Set(f.filter((k,i)=>obs.some((s,j)=>f[j]===k&&s.y!==obs[i].y)))
}
let latentChecks=0,cutChecks=0,aliasChecks=0,invalid=0,pairedChecks=0;
function hidden(d,obs){
 const bad=conflicts(obs);
 a.equal(d.conflicts.length,bad.size);
 a.deepEqual(d.conflicts,d.base.conflicts);
 if(!bad.size){a.equal(d.hidden,null);return}
 const h=d.hidden;
 a(h&&h.models.length>=2&&h.warning&&h.question);
 const sets=[];
 for(const z of h.models){
   const saved=Object.fromEntries(z.assignments.map(p=>[p.id,p.h]));
   a.equal(Object.keys(saved).length,obs.length);sets.push(saved);
   for(const r of obs){
     a([0,1].includes(saved[r.id]));
     a.equal(evalTree(z.body,{...r.v,[h.field]:saved[r.id]}),r.y);
     latentChecks++
   }
 }
 a.notDeepEqual(sets[0],sets[1]);
 a.notDeepEqual(h.models[0].body,h.models[1].body);
 const answers=h.models.map(z=>evalTree(z.body,{...h.experiment.v,[h.field]:h.experiment.h}));
 a.deepEqual(answers,h.experiment.predictions);a.notEqual(answers[0],answers[1]);
 for(const c of d.conflicts){
   a(bad.has(Object.values(c.v).join('')));
   for(const k of [0,1]){
     const ids=obs.filter(r=>r.y===k&&Object.entries(c.v).every(([key,value])=>r.v[key]===value)).map(r=>r.id);
     a(ids.length);a.deepEqual(c[k?'one':'zero'],ids)
   }
 }
}
// Independent finite grammar. Distinct strings here are columns indexed in
// measurement order. We keep the full set at each exact number of leaves.
function grammar(s){
 const cols=new Set();
 for(const k of Object.keys(s[0]))for(const z of [0,1])cols.add(s.map(r=>r[k]^z).join(''));
 const bins=[[],cols];
 for(let n=2;n<=4;n++){
   const next=new Set();
   for(let i=1;i<n;i++)for(const x of bins[i])for(const y of bins[n-i])for(const join of [Math.min,Math.max]){
     next.add([...x].map((u,j)=>join(+u,+y[j])).join(''))
   }
   bins.push(next)
 }
 return [...new Set(bins.flatMap(x=>[...x]))]
}
const world=states([...fields,'Wind']),rules=grammar(world);
a.equal(rules.length,126);
const counts={candidate:0,adequate:0,unresolved:0,hidden:0};
for(let table=0;table<256;table++){
 const obs=world.map(({Heat,Dry,Wind},i)=>({id:'W'+i,v:{Heat,Dry},extra:{Wind},y:table>>i&1}));
 const before=copy(obs),col=obs.map(r=>r.y).join('');
 const d=F.learn(meta,obs);a.deepEqual(obs,before);hidden(d,obs);
 const need=conflicts(obs).size>0;
 const target=need?(rules.includes(col)?'candidate':'hidden'):(table===0||table===255?'unresolved':'adequate');
 a.equal(d.status,target);counts[d.status]++;
 if(need){
   const min=Math.min(...rules.map(x=>[...col].filter((u,i)=>x[i]!==u).length));
   a.equal(d.trials.length,1);a.equal(d.trials[0].errors,min);a.equal(d.trials[0].missed.length,min);
   a.equal(d.trials[0].consistent,Number(!min))
 }
 if(d.status!=='candidate'){a.equal(d.candidate,null);continue}
 const c=d.candidate;
 a.equal(c.status,'unique');a.equal(c.kind,'extra');a.equal(c.signature,col);
 for(const [i,r] of obs.entries()){
   a.deepEqual(F.vector(c,r),world[i]);
   a.equal(F.predict(c,r),r.y);
   a.equal(evalTree(c.body,world[i]),r.y)
 }
 // A duplicate or complementary auxiliary column can be predictive yet
 // impossible to distinguish observationally from the original proposal.
 for(const neg of [0,1]){
   const tied=obs.map(r=>({...r,extra:{...r.extra,Load:r.extra.Wind^neg}}));
   const z=F.learn({fields,probes:['Wind','Load']},tied);
   a.equal(z.status,'ambiguous');a.equal(z.candidate,null);a.equal(z.trials.length,2);
   a.equal(z.trials[0].column===z.trials[1].column,!neg);
   const s=z.separate;a(s);a.equal(s.extra.Wind,(1-s.extra.Load)^neg);
   a.deepEqual(s.predictions,z.trials.map(t=>F.predict(t,s)));
   a.notEqual(...s.predictions);aliasChecks++
 }
}
a.deepEqual(counts,{candidate:110,adequate:14,unresolved:2,hidden:130});
// The four-leaf syntax can represent every two-input function. Hence the
// exact minimum at each cut equals the sum of local minority counts.
const temps=[-2.5,0,10.75,20];
const numeric={fields,categories:['Heat']};
for(let table=0;table<256;table++){
 const obs=temps.flatMap((Heat,j)=>[0,1].map(Dry=>({id:'T'+j+Dry,v:{Heat:+(Heat>=0),Dry},raw:{Heat},y:table>>(j*2+Dry)&1})));
 const d=F.learn(numeric,obs);hidden(d,obs);
 if(!conflicts(obs).size){a(!d.trials.length);continue}
 const wins=[];
 for(let j=1;j<temps.length;j++){
   const cut=temps[j],c=d.trials[j-1];
   a.equal(c.cut,cut);a.equal(c.lower,temps[j-1]);
   a.equal(c.kind,'threshold');a.equal(c.field,'Heat');
   a.equal(obs.find(o=>o.id===c.bounds.below).raw.Heat,c.lower);
   a.equal(obs.find(o=>o.id===c.bounds.at).raw.Heat,cut);
   a.deepEqual(c.changed,obs.filter(o=>o.v.Heat!==+(o.raw.Heat>=cut)).map(o=>o.id));
   const errors=losses(obs,o=>o.v.Dry+2*(o.raw.Heat>=cut));
   a.equal(c.errors,errors);a.equal(c.missed.length,errors);a.equal(c.consistent,Number(!errors));
   if(!errors){
     wins.push(cut);
     for(const r of obs){a.deepEqual(F.vector(c,r),{Heat:+(r.raw.Heat>=cut),Dry:r.v.Dry});a.equal(F.predict(c,r),r.y)}
   }
   cutChecks++
 }
 a.equal(d.status,wins.length>1?'ambiguous':wins.length?'candidate':'hidden');
 if(d.candidate){
   const c=d.candidate;a.equal(wins[0],c.cut);
   a.equal(F.vector(c,{v:{Dry:0,Heat:0},raw:{Heat:c.cut}}).Heat,1);
   a.equal(F.vector(c,{v:{Dry:0,Heat:1},raw:{Heat:c.lower}}).Heat,0)
 }
}
// Two measured boundaries with different predictions exactly in the gap.
const unknown=[{id:'lo',v:{Heat:0,Dry:1},raw:{Heat:10},y:0},{id:'hi',v:{Heat:0,Dry:1},raw:{Heat:30},y:1},...temps.map((x,i)=>({id:'side'+i,v:{Heat:0,Dry:0},raw:{Heat:[10,20,30,40][i]},y:0}))];
const tie=F.learn(numeric,unknown);
a.equal(tie.status,'ambiguous');a.equal(tie.candidate,null);
a.deepEqual(tie.trials.filter(z=>!z.errors).map(z=>z.cut),[20,30]);
a.equal(tie.separate.raw.Heat,20);a.equal(tie.separate.v.Dry,1);a.notEqual(...tie.separate.predictions);
// Distinct input names, even when they coincide with our hypothetical H.
for(const x of [0,1]){
 const obs=[0,1].map(y=>({id:'C'+y,v:{H:x},y}));
 const d=F.learn({fields:['H']},obs);a.notEqual(d.hidden.field,'H');hidden(d,obs)
}
// A single auxiliary column and too few observed states to identify its rule.
const sparse=[0,1].map(y=>({id:'S'+y,v:{Heat:0,Dry:0},y,extra:{Wind:y}}));
const small=F.learn(meta,sparse);a.deepEqual(small,F.learn(meta,sparse.map(r=>({...r,phase:'study'}))));a.equal(small.status,'ambiguous');a.equal(small.candidate,null);
a(small.trials[0].consistent>1);a(small.trials[0].probe);a(small.separate);a.notEqual(...small.separate.predictions);
// Every omitted field has both levels observed under every other setting.
for(let n=1;n<=5;n++){
 const ns=[...'ABCDE'].slice(0,n);
 const obs=states(ns).map((v,i)=>({id:'p'+i,v,y:v.A}));
 const d=F.learn({fields:ns},obs);
 a.equal(d.status,'adequate');a.deepEqual(d.irrelevant.map(p=>p.field),ns.slice(1));
 for(const p of d.irrelevant){
   a.equal(p.pairs.length,2**(n-1));
   for(const edge of p.pairs){
     const [first,last]=[edge.zero,edge.one].map(x=>obs.find(r=>r.id===x));
     a.equal(first.y,last.y);a.equal(first.y,edge.y);
     a.equal(first.v[p.field],0);a.equal(last.v[p.field],1);
     a.deepEqual({...first.v,[p.field]:1},last.v);pairedChecks++
   }
 }
 a.deepEqual(F.learn({fields:ns},obs.slice(1)).irrelevant,[]);
 a.deepEqual(F.learn({fields:ns},[...obs,{...obs[0],id:'new',y:1}]).irrelevant,[])
}
// Upper bounds. The extra measurement X independently varies at each setting.
const wide={fields:[...'ABCDE'],categories:[...'ABCDE'],probes:[...'XYZW']};
const record=(names,f)=>Object.fromEntries(names.map((k,i)=>[k,f(i)]));
const max=Array.from({length:512},(_,i)=>({id:'r'+i,v:record(wide.fields,j=>i>>j&1),raw:record(wide.fields,j=>(i+j)%32),extra:record(wide.probes,j=>i>>(j+5)&1),y:i>>5&1}));
const full=F.learn(wide,max);
a.equal(full.trials.length,159);a.equal(full.candidate.formula,'X');
a.equal(full.candidate.irrelevant.length,5);a.equal(full.candidate.worlds,64);
const reject=fn=>{a.throws(fn);invalid++};
for(const tag of ['test','check','repeat','validation','reserved'])for(const key of ['kind','phase','stage','split'])reject(()=>F.learn(meta,sparse.map(r=>({...r,[key]:tag}))));
for(const other of [null,{},[],{fields:'A'},{fields:[]},{fields:['A','A']},{fields,categories:['Dry','Dry']},{fields,categories:['Missing']},{fields,probes:['Dry']},{fields,probes:[...'VWXYZ']},{fields:[...'ABCDEF']}])reject(()=>F.learn(other,sparse));
for(const mutate of [r=>r.id='',r=>r.id='S1',r=>r.v.Dry='0',r=>delete r.v.Heat,r=>r.y=true,r=>r.extra.Wind=2,r=>delete r.extra.Wind,r=>r.raw={Heat:78}]){
 const obs=copy(sparse);mutate(obs[0]);reject(()=>F.learn(meta,obs))
}
for(const val of [NaN,Infinity,'20',null,undefined]){const rows=copy(unknown);rows[0].raw.Heat=val;reject(()=>F.learn(numeric,rows))}
reject(()=>F.learn(wide,max.concat(max[0])));reject(()=>F.learn(meta,[]));
reject(()=>F.learn(wide,max.slice(0,33).map((row,j)=>({...row,raw:{...row.raw,A:j}}))));
reject(()=>F.predict(small.trials[0],sparse[0]));
reject(()=>F.vector(full.candidate,{v:max[0].v,extra:{}}));
console.log('Feature checks passed for 256 complete three-input tasks, '+aliasChecks+' competing auxiliary pairs, '+cutChecks+' numerical splits, '+pairedChecks+' matched invariances and '+latentChecks+' reconstructed latent bits.');
console.log('Maximum 512 rows, 159 single changes, competing cut witnesses and '+invalid+' rejected inputs or predictions passed.');
