// A second reading of the circuit uses the smallest key that projects
// the Boolean table onto consistent outputs. All transfer targets are
// derived from the training cases only, before any held-out result.
'use strict';
const check=require('node:assert/strict');
const {Agents20:A,Mechanism20:M,Proof19:P}=require(process.argv[2]||'./pari.js');
const ab=['00','01','10','11'],tasks=ab.flatMap(x=>[null,0,1].map(force=>({ab:x,force})));
check.deepEqual(A.tasks,tasks);
const word=(n,k)=>n.toString(2).padStart(k,'0'),id=m=>m.mid+'-'+m.out;
const names=['Switch','Power','Relay','Lamp'],all=Array.from({length:4096},(_,n)=>({names,mid:word(n>>8,4),out:word(n&255,8)}));
const cache=new Map();
function key(wordBits){
 if(cache.has(wordBits))return cache.get(wordBits);
 const width=wordBits.length===4?2:3;
 let basis=null;
 for(let mask=0;mask<2**width;mask++){
   const indices=Array.from({length:width},(_,j)=>j).filter(j=>mask&(1<<j));
   const outputs=new Map();
   let good=true;
   for(let i=0;i<wordBits.length;i++){
     const k=indices.map(j=>word(i,width)[j]).join('');
     if(outputs.has(k)&&outputs.get(k)!==wordBits[i]){good=false;break}
     outputs.set(k,wordBits[i])
   }
   if(good&&(!basis||indices.length<basis.length))basis=indices
 }
 check.deepEqual(A.parents(wordBits,width),basis);
 cache.set(wordBits,basis);return basis
}
function order(m){
 const mid=key(m.mid),out=key(m.out);
 return {mid,out,cost:mid.length+out.length,uses:out.includes(2)}
}
function decode(m,t,replace){
 const i=parseInt(t.ab,2),relay=t.force??Number((replace||m.mid)[i]),y=Number(m.out[parseInt(t.ab+relay,2)]);
 return {m:relay,y}
}
const world=all.map(m=>tasks.map(t=>decode(m,t)));
const rank=(m,prefer)=>{const x=order(m);return (prefer?Number(x.uses):0)*65536+x.cost*8192+Number(!x.uses)*4096+parseInt(m.mid+m.out,2)};
let checks=0,interventions=0,observations=0,pairs=0,patches=0,refusals=0;
const deny=f=>{check.throws(f);refusals++};
for(const m of all)check.deepEqual(A.complexity(m),order(m));
const xyz=['A','B','C','D'],literal=(i,b)=>b?xyz[i]:'!'+xyz[i];
function prove(m,t){
 const r=A.proof(m,t),{m:relay,y}=decode(m,t),out=t.ab+relay+y;
 const x=r.input,mid=key(m.mid),end=key(m.out);
 check(P.verify(r));check.deepEqual(x.atoms,xyz);check.equal(x.actual,out);check.equal(x.query,'D');
 check.deepEqual(r.models,[out]);check.equal(r.derived,!!y);check.equal(r.refuted,!y);
 const facts=[literal(0,+t.ab[0]),literal(1,+t.ab[1])];
 if(t.force!==null||!mid.length)facts.push(literal(2,relay));
 if(!end.length)facts.push(literal(3,y));
 check.deepEqual(x.facts,facts);
 for(const [j,indices,values] of [[2,t.force===null?mid:[],m.mid],[3,end,m.out]]){
   const rs=x.rules.filter(v=>v.then.at(-1)===xyz[j]);
   check.equal(rs.length,indices.length?2**indices.length:0);
   if(indices.length)for(let i=0;i<values.length;i++){
     const assignment=word(i,j),wanted=indices.map(h=>literal(h,Number(assignment[h])));
     const matches=rs.filter(v=>v.if.length===wanted.length&&wanted.every(t=>v.if.includes(t)));
     check.equal(matches.length,1);check.equal(matches[0].then,literal(j,Number(values[i])))
   }
 }
 if(t.force===null)observations++;else interventions++
}
// Parity and its complement realise every subset of essential parents
// of M and Y including both constants. Check all 12 tasks for each.
const parity=(width,mask,flip)=>Array.from({length:2**width},(_,i)=>(word(mask&i,width).replaceAll('0','').length+flip)%2).join('');
for(let f=0;f<4;f++)for(let g=0;g<8;g++)for(let flip=0;flip<4;flip++){
 const m={names,mid:parity(2,f,flip&1),out:parity(3,g,flip>>1)};
 for(const t of tasks)prove(m,t)
}
const index=t=>tasks.findIndex(x=>x.ab===t.ab&&x.force===t.force);
function sample(input){
 const source=M.run(input),cases=input.cases.map(r=>({...r,i:index(r)})),agents=A.choose(source);
 const fits=all.filter((m,j)=>cases.every(r=>r.m===world[j][r.i].m&&r.y===world[j][r.i].y));
 const seq=fits.slice().sort((a,b)=>rank(a,false)-rank(b,false));
 const compact=seq[0]||null,direct=fits.slice().sort((a,b)=>rank(a,true)-rank(b,true))[0]||null;
 check.deepEqual(agents.ranked.map(t=>id(t.m)),seq.map(id));
 check.equal(agents.minimum,compact?order(compact).cost:null);check.equal(agents.ties,compact?fits.filter(m=>order(m).cost===order(compact).cost).length:0);
 const group=Object.fromEntries(agents.list.map(t=>[t.id,t]));
 check.deepEqual(group.Compact.model,compact);check.deepEqual(group.Direct.model,direct);check.deepEqual(group.Scout.model,compact);
 check.equal(Object.hasOwn(group.Compiled,'model'),false);
 const consensus=tasks.map(t=>{
   const data=fits.map(m=>decode(m,t));
   return Object.fromEntries(['m','y'].map(k=>[k,new Set(data.map(x=>x[k])).size===1?data[0][k]:null]))
 });
 const model=(id,t,patch=null)=>{
   const i=index(t),n={m:null,y:null};
   let result=n,route='withhold';
   if(id==='Archive'){
     const rows=cases.filter(z=>z.i===i);
     if(rows.length&&rows.every(z=>z.m===rows[0].m&&z.y===rows[0].y))result={m:rows[0].m,y:rows[0].y};
     route='recall'
   }else if(id==='Consensus'){result=consensus[i];route='agreement'}
   else if(id==='Compiled'){if(compact)result=decode(compact,t);route='table'}
   else{if(compact)result=decode(id==='Direct'?direct:compact,t,patch);route='infer'}
   return {...result,route:result.y===null?'withhold':route,contested:id==='Scout'?result.y!==null&&consensus[i].y===null:null}
 };
 for(const a of agents.list){
   let right=0,wrong=0,defer=0;
   for(const t of tasks){
     check.deepEqual(A.read(a,t),model(a.id,t));checks++
   }
   for(const t of input.cases){
     const ans=model(a.id,t).y;
     if(ans===null)defer++;else if(ans===t.y)right++;else wrong++
   }
   check.deepEqual(A.score(a,input.cases),{n:input.cases.length,right,wrong,defer});
   for(const b of agents.list){
     const cp=A.compare(a,b);
     const expected=tasks.map(t=>({...t,left:model(a.id,t),right:model(b.id,t)}));
     const diff=expected.filter(t=>t.left.y!==t.right.y);
     check.deepEqual(cp.rows,expected);check.deepEqual(cp.ordinary,diff.filter(t=>t.force===null));check.deepEqual(cp.forced,diff.filter(t=>t.force!==null));
     check.equal(cp.coverage,expected.filter(t=>t.left.y!==null&&t.right.y!==null).length);
     const changed=[];
     for(let j=0;j<16;j++)for(const k of ab){
       const mid=word(j,4),t={ab:k,force:null},left=model(a.id,t,mid).y,right=model(b.id,t,mid).y;
       if(left!==right)changed.push({mid,ab:k,left,right});patches++
     }
     check.deepEqual(cp.patch,changed);pairs++
   }
 }
 return group
}
for(const mode in M.modes)sample(M.example(mode));
const cohort=M.example('relay');
const basic=A.choose(M.run(cohort)),[,direct,compact,compiled]=basic.list;
check.deepEqual([direct.model.out,compact.model.out],['00000011','01010101']);
check.deepEqual([A.compare(direct,compact).ordinary.length,A.compare(direct,compact).forced.length],[0,4]);
check.equal(A.compare(compact,compiled).forced.length,0);check.equal(A.compare(compact,compiled).patch.length,32);
// Conflicting copies of a single setting must withhold for that setting.
const dup=clone=>JSON.parse(JSON.stringify(clone));
const repeat=dup(cohort);
repeat.cases.push({...cohort.cases[2],id:'Extra'});
const same=sample(repeat);check.equal(A.read(same.Archive,cohort.cases[2]).route,'recall');
repeat.cases.at(-1).y=1;
const clash=sample(repeat);check.equal(A.read(clash.Archive,cohort.cases[2]).route,'withhold');
check.equal(A.read(clash.Archive,cohort.cases[0]).route,'recall');
for(let i=0;i<12;i++){
 const m=all[(i*271+41)%4096];
 const cases=tasks.filter((_,k)=>k%3===0||((i*29+1)>>k&1)).map((t,j)=>({id:'I'+j,...t,...decode(m,t)}));
 sample({...cohort,cases})
}
for(const b of [null,{}, {ab:'11',force:2},{ab:'11'},{ab:'12',force:0}]){deny(()=>A.read(compact,b));deny(()=>A.proof(compact.model,b))}
for(const x of ['000','0101x',[],1])deny(()=>A.read(compact,tasks[0],x));
console.log('Agents20 passed. '+all.length+' model costs, '+observations+' ordinary proofs, '+interventions+' clamped proofs, '+checks+' individual readings, '+pairs+' paired comparisons, '+patches+' component replacements and '+refusals+' refusals.');
