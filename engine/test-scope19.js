// Independent Boolean-language check. For a small universe each sentence
// denotes a set of worlds. Generate the complete Boolean algebra under
// complement and intersection, without grouping worlds by their signatures.
'use strict';
const a=require('node:assert/strict');
const {Scope19:S,Proof19:P,Boundary18:B}=require(process.argv[2]||'./pari.js');
const dup=x=>JSON.parse(JSON.stringify(x));
const sets=xs=>xs.reduce((r,x)=>r.concat(r.map(t=>t.concat(x))),[[]]);
const key=xs=>xs.slice().sort().join('/');
const keys=xs=>xs.map(key).sort();
const within=(xs,ys)=>xs.every(x=>ys.includes(x));
const minimal=xs=>xs.filter(x=>!xs.some(y=>y.length<x.length&&within(y,x)));
const fcache=new Map();
let cases=0,functions=0,readings=0,extensions=0,barriers=0,locked=0,weighted=0,imports=0,bad=0;
const fail=f=>{a.throws(f);bad++};
function algebra(n,masks){
 const id=[n,...masks].join(',');
 if(fcache.has(id))return fcache.get(id);
 const all=(1<<n)-1;
 const denotations=new Set([0,all,...masks]);
 for(const p of denotations){
   denotations.add(p^all);
   for(const q of denotations)denotations.add(p&q)
 }
 functions+=denotations.size;
 fcache.set(id,denotations);
 return denotations
}
function read(text,values){
 if(text==='0'||text==='1')return Number(text);
 const clauses=text.split(' | ').map(term=>{
   a(term.startsWith('(')&&term.endsWith(')'));
   const signs=term.slice(1,-1).split(' & ').map(lit=>{
     const neg=lit[0]==='!',k=neg?lit.slice(1):lit;
     a(values.has(k));
     return values.get(k)!==Number(neg)
   });
   return signs.every(Boolean)
 });
 return Number(clauses.some(Boolean))
}
function audit(input){
 const original=dup(input),d=S.run(input),{operators:ops,allowed,worlds,weights}=input;
 cases++;a.deepEqual(input,original);a.deepEqual(d.input,input);a(S.verify(d));
 const visible=ops.filter(k=>allowed.includes(k)),hidden=ops.filter(k=>!allowed.includes(k));
 a.deepEqual(d.visible,visible);a.deepEqual(d.hidden,hidden);
 const n=worlds.length,yes=worlds.filter(w=>w.target).length;
 const pos=worlds.filter(w=>w.target),neg=worlds.filter(w=>!w.target);
 a.equal(d.n,n);a.equal(d.yes,yes);a.equal(d.no,n-yes);
 a.equal(d.state,!n?'conflict':!pos.length||!neg.length?'settled':weights?'uncertainty':'ignorance');
 if(n&&weights){
   const total=weights.reduce((x,y)=>x+y,0),positive=worlds.reduce((x,w,i)=>x+w.target*weights[i],0);
   const [p,q]=d.probability.fraction.split('/').map(Number);
   a.equal(d.probability.total,total);a.equal(d.probability.positive,positive);
   a(q>0&&Number.isInteger(q)&&Number.isInteger(p)&&p>=0&&p<=q);
   a.equal(BigInt(p)*BigInt(total),BigInt(positive)*BigInt(q));
   let x=p,y=q;while(x)[x,y]=[y%x,x];a.equal(y,1);weighted++
 }else a.equal(d.probability,null);
 const value=(w,op)=>Number(w.bits[ops.indexOf(op)]);
 const same=(w,z,t)=>t.every(k=>value(w,k)===value(z,k));
 const signature=(w,t)=>t.map(k=>value(w,k)).join('');
 const groupIds=d.groups.flatMap(g=>g.yes.concat(g.no));
 a.deepEqual(groupIds.slice().sort(),worlds.map(w=>w.id).sort());
 a.equal(d.groups.length,new Set(d.groups.map(g=>g.signature)).size);
 for(const g of d.groups){
   a(g.yes.length+g.no.length);
   for(const w of worlds){
     const matched=signature(w,visible)===g.signature;
     a.equal(g.yes.includes(w.id),matched&&!!w.target);
     a.equal(g.no.includes(w.id),matched&&!w.target)
   }
 }
 function witness(w,t){
   const ambiguous=pos.some(x=>neg.some(y=>same(x,y,t)));
   a.equal(!!w,ambiguous);
   if(!w)return;
   const y=pos.find(z=>z.id===w.yes),z=neg.find(v=>v.id===w.no);
   a(y&&z);a(same(y,z,t));a.equal(w.signature,signature(z,t))
 }
 witness(d.witness,visible);witness(d.locked,ops);
 if(d.witness)barriers++;if(d.locked)locked++;
 // Exhaustive Boolean closure is tractable through eight rows. For
 // larger fixtures use all positive-negative pairs as a second oracle.
 const mask=f=>worlds.reduce((z,w,i)=>z+(f(w)?1<<i:0),0);
 const can=t=>n<=8?algebra(n,t.map(k=>mask(w=>value(w,k)))).has(mask(w=>w.target)):
    pos.every(x=>neg.every(y=>!same(x,y,t)));
 const expressible=n?can(visible):null;
 a.equal(d.expressible,expressible);
 const definitions=expressible?minimal(sets(visible).filter(can)):[];
 const extra=n&&!expressible?minimal(sets(hidden).filter(t=>can(visible.concat(t)))):[];
 a.deepEqual(keys(d.extensions),keys(extra));a.deepEqual(keys(d.definitions.map(g=>g.ops)),keys(definitions));
 for(const t of d.extensions){
   const v=S.extend(d,t);a(v.expressible);a.deepEqual(v.input.worlds,worlds);a.deepEqual(v.input.weights,weights);
   a.equal(v.state,d.state);a.deepEqual(v.probability,d.probability);a.equal(key(v.visible),key(visible.concat(t)));extensions++
 }
 for(const row of d.definitions){
   a.equal(new Set(row.terms).size,row.terms.length);
   for(const w of worlds){
     const values=new Map(row.ops.map(k=>[k,value(w,k)]));
     a.equal(read(row.text,values),w.target);
     a.equal(+row.terms.includes(signature(w,row.ops)),w.target);
     readings++
   }
 }
 return d
}
const ops=['A','B','C'];
for(let table=0;table<256;table++){
 const worlds=Array.from({length:8},(_,i)=>({id:'W'+i,bits:i.toString(2).padStart(3,'0'),target:(table>>i)&1}));
 for(const allowed of sets(ops))audit({question:'Is the response positive?',operators:ops,allowed:allowed.slice().reverse(),worlds,weights:table%2?[2,3,5,7,11,13,17,19]:null})
}
for(const k of Object.keys(S.modes))a.deepEqual(audit(S.example(k)),S.demo(k));
a.equal(S.demo('weighted').probability.fraction,'1/4');
a(!S.demo('sealed').expressible&&S.demo('sealed').locked);
a.deepEqual(keys(S.demo('split').extensions),['Key','Signal']);
for(const k of Object.keys(B.modes)){
 const b=B.demo(k),d=S.from18(b);
 a.deepEqual(audit(d.input),d);a.deepEqual(d.input.worlds,b.worlds);
 a.equal(d.expressible,b.n?!b.witness:null);a.deepEqual(keys(d.extensions),keys(b.extensions.map(t=>t.add)));imports++
}
const rename=B.run({question:'Can this be expressed?',operators:['one-a','Test1'],allowed:['Test1'],budget:2,
 worlds:[{id:'Zero',target:0,bits:'01'},{id:'One',target:1,bits:'10'}]});
const renamed=S.from18(rename);
a.deepEqual(renamed.visible,['Test2']);a.deepEqual(renamed.hidden,['Test1']);audit(renamed.input);imports++;
for(const k of Object.keys(P.modes)){
 const p=P.demo(k),d=S.fromProof(p);
 a.deepEqual(audit(d.input),d);
 a.equal(d.yes,p.yes);a.equal(d.no,p.no);a(!d.visible.includes(p.query.at(-1)));imports++;
}
const cycle=S.fromProof(P.demo('cycle'));
a.equal(cycle.state,'ignorance');a(cycle.expressible);a.equal(cycle.definitions[0].text,'(A)');
const all=Array.from({length:256},(_,i)=>({id:'W'+i,target:i&1,bits:i.toString(2).padStart(8,'0')}));
const full={question:'Full?',operators:'ABCDEFGH'.split(''),worlds:all,allowed:['H'],weights:all.map(()=>1000000)};
a.equal(audit(full).probability.fraction,'1/2');
const open={question:'Bare?',operators:[],worlds:[],allowed:[],weights:null};
audit(open);audit({...open,worlds:[{id:'A',target:1,bits:''}]});
audit({...open,worlds:[{id:'A',target:1,bits:''},{id:'B',target:0,bits:''}]});
const input=S.example();
for(const delta of [{question:''},{question:'x'.repeat(301)},{question:[]},{operators:['1','*']},{operators:['A','A']},
 {operators:'ABCDEFGHI'.split('')},{allowed:['unknown']},{allowed:['Light','Light']},{weights:[]},{weights:[1,1,1,-1]},
 {weights:[1,0,1,1]},{weights:[1,1.1,1,1]},{weights:[1,1,1,1000001]},{worlds:[input.worlds[0],input.worlds[0]]},
 {worlds:null},{worlds:new Array(257).fill(input.worlds[0])},{trusted:true}])fail(()=>S.run({...input,...delta}));
for(const delta of [{id:'<x>'},{bits:'11'},{bits:'123'},{bits:101},{target:true},{target:2},{other:0}])fail(()=>S.run({...input,worlds:[{...input.worlds[0],...delta}]}));
for(const change of [r=>r.state='settled',r=>r.groups.pop(),r=>r.witness=null,r=>r.extensions.pop(),r=>r.expressible=true]){
 const d=S.demo();change(d);a(!S.verify(d));fail(()=>S.extend(d,['Key']))
}
fail(()=>S.extend(S.demo(),['Key','Signal']));fail(()=>S.extend(S.demo('formula'),[]));
fail(()=>S.fromProof({...P.demo(),models:[]}));fail(()=>S.from18({...B.demo(),worlds:[]}));
console.log('Scope19 passed. '+cases+' inputs, '+functions+' Boolean denotations, '+readings+' formula readings, '+extensions+' minimal extensions, '+barriers+' witnesses including '+locked+' absolute within the supplied vocabulary, '+weighted+' weighted cases, '+imports+' projections and '+bad+' refusals.');
