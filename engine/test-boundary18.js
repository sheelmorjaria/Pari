// Independent lower bound by generating all concepts expressible at every
// decision-tree depth on the eight fixed inputs. No minimax recursion.
'use strict';
const a=require('node:assert/strict');
const {Boundary18:B,Causal17:C,Know17:K}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x)),bits=[0,1],ord=x=>x.slice().sort();
const setList=xs=>ord(xs.map(q=>ord(q).join('/')));
let audits=0,plans=0,paths=0,extensions=0,denials=0,bridges=0;
function deny(fn){a.throws(fn);denials++}
const powers=xs=>xs.reduce((ls,v)=>ls.concat(ls.map(s=>s.concat(v))),[[]]);
const all=[0,1,2,3,4,5,6,7],col=[240,204,170,102],cap=255;
const ops=['Route','Left','Right','Mismatch'];
const lookup=new Map();
for(const sel of powers(ops)){
  const ds=new Map([[0,0],[cap,0]]);
  for(let i=1;i<=sel.length;i++){
    const prior=[...ds.keys()];
    for(const k of sel){
      const m=col[ops.indexOf(k)];
      for(const u of prior)for(const v of prior){
        const mask=(u&m)|(v&(cap-m));
        if(!ds.has(mask))ds.set(mask,i)
      }
    }
  }
  lookup.set(ord(sel).join('/'),ds)
}
const depth=(sel,n)=>lookup.get(ord(sel).join('/')).get(n)??null;
const sig=(op,w,sel)=>sel.map(k=>w.bits[op.indexOf(k)]).join('');
const minimal=(sets,p)=>{
  const choices=sets.filter(p);
  return choices.filter(x=>!choices.some(y=>x.length>y.length&&y.every(v=>x.includes(v))))
};
function edgeCheck(d){
  const split=(x,s)=>sig(d.operators,x,s);
  const same=(w,x,s)=>split(w,s)===split(x,s);
  let unknown=0;
  for(const w of d.worlds){
    const members=d.worlds.filter(q=>same(w,q,d.allowed));
    const pos=members.filter(q=>q.target===1);
    const item=d.classes.filter(q=>q.signature===split(w,d.allowed));
    a.equal(item.length,1);a.deepEqual(item[0].ids,members.map(q=>q.id));
    a.equal(item[0].yes,pos.length);a.equal(item[0].no,members.length-pos.length);
    if(pos.length&&pos.length<members.length)unknown++;
  }
  a.equal(d.ambiguous,unknown);
  for(const [sel,cert] of [[d.allowed,d.witness],[d.operators,d.locked]]){
    const impossible=d.worlds.some(w=>d.worlds.some(q=>q.target!==w.target&&same(w,q,sel)));
    a.equal(!!cert,impossible);
    if(cert){
      const q=d.worlds.find(w=>w.id===cert.yes),r=d.worlds.find(w=>w.id===cert.no);
      a.equal(q.target,1);a.equal(r.target,0);a(same(q,r,sel));a.equal(split(q,sel),cert.signature)
    }
  }
}
function trace(d){
  if(!d.plan)return;
  plans++;
  let longest=0;
  for(const w of d.worlds){
    let here=d.plan;const used=[];
    while(here.op!==null){
      a.equal(here.answer,null);a(d.allowed.includes(here.op)&&!used.includes(here.op));used.push(here.op);
      a.equal(here.branches.length,2);a.equal(here.depth,1+Math.max(...here.branches.map(t=>t.depth)));
      a.equal(here.n,here.branches.reduce((s,b)=>s+b.n,0));
      const y=Number(w.bits[d.operators.indexOf(here.op)]);
      here=here.branches.find(t=>t.value===y);a(here&&here.n>0)
    }
    a.equal(here.answer,w.target);a.equal(here.depth,0);longest=Math.max(longest,used.length);paths++
  }
  a.equal(longest,d.depth)
}
for(const allowed of powers(ops))for(let n=0;n<256;n++){
  const budget=n%5,worlds=all.map((i)=>({id:'w'+i,target:(n>>i)&1,bits:col.map(c=>(c>>i)&1).join('')}));
  const d=B.run({question:'Does it hold?',operators:ops,allowed,worlds,budget});
  const bound=depth(allowed,n);
  a.equal(d.depth,bound);
  a.equal(d.status,bound===null?'barrier':!bound?'settled':bound>budget?'budget':'discoverable');
  a.equal(d.answer,n===255?1:n===0?0:null);
  a.equal(!!d.probe,d.status==='discoverable');
  const solutions=minimal(powers(allowed),ks=>depth(ks,n)!==null);
  a.deepEqual(setList(d.fixed),setList(solutions));
  a.equal(d.fixedDepth,solutions.length?Math.min(...solutions.map(s=>s.length)):null);
  const possible=bound===null?minimal(powers(d.dormant),add=>depth(add.concat(allowed),n)!==null):[];
  a.deepEqual(setList(d.extensions.map(s=>s.add)),setList(possible));
  for(const s of d.extensions){
    a.equal(s.depth,depth(s.add.concat(allowed),n));a.equal(s.extra,Math.max(0,s.depth-budget));extensions++
  }
  edgeCheck(d);trace(d);audits++
}
const sealed=B.demo(),ready=B.demo('adaptive');
a.equal(sealed.status,'barrier');a.equal(sealed.extensions.length,3);a.equal(sealed.n,8);
a.deepEqual(sealed.witness,{yes:'W010',no:'W000',signature:'0'});
a.equal(ready.depth,2);a.equal(ready.fixedDepth,3);a.equal(ready.probe.op,'Route');
a.equal(B.demo('irreducible').locked.signature,'00');
a.equal(B.demo('settled').answer,0);
for(const k of Object.keys(B.modes))a(B.verify(B.demo(k)));
for(const y of bits){
  const z=B.read(sealed,'Route',y);
  a.deepEqual(z.extensions[0],{add:[y?'Right':'Left'],depth:1,extra:0});
  const p=B.extend(z,z.extensions[0].add);a.equal(p.budget,1);a.equal(p.depth,1);
  for(const b of bits){const t=B.observe(p,b);a.equal(t.answer,b);a(B.verify(t))}
  const q=B.observe(B.fund(B.demo('budget'),1),y);
  a.equal(q.probe.op,y?'Right':'Left');
  for(const b of bits)a.equal(B.observe(q,b).answer,b)
}
function exhaustive(d){
  a(B.verify(d));edgeCheck(d);trace(d);
  if(d.status==='budget'){const t=B.fund(d,d.depth-d.budget);a.equal(t.status,'discoverable');exhaustive(t);return}
  if(d.status==='barrier'){for(const u of d.extensions)exhaustive(B.extend(d,u.add));return}
  if(d.status==='discoverable'){
    for(const y of bits){const t=B.observe(d,y);a.equal(t.budget,d.budget-1);a(t.depth<d.depth);exhaustive(t)}
  }
}
exhaustive(sealed);exhaustive(B.read(ready,'Left',1));
const partial={question:'Is a lamp lit?',operators:['A'],allowed:['A'],budget:1,worlds:[
  {id:'One',bits:'1',target:1},{id:'Two',bits:'0',target:0},{id:'Three',bits:'0',target:1}
]};
a.equal(B.run(partial).status,'barrier');
a.equal(B.read(B.run(partial),'A',1).answer,1);a.equal(B.read(B.run(partial),'A',0).status,'barrier');
const none={question:'No tests?',operators:[],allowed:[],budget:0,worlds:[]};
a.equal(B.run(none).status,'conflict');
a.equal(B.run({...none,worlds:[{id:'W',target:1,bits:''}]}).answer,1);
a.equal(B.run({...none,worlds:bits.map(b=>({id:'W'+b,target:b,bits:''}))}).status,'barrier');
const width=Array.from({length:8},(_,j)=>'T'+j);
const full=B.run({question:'Odd count?',operators:width,allowed:width,budget:8,worlds:Array.from({length:64},(_,i)=>{
 const bits=i.toString(2).padStart(8,'0');
 return {id:'X'+i,target:[...bits].filter(t=>t==='1').length%2,bits}
})});
a.equal(full.depth,6);a.deepEqual(full.fixed,[width.slice(2)]);trace(full);edgeCheck(full);
for(const k of Object.keys(C.modes)){
  const src=C.demo(k);
  for(const keep of [true,false]){
    const report=B.from17(src,keep),expected=C.run({rows:src.rows,assumptions:keep?src.assumptions:[],goal:src.goal});
    a.equal(report.bridge.keep,keep);a.equal(report.n,expected.n);a(B.verify(report));
    a.deepEqual(report.worlds,expected.worlds.map(w=>({id:w.id,target:+w.holds,bits:[w.A,w.B].flatMap(x=>[x.x,x.x?x.y1:x.y0]).concat(w.A.y0,w.A.y1,w.B.y0,w.B.y1).join('')})));
    a.equal(report.status==='conflict',expected.n===0);
    a.equal(report.answer,expected.status==='supported'?1:expected.status==='refuted'?0:null);
    edgeCheck(report);trace(report);bridges++
  }
}
const d=B.demo('switch');
a.equal(d.n,4);a.equal(d.depth,null);a.deepEqual(d.extensions[0].add,['Aon','Boff']);
a.deepEqual(d.witness,{yes:'W05',no:'W07',signature:'0011'});exhaustive(d);
a.equal(B.from17(C.demo('challenge'),false).status,'barrier');
a.equal(B.from17(C.demo('challenge'),true).answer,1);
const repeated=Array.from({length:64},(_,i)=>({...C.example().rows[i%2],id:'O'+i}));
const long=C.observe(C.run({rows:repeated,assumptions:[],goal:'positive'}),1);
a.equal(long.rows.length,65);a(C.verify(long));
for(const keep of [true,false]){
  const mapped=B.from17(long,keep);a.equal(mapped.n,long.n);a.equal(mapped.input.switch17.rows.length,64);
  a.equal(mapped.input.switch17.steps.length,1);a(B.verify(mapped));bridges++
}
const source=K.run(K.sample());
a.deepEqual(B.from17(source),d);a.deepEqual(B.from17(JSON.stringify(source)),d);
const altered=copy(source);altered.x.result=0;deny(()=>B.from17(altered));deny(()=>B.from17({...source.causal,n:0}));
const old=copy(d);old.input.switch17.rows[0].x=1;a(!B.verify(old));deny(()=>B.extend(old,d.extensions[0].add));
const base=B.example();
for(const edit of [
  x=>x.operators.push('Left'),x=>x.operators.push('!'),x=>x.allowed.push('Extra'),x=>x.allowed.push('Route'),x=>x.budget=-1,x=>x.budget=9,x=>x.budget=1.5,x=>x.question=' ',
  x=>x.worlds[0].bits='0',x=>x.worlds[0].bits='00x0',x=>x.worlds[0].target=true,x=>x.worlds[0].id='9',x=>x.worlds[0].extra=0,
  x=>x.worlds.push(x.worlds[0]),x=>x.worlds[2]=null,x=>x.steps=[null],x=>x.steps=[{op:'observe',test:'Left',value:1}],x=>x.extra=1,
  x=>x.steps=Array(25).fill({op:'fund',extra:1})
]){
  const q=copy(base);edit(q);deny(()=>B.run(q))
}
deny(()=>B.read(sealed,'Left',0));deny(()=>B.read(B.demo('settled'),'Route',1));deny(()=>B.observe(sealed,1));
deny(()=>B.observe(ready,'1'));deny(()=>B.extend(sealed,['Left']));deny(()=>B.extend(sealed,['Left','Right','Mismatch']));
deny(()=>B.extend(ready,['Mismatch']));deny(()=>B.fund(ready,1));deny(()=>B.fund(B.demo('budget'),0));deny(()=>B.fund(B.demo('budget'),8));
deny(()=>B.run({...d.input,worlds:[]}));deny(()=>B.from17(source.causal,'false'));deny(()=>B.from17(null));deny(()=>B.example('none'));
const changed=copy(ready);changed.plan.op='Left';a(!B.verify(changed));deny(()=>B.observe(changed,1));
console.log('Boundary audit passed. '+audits+' truth tables and test subsets, '+plans+' exact plans, '+paths+' paths, '+extensions+' minimal extensions, '+bridges+' switch cases, '+denials+' invalid requests.');
