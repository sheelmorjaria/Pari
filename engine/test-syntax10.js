// The source parser never sees a diagram. Check structure separately from
// truth, since associativity can hide a lost pair of parentheses.
'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),P=require('node:path');
const {Verify:V,Ensemble:E,Scopes:W,Syntax10:S,Hybrid:H}=require(process.argv[2]||'./pari.js');
const dir=name=>[P.join(__dirname,'..',name),P.join(__dirname,'tmp9','kit',name)].find(fs.existsSync);
const read=(n,f)=>fs.readFileSync(P.join(dir(n),f),'utf8');
const files=(n,f)=>fs.readdirSync(dir(n)).filter(k=>k.endsWith(f));
const clone=x=>JSON.parse(JSON.stringify(x));
const binary=['and','or','implies'];
const atoms=['Z','A',['not','B'],'C'];
const ops=new Set();
function seen(t){if(Array.isArray(t)){ops.add(t[0]);for(const q of t.slice(1))seen(q)}}
let tested=0,truths=0;
function expr(t){
 const f=S.formula(t);a.deepEqual(S.expression(f),t);tested++;
 // Direct Boolean tables are a separate oracle for the rendered reading.
 for(let i=0;i<16;i++){
  const values={Z:!!(i&1),A:!!(i&2),B:!!(i&4),C:!!(i&8)};
  function value(x){
   if(typeof x==='string')return values[x];
   const [op,l,r]=x;
   if(op==='not')return !value(l);
   if(op==='and')return value(l)&&value(r);
   if(op==='or')return value(l)||value(r);
   if(op==='implies')return !value(l)||value(r);
   throw Error('Unexpected operator')
  }
  a.equal(value(t),H.test(f,values));truths++
 }
}
for(const p of binary)for(const q of binary)for(const x of atoms)for(const y of atoms)for(const z of atoms){
 expr([p,x,[q,y,z]]);
 expr([p,[q,x,y],z]);
 expr(['not',[p,x,[q,y,z]]]);
}
a.deepEqual(S.expression('!A& B | (C -> Z) -> A->!B'),['implies',['or',['and',['not','A'],'B'],['implies','C','Z']],['implies','A',['not','B']]]);
a.deepEqual(S.expression('A & B & C'),['and',['and','A','B'],'C']);
a.deepEqual(S.expression('!!and'),['not',['not','and']]);
a.equal(S.formula(['implies',['implies','A','B'],'C']),'(A -> B) -> C');
a.equal(S.formula(['and','A',['and','B','C']]),'A & (B & C)');
a.equal(S.formula(['implies','A',['implies','B','C']]),'A -> B -> C');
console.log(tested+' ordered Boolean trees reproduced, with '+truths+' independent truth comparisons.');
function result(d){
 const r=V.report(d);delete r.text;
 for(const x of r.runs){
    x.checks=x.checks.map(({statement,...c})=>c);
    x.queries=x.queries.map(({formula,condition,...q})=>q)
 }
 return r
}
let count=0;
function round(s){
 const d=V.parse(s),t=S.parse(s),p=clone(t),text=S.write(p),r=S.resolve(p);
 count++;
 a.deepEqual(p,t);a.equal(text,r.text);
 a.deepEqual(S.parse(text),t);
 a.deepEqual(result(r),result(d));
 a.deepEqual(V.report(V.parse(text)),V.report(r));
 for(const row of t)seen(row);
 if(d.model)a.deepEqual(d.model.packet,r.model.packet);
 return t
}
// At the old limits, adding whitespace or unnecessary parentheses can
// turn a valid question into an invalid one. The writer may tighten spacing.
const almost='lab Tight\nagent A\ncoin given 1/2\ncoin B 0\nask Q ';
for(const q of ['!'.repeat(95)+'given','given&B','(given)','!B given given&B']){
 round(almost+q+'\nvalidate Round\njustify Test Q')
}
const id='V'.repeat(24);
round('lab Tight\nagent A\ncoin '+id+' .5\nask Q '+Array(40).fill(id).join('|')+'\nvalidate Round\njustify Test Q');
const examples=files('validation','.pari.txt');
a(examples.length>=13);
for(const file of examples)round(read('validation',file));
const ensembles=files('ensembles','.ensemble.txt');
a(ensembles.length>=7);
for(const file of ensembles)round(V.from(E.parse(read('ensembles',file))).text);
const model=round(V.sample);
a.deepEqual(model.find(t=>t[0]==='threshold'),['threshold','High',['ge','Tide','6']]);
a.deepEqual(model.find(t=>t[1]==='GivenOpen'),['ask','GivenOpen',['given','Leave','Open']]);
a.deepEqual(model.find(t=>t[1]==='Link'),['equivalent','Link','Leave',['and','Open','Ready']]);
a.deepEqual(round(V.local).find(t=>t[0]==='for'),['for','Ada',['cause','Access',['and','Working','Staff']]]);
const travel=W.third.replace('type Event capsule','type Event capsule\ntype Cue triangle extends Event').replace('object Bell Event','object Bell Cue').replace('allow confidence','allow confidence\nallow link permits Event Event').replace('happens Cue Bell','deny Test Mei intends Bell\nif Ribbon Bell triggers Curtain -> Curtain permits Applause\nhappens Cue Bell');
const contextual=round(travel+`
ensemble Opinions in Miss
vary Bell Curtain
uniform
query Action Bell
validate Check
justify Trace Action`);
const talk=contextual.find(t=>t[0]==='scope'&&t[1][1]==='BoothView');
a.deepEqual(talk[1],['report','BoothView','Sol']);
a.deepEqual(talk.at(-1)[1],['belief','Miss','Mei',['when',['not','Bell']]]);
a.deepEqual(contextual.find(t=>t[1]==='Ribbon'),['if','Ribbon',['implies',['edge','Bell','triggers','Curtain'],['edge','Curtain','permits','Applause']]]);
a.deepEqual(contextual.find(t=>t[1]==='Cue'&&t[0]==='type'),['type','Cue','triangle','Event']);
const all=round(V.edge.replace('validate EdgeRules','validate EdgeRules all')+`
mean Mean Height eq 5
expect Large First gt 0
expect Small First lt 1
expect Nonzero First ne 0
expect Max First le 1`);
a.deepEqual(all.at(-1),['expect','Max',['le','First','1']]);
const reserved=round(`lab agent
agent lab
coin for .5
coin implies 1/2
coin given 0.25
cause possible for & (implies | !given)
ask ask possible given !for
validate validate retained
invariant invariant possible -> for
equivalent equivalent for == for
justify justify ask`);
a.deepEqual(reserved[5],['cause','possible',['and','for',['or','implies',['not','given']]]]);
a.deepEqual(round(V.sample.replaceAll(' & Ready','&Ready').replaceAll('High | Ready','High|Ready').replace('lab Harbour','  lab    Harbour  # model').replaceAll('\n','\r\n')),model);
a.deepEqual([...new Set(S.ops)],[...S.ops]);a.deepEqual([...ops].sort(),[...S.ops].sort());
console.log(count+' source round trips covering all '+ops.size+' operators, '+examples.length+' validations and '+ensembles.length+' earlier Ensembles.');
let rejects=0;
function bad(f){a.throws(f);rejects++}
for(const t of ['','!','!!','A B','(A','A)','A -> -> C','A &','A & | B','A * B','a;b','( )','a#b','1','-A','!'.repeat(96)+'B',null,[]])bad(()=>S.expression(t));
for(const t of [['not','A','B'],['not'],['implies','A'],['and','A','B','C'],['or','A','B | C'],'A -> B','',null,42,{},['constructor','X','Y'],['__proto__','A','B']])bad(()=>S.formula(t));
const circular=['not'];circular.push(circular);bad(()=>S.formula(circular));
for(const t of [[],null,42,{},[undefined],['lab','ID'],[circular],model.slice(0,5),model.concat([['invariant','Bad','Missing']])])bad(()=>S.write(t));
for(const t of [
 ['lab','Harbour\nagent Leaked'],['lab','Harbour#'],['lab','A','B'],['lab','<g>'],
 ['invariant','Safety','Leave -> Open'],['threshold','High',['eq','Tide','5','6']],
 ['scope',['possible','Route','Name']],['scope',['plan','Route']],['require','Bad',['and','Leave']],
 ['ask','Q',['given','Open']],['for','Ivo',['for','Noor',['justify','Q','Departure']]],
 ['equivalent','Link',['and','Open','Ready']],['expect','Bad',['not','Departure','1']],
 ['report','Bad','3','Leave','Open'],['if','X',['or','Leave','Open']],['unknown','A']
])bad(()=>S.write([...model,t]));
console.log(rejects+' malformed, cyclic, overlong or ill-typed expressions and clauses rejected.');
