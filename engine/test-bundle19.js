'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const engine=path.resolve(__dirname,process.argv[2]||'pari.js');
const {Limit19:K,Proof19:P,Sign19:G,Audit19:A,Scope19:S,Reflect19:R,Diagonal19:D,Foundation18:F}=require(engine);
const root=path.resolve(__dirname,process.argv[3]||'../limits'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const lines=read('decisions.csv').trim().split('\n').slice(1);a.equal(lines.length,35);
const cases={};
for(const line of lines){
 const [id]=line.split(','),d=K.replay(read(id+'.limits.json')),{proof:q,input,forms,language:s,audit,reflection,diagonal}=d;cases[id]=d;
 a.deepEqual(input,JSON.parse(read(id+'.input.json')));a(P.verify(q));a(A.verify(audit));a(S.verify(s));a(R.verify(reflection));
 a.equal(read(id+'.theory.txt'),forms.text);a.equal(read(id+'.theory.svg'),forms.svg);
 const r=G.readGeometry(forms.svg);a.deepEqual(K.read(forms.svg),r);a.deepEqual(K.read(forms.text),r);a.deepEqual(r,q.input);
 a.equal([id,q.actualTruth??'invalid',q.derived,q.n,q.yes,q.status,q.meta.status,audit.status,reflection.status,diagonal.status,s.state,s.expressible??'conflict',d.history.length].join(','),line)
}
a.deepEqual(cases.cases.proof.missed,['B']);a.equal(cases.cases.proof.meta.depth,1);a.equal(cases.deep.proof.meta.depth,2);
a.equal(cases.limited.proof.meta.status,'limited');a.equal(cases.independent.proof.unprovableTruth,true);a(cases.independent.proof.independent);
a.deepEqual(cases['both-copies'].challenge.open.necessary,['Master']);a(!cases['both-copies'].language.expressible);
a(cases['review-chain'].language.expressible);a.equal(cases['review-chain'].reflection.level,3);a.equal(cases['review-chain'].reflection.local,null);
a(cases['hidden-atom'].language.expressible);a.equal(cases['hidden-atom'].language.state,'ignorance');
a.equal(cases['language-weighted'].language.probability.fraction,'1/4');a.equal(cases['review-excluded'].reflection.forced,1);
let z=cases['both-copies'];for(const step of cases['review-chain'].input.steps.slice(1))z=K.advance(z,step);a.deepEqual(z,cases['review-chain']);
a.deepEqual(K.from18(cases.cases,F.run(F.sample())),cases.earlier);
let tests=0;
for(const self of [false,true])for(const total of [false,true])for(const loop of [false,true]){
 const x=D.run({self,total,loop});a.equal(x.status,self&&total&&loop?'impossible':'unresolved');
 a.deepEqual(x.withdraw,x.counter?['self','total','loop']:[]);
 a.equal(x.policies.length,loop?4:1);
 for(const r of x.policies){
   const answers=total?['halt','loop']:['halt','loop','?'];
   a.deepEqual(r.tests.map(t=>t.answer),answers);
   a.equal(r.refuted,self&&total&&r.onHalt==='loop'&&r.onLoop==='halt');
   for(const t of r.tests){a.equal(t.result,t.answer==='?'?'halt':t.answer==='loop'?r.onLoop:r.onHalt);a.equal(t.compatible,t.answer==='?'||t.result===t.answer);tests++}
 }
}
let rejected=0;
function deny(fn){a.throws(fn);rejected++}
for(const edit of [t=>t.proof.derived=false,t=>t.proof.models=[],t=>t.audit.status='adequate',t=>t.reflection.n++,t=>t.language.definitions=[],
 t=>t.history.pop(),t=>t.input.steps.pop(),t=>t.forms.text+='!',t=>t.diagonal.status='unresolved',t=>t.challenge.open.necessary=[],
 t=>t.input.proof.actual='00',t=>t.forms.svg+=' ',t=>t.input.steps.reverse(),t=>t.extra=0,t=>t.input.audit.bad=true]){
 const v=JSON.parse(JSON.stringify(z));edit(v);deny(()=>K.replay(v))
}
deny(()=>K.advance(z,{op:'extend',value:['Light']}));deny(()=>K.advance(z,{op:'resolve',id:'Peer1',value:1}));
deny(()=>K.advance(z,{op:'select',value:[]}));deny(()=>K.advance(z,{op:'trust',value:['Other']}));
deny(()=>K.advance(z,{op:'lift',source:'magic'}));deny(()=>K.read('<svg/>'));deny(()=>K.read(z.forms.text+'!'));
deny(()=>K.revise(z,{proof:P.example(),audit:A.example()}));deny(()=>D.run({self:false,total:1,loop:true}));
deny(()=>K.run({...z.input,steps:Array(25).fill({op:'challenge'})}));deny(()=>K.replay('{}'));
const code=fs.readFileSync(engine,'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(code));
console.log('Limits bundle passed. '+lines.length+' replayed investigations, both forms, three linked evidence sources, six-step history, eight decision contracts, '+tests+' answer checks and '+rejected+' refusals.');
