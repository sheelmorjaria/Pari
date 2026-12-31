// Reconstruct the least signed closure as the intersection of all supersets
// of the facts satisfying every rule. Score each candidate on that basis.
// No production proof search sees a candidate as new evidence.
'use strict';
const a=require('node:assert/strict'),{Proof19:P,Challenge19:C,Sign19:S}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const power=xs=>xs.reduce((sub,x)=>sub.concat(sub.map(row=>row.concat(x))),[[]]);
const sort=xs=>xs.slice().sort(),same=(a1,a2)=>a.deepEqual(sort(a1),sort(a2));
const signed=x=>[x,'!'+x],flip=x=>x.length===2?x[1]:'!'+x;
const contains=(row,subset)=>subset.every(x=>row.includes(x));
const counter={Original:0,Extra:0,Mixed:0,Omission:0};
let runs=0,candidates=0,checks=0,substitutions=0,refused=0;
function view(subject,worlds,trust){
 const labels=['Support','Coverage','Source'];
 a.deepEqual(subject.input.validators,[{id:'Support',uses:['Reader','Backward']},{id:'Coverage',uses:['Reader','Rules']},{id:'Source',uses:['Master']}]);
 a.deepEqual(subject.input.selected,labels);a.deepEqual(subject.input.trust,trust);
 const byId=xs=>xs.slice().sort((x,y)=>x.id.localeCompare(y.id));
 a.deepEqual(byId(subject.input.worlds),byId(worlds));
 a.deepEqual(subject.blind,['BothCopies']);
 a.deepEqual(subject.hidden,[]);
 a.equal(subject.panels.length,7);
 const accepted=[];
 for(const panel of power(labels).slice(1)){
   const p=subject.panels.find(v=>v.ids.join('/')===panel.join('/'));a(p);
   const pass=w=>panel.every(k=>w.bits[labels.indexOf(k)]==='1');
   const bad=worlds.filter(w=>!w.valid),open=bad.filter(w=>!w.faults.some(k=>trust.includes(k)));
   const missed=bad.filter(pass).map(w=>w.id),remaining=open.filter(pass).map(w=>w.id);
   const rejected=worlds.filter(w=>w.valid&&!pass(w)).map(w=>w.id);
   const shared=panel.includes('Support')&&panel.includes('Coverage');
   same(p.shared,shared?['Reader']:[]);a.equal(p.independent,panel.length>1&&!shared);
   same(p.rejected,rejected);same(p.missed,missed);same(p.remaining,remaining);
   a.equal(p.tested,open.length);same(p.excluded,trust.length?['BothCopies']:[]);
   const ok=!!open.length&&!rejected.length&&!remaining.length;
   a.equal(p.adequate,ok);if(ok)accepted.push(panel);checks++
 }
 const min=groups=>groups.filter(g=>g.length===Math.min(...groups.map(p=>p.length))).map(g=>g.join('/'));
 same(subject.minimum.map(g=>g.join('/')),min(accepted));
 a.equal(subject.chosen.adequate,!!trust.length);
 a.equal(subject.status,trust.length?'conditional':'unsafe');
 a.deepEqual(subject.chosen.missed,['BothCopies']);
 a.deepEqual(subject.chosen.repairs,trust.length?[[]]:[['Master']]);
 a.deepEqual(subject.necessary,trust.length?[]:['Master']);
 a.deepEqual(subject.chosen.remaining,trust.length?[]:['BothCopies']);
 a.equal(subject.chosen.independent,false)
}
function check(input){
 const p=P.run(input),original=copy(p),d=C.run(p);a.deepEqual(p,original);
 const {atoms,facts,rules,query}=input,lits=atoms.flatMap(signed),sets=power(lits);
 const admissible=sets.filter(row=>contains(row,facts)&&rules.every(r=>row.includes(r.then)||r.if.some(h=>!row.includes(h))));
 a(admissible.length);
 const least=lits.filter(x=>admissible.every(r=>r.includes(x)));
 same(p.closure,least);
 const closed=new Set(admissible);
 const byGroup=new Map();
 for(const row of sets){
   const backed=contains(least,row),complete=closed.has(row);
   const id=backed?(complete?'Original':'Omission'):(complete?'Extra':'Mixed');
   const bits=''+Number(backed)+Number(complete)+'1';
   if(!byGroup.has(id))byGroup.set(id,{n:0,example:row,bits});
   byGroup.get(id).n++;counter[id]++;candidates++
 }
 a.equal(byGroup.get('Original').n,1);
 a.equal(d.count,sets.length);a.equal(d.groups,byGroup.size);
 a.equal(d.details.length,byGroup.size+2);a.equal(new Set(d.details.map(x=>x.id)).size,d.details.length);
 const worlds=[];
 for(const [id,{n,example,bits}] of byGroup){
   a.deepEqual(d.details.find(g=>g.id===id),{id,n,example,query,reference:query});
   worlds.push({id,bits,valid:Number(id==='Original'),faults:[]})
 }
 // Preserve every premise, change just the question. The source test
 // succeeds again if the same change is made in the master record.
 const changed=flip(query),saved=S.write(input),swap=S.write({...input,query:changed});
 a.notEqual(swap.text,saved.text);a.notEqual(swap.svg,saved.svg);
 a.deepEqual(S.readText(swap.text),{...input,query:changed});
 for(const common of [false,true]){
   const id=common?'BothCopies':'NewQuestion',reference=common?changed:query;
   const z=d.details.find(g=>g.id===id);
   a.equal(z.query,changed);a.equal(z.reference,reference);a.equal(z.n,1);same(z.example,least);
   const sourceAgreement=z.query===z.reference;
   a.equal(sourceAgreement,common);a.notEqual(z.query,query);
   worlds.push({id,valid:0,bits:'11'+Number(sourceAgreement),faults:common?['Master']:[]});
   substitutions++
 }
 view(d.open,worlds,[]);view(d.conditional,worlds,['Master']);runs++;
 return d
}
for(const k of Object.keys(P.modes))check(P.example(k));
// All subsets of the eight unary cross-atom implications. Vary the
// assertion set, query polarity and declared state independently of C.
const atoms=['A','B'],signedAtoms=atoms.flatMap(signed);
const unary=signedAtoms.flatMap(x=>signedAtoms.filter(t=>t.at(-1)!==x.at(-1)).map(t=>({if:[x],then:t})));
const factSets=power(signedAtoms);
let i=0;
for(const clauses of power(unary)){
 const rules=clauses.map((r,k)=>({id:'R'+(k+1),...r}));
 const facts=factSets[(i*11+5)%16],actual=(i%4).toString(2).padStart(2,'0');
 check({atoms,actual,facts,rules,query:signedAtoms[(i+Math.floor(i/16))%4]});i++
}
// Conjunction, repeated heads, cyclic obligations and contradictory facts.
for(const facts of power(['C','!C','A','!A','B','!B'])){
 const rules=[{id:'R1',if:['C','!B'],then:'A'},{id:'R2',if:['!A','B'],then:'C'},
              {id:'R3',if:['B','!C'],then:'A'},{id:'R4',if:['A'],then:'B'}];
 check({atoms:['C','A','B'],actual:'010',facts,rules,query:'!A'})
}
const alphabet='ABCDEFGH'.split('');
const large=check({atoms:alphabet,actual:'11111111',facts:['A'],query:'H',
 rules:Array.from({length:32},(_,j)=>({id:'R'+(j+1),if:alphabet.slice(0,1+j%8),then:alphabet[(j+1)%8]}))});
a.equal(large.count,65536);a.equal(large.groups,4);
const extreme=check({atoms:alphabet,actual:'11111111',facts:alphabet.flatMap(signed),query:'!H',rules:[]});
a.equal(extreme.count,65536);a.equal(extreme.groups,2);
a.equal(extreme.details.find(t=>t.id==='Omission').n,65535);
a.equal(counter.Original,runs);a(Object.values(counter).every(n=>n));
for(const edit of [p=>p.closure.push('!B'),p=>p.input.query='A',p=>p.opposite='B',p=>p.checked=false,p=>p.input.rules.shift(),p=>p.models.pop()]){
 const p=P.demo();edit(p);a.throws(()=>C.run(p));refused++
}
console.log('Challenge19 passed. '+runs+' proof systems, '+candidates+' candidate closures, '+checks+' validator panels, '+substitutions+' question substitutions and '+refused+' refusals.');
