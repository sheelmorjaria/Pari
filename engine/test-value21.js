// Independent checks use regret minimisation and explicit feature partitions.
// A winning action may tie. A shared action must survive every row in a cell.
'use strict';
const a=require('node:assert/strict'),{Value21:V}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x)),sum=xs=>xs.reduce((t,x)=>t+x,0);
const eq=(xs,ys)=>a.deepEqual(xs.slice().sort(),ys.slice().sort());
let models=0,subsets=0,nodes=0,queries=0,witnesses=0,refusals=0;
const deny=f=>{a.throws(f);refusals++};
const bit=(i,k)=>i.toString(2).padStart(k,'0');
const range=n=>Array.from({length:n},(_,i)=>i);
const all=xs=>xs.reduce((v,id)=>v.concat(v.map(r=>r.concat(id))),[[]]);
function inspect(input,partitions=false){
 const {worlds,features,actions,depth}=input,names=features.map(f=>f.id);
 const stable=copy(input),z=V.run(input);models++;
 a.deepEqual(input,stable);a.deepEqual(z.input,input);a(V.verify(copy(z)));
 // Work in losses from an oracle with perfect foreknowledge. The oracle
 // chooses independently for each row even if two records are indistinguishable.
 function absolute(rows){return sum(rows.map(r=>Math.max(...r.pay)*r.weight))}
 function mass(rows){return sum(rows.map(w=>w.weight))}
 function stop(rows){
   const regrets=actions.map((_,i)=>sum(rows.map(w=>w.weight*(Math.max(...w.pay)-w.pay[i]))));
   const loss=Math.min(...regrets);
   return {loss,choices:actions.filter((_,i)=>regrets[i]===loss)}
 }
 function cells(rows,ns){
   const labels=rows.map(w=>ns.map(n=>w.bits[names.indexOf(n)]).join(''));
   return [...new Set(labels)].sort().map(bits=>({bits,rows:rows.filter((_,i)=>labels[i]===bits)}))
 }
 function details(record,rows){
   const opt=stop(rows),hi=absolute(rows);
   a.equal(record.weight,mass(rows));a.equal(record.perfect,hi);a.equal(record.base,hi-opt.loss);
   a.deepEqual(record.best,opt.choices);a.equal(record.gap,opt.loss);
   for(const [i,v] of record.totals.entries())a.equal(v,sum(rows.map(w=>w.weight*w.pay[i])))
 }
 details(z,worlds);
 // Use every subset, including the empty set. A strict subset suffices
 // iff at least one single-feature deletion preserves the upper bound.
 const ss=all(names),adequate=new Set();
 for(const ns of ss){
   const groups=cells(worlds,ns);subsets++;
   if(groups.every(g=>stop(g.rows).loss===0))adequate.add(ns.join('.'));
   if(partitions){
     const got=V.partition(input,ns);a.equal(got.length,groups.length);
     groups.forEach((g,i)=>{a.equal(g.bits,got[i].bits);a.deepEqual(got[i].worlds,g.rows.map(w=>w.id));details(got[i],g.rows)})
   }
 }
 const minimal=ss.filter(ns=>adequate.has(ns.join('.'))&&ns.every(n=>!adequate.has(ns.filter(x=>x!==n).join('.'))));
 eq(z.sets.map(s=>s.join('.')),minimal.map(s=>s.join('.')));
 if(minimal.length)a.equal(z.witness,null);
 else {
   const w=z.witness,r=w.worlds.map(id=>worlds.find(t=>t.id===id));
   a(r.length>=2&&r.every(x=>x.bits===w.bits));a(stop(r).loss>0);
   a.deepEqual(w.best,r.map(t=>stop([t]).choices));
   // Conflict is inclusion-minimal even where pairwise tests all pass.
   for(const t of r)a.equal(stop(r.filter(x=>x!==t)).loss,0);
   witnesses++
 }
 // Price every admissible question sequence. This enumeration explicitly
 // removes used features and tries all remaining questions without caching.
 function loss(rows,left,k){
   const now=stop(rows).loss;
   if(!k||!left.length)return now;
   const alternatives=left.map(f=>{
     const split=cells(rows,[f.id]);
     if(split.length===1)return Infinity;
     return f.cost*mass(rows)+sum(split.map(g=>loss(g.rows,left.filter(x=>x!==f),k-1)))
   });
   return Math.min(now,...alternatives)
 }
 function walk(node,rows,left,k){
   nodes++;
   const optimum=loss(rows,left,k),now=stop(rows);
   a.equal(node.weight,mass(rows));a.equal(node.base,absolute(rows)-now.loss);
   a.deepEqual(node.best,now.choices);a.equal(node.value,absolute(rows)-optimum);
   if(node.ask===null){a.equal(optimum,now.loss);a.deepEqual(node.children,[]);return}
   a(k>0&&optimum<now.loss);
   const f=left.find(f=>f.id===node.ask);a(f);const pair=cells(rows,[f.id]);
   a.equal(pair.length,2);a.equal(node.children.length,2);
   a.equal(sum(node.children.map(c=>c.value))-mass(rows)*f.cost,node.value);
   pair.forEach((group,i)=>walk(node.children[i],group.rows,left.filter(x=>x!==f),k-1))
 }
 walk(z.policy,worlds,features,depth);
 a.equal(z.value,z.policy.value);a.equal(z.gain,z.value-z.base);a(z.gain>=0&&z.gain<=z.gap);
 eq(z.questions.map(q=>q.id),names);
 let prior=null;
 for(const q of z.questions){
   queries++;
   const f=features.find(t=>q.id===t.id),groups=cells(worlds,[f.id]);
   a.equal(q.split,groups.length===2);a.equal(q.cost,f.cost*mass(worlds));
   a.equal(q.branches.length,groups.length);
   const next=groups.map(g=>loss(g.rows,features.filter(x=>x!==f),q.split?Math.max(depth-1,0):0));
   const residual=sum(groups.map(g=>stop(g.rows).loss));
   a.equal(q.gross,z.gap-residual);a.equal(q.net,q.gross-q.cost);
   a.equal(q.follow,residual-sum(next));a.equal(q.gain,z.gap-sum(next)-q.cost);
   a(q.gross>=0&&q.follow>=0&&q.gain<=z.gap);
   groups.forEach(({rows,bits},i)=>{
     const b=q.branches[i];a.equal(b.bit,+bits);a.equal(b.weight,mass(rows));a.deepEqual(b.best,stop(rows).choices);
     a.equal(b.value,absolute(rows)-next[i]);a.equal(b.base,absolute(rows)-stop(rows).loss)
   });
   if(prior){
     if(q.split)a(prior.split);
     if(q.split===prior.split){
       a(prior.gain>=q.gain);
       if(q.gain===prior.gain)a(names.indexOf(prior.id)<names.indexOf(q.id))
     }
   }
   prior=q
 }
 a.equal(z.policy.ask,depth&&z.questions[0].gain>0?z.questions[0].id:null);
 return z
}
const xor={worlds:range(4).map(i=>({id:'World'+i,weight:1,bits:bit(i,2),pay:i===0||i===3?[0,10]:[10,0]})),
 features:[{id:'First',cost:1},{id:'Last',cost:1}],actions:['One','Zero'],depth:2};
const example=inspect(xor,true);
a.equal(example.base,20);a.equal(example.perfect,40);a.equal(example.value,32);
a.equal(example.questions[0].gross,0);a.equal(example.questions[0].net,-4);a.equal(example.questions[0].follow,16);
a.deepEqual(example.sets,[['First','Last']]);
a.equal(inspect({...xor,depth:1}).gain,0);
a.equal(inspect({...xor,depth:0}).policy.ask,null);
a.deepEqual(V.partition(xor,['Last','First']).map(g=>g.worlds[0]),['World0','World2','World1','World3']);
// Directly test stopping on equal utility and false certainty in pairwise ties.
const tie={...xor,features:[{id:'First',cost:5}],worlds:xor.worlds.slice(0,2).map((w,i)=>({...w,bits:String(i)}))};
a.equal(inspect(tie).policy.ask,null);
const three={...xor,actions:['A','B','C'],worlds:[[1,1,0],[0,1,1],[1,0,1],[1,1,0]].map((pay,i)=>({id:'W'+i,weight:1,bits:'00',pay}))};
a.deepEqual(inspect(three,true).witness.worlds,['W0','W1','W2']);
a.deepEqual(inspect({...three,worlds:three.worlds.slice(0,2)}).sets,[[]]);
const proxy={...xor,worlds:xor.worlds.map((w,i)=>({...w,bits:w.bits+String(w.pay[0]===10?1:0)})),
 features:xor.features.concat({id:'Shortcut',cost:4})};
const alt=inspect(proxy,true);
a.deepEqual(alt.sets,[['Shortcut'],['First','Last']]);a.equal(alt.policy.ask,'First');
const odd=copy(xor);odd.features[0].id='constructor';odd.worlds[0].id='toString';odd.actions[0]='valueOf';
a.equal(inspect(odd).policy.ask,'constructor');
// Every binary action ordering with ties and every signed utility pattern in
// four contexts. Vary prices and world masses independently of the outcome.
for(let table=0;table<81;table++)for(let c=0;c<3;c++)for(let k=0;k<=2;k++){
 const rows=xor.worlds.map((w,i)=>{
   const sign=Math.floor(table/3**i)%3-1;
   return {...w,weight:c===2?i+1:1,pay:[i-4+sign*3,i-4-sign*3]}
 });
 inspect({...xor,worlds:rows,depth:k,features:[{id:'A',cost:c},{id:'B',cost:c%2}]},k===2&&c===1)
}
let state=11;
function rand(n){state=(state*48271)%2147483647;return state%n}
for(let j=0;j<165;j++){
 const m=1+rand(5),na=2+rand(5),n=1+rand(10);
 const actions=range(na).map(i=>'Option'+i),features=range(m).map(i=>({id:'F'+i,cost:rand(4)}));
 const worlds=range(n).map(i=>({id:'W'+i,weight:1+rand(6),bits:bit(rand(2**m),m),pay:range(na).map(i=>rand(21)-10)}));
 inspect({worlds,features,actions,depth:rand(5)},j%10===0)
}
const large={worlds:range(32).map(i=>({id:'W'+i,weight:1000,bits:bit((i*73)%256,8),
 pay:range(6).map(j=>i%6===j?10000:-10000)})),features:range(8).map(i=>({id:'X'+i,cost:1000})),
 actions:range(6).map(i=>'A'+i),depth:4};
a.equal(inspect(large,true).perfect,320000000);
for(const val of [null,false,{},42,[],{...xor,role:'extra'}])deny(()=>V.run(val));
for(const [key,bad] of Object.entries({
 depth:[null,-1,'3',0.5,5,NaN],worlds:[[],new Array(3),[null],xor.worlds.concat(xor.worlds),large.worlds.concat(xor.worlds)],
 actions:[[],['a'],['a','a'],['A','X+'],['a',0],['a','a'.repeat(25)],new Array(2),range(7).map(i=>'A'+i)],
 features:[[],new Array(3),[null],xor.features.concat(xor.features),large.features.concat(xor.features)]
}))for(const v of bad)deny(()=>V.run({...xor,[key]:v}));
for(const patch of [{id:''},{id:'_name'},{weight:0},{weight:1001},{weight:.1},{bits:''},{bits:'1x'},{bits:11},{pay:[1]},{pay:new Array(2)},{pay:[10001,0]},{pay:[0,-10001]},{pay:[0,NaN]},{pay:[1.5,1]},{pay:[0,Infinity]},{extra:5}]){
 const x=copy(xor);Object.assign(x.worlds[0],patch);deny(()=>V.run(x))
}
for(const patch of [{id:'4a'},{cost:-1},{cost:0.1},{cost:1001},{value:1}]){
 const x=copy(xor);Object.assign(x.features[0],patch);deny(()=>V.run(x))
}
for(const names of ['First',['First','First'],['missing'],new Array(1),null])deny(()=>V.partition(xor,names));
for(const alter of [r=>r.value++,r=>r.input.depth--,r=>r.questions.reverse(),r=>r.sets.push([]),r=>r.policy.children[0].ask='First',r=>r.policy.children[1].value++,r=>r.input.worlds[0].weight++,r=>delete r.gap,r=>r.extra=1]){
 const z=copy(example);alter(z);a.equal(V.verify(z),false);refusals++
}
a.equal(V.verify(null),false);
console.log('Value21 passed. '+models+' decision problems, '+queries+' questions, '+nodes+' policy nodes, '+subsets+' subsets, '+witnesses+' minimal conflicts and '+refusals+' refusals or altered reports.');
