'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const engine=path.resolve(__dirname,process.argv[2]||'pari.js');
const {Frame16:F,Coin16:N,Glyph16:G,Metric16:M,Aim16:A,Roles16:R}=require(engine);
const root=path.resolve(__dirname,process.argv[3]||'../primitives'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const list=read('decisions.csv').trim().split('\n').slice(1);a.equal(list.length,19);
const cases={};
for(const row of list){
 const [id,k,q,t]=row.split(','),d=F.replay(read(id+'.primitives.json')),c=d.pre.candidates[0];cases[id]=d;
 a.equal(d.input.measurements,read(id+'.measurements.csv'));a.equal(d.input.preferences,read(id+'.preferences.csv'));a.deepEqual(d.input.receipts,JSON.parse(read(id+'.receipts.json')));
 a.equal(F.csv(M.sample(k)),d.input.measurements);a.equal(A.sample(q),d.input.preferences);a.deepEqual(R.example(t),d.input.receipts);
 a.equal([id,k,q,t,d.pre.selected,d.pre.preferred,d.validity.passed,d.aim.passed,d.use.passed,d.roles.status,d.coin.word,d.usage.saving,d.usage.adopt].join(','),row);
 a.deepEqual(N.readWord(read(id+'.distance.txt')),d.coin);a.deepEqual(N.readSVG(read(id+'.distance.svg')),d.coin);
 for(const f of ['strength.txt','strength.svg','wording.txt'])a.deepEqual(F.read(read(id+'.'+f)),c.model);
 a.deepEqual(F.read(d.usage.wording),c.model);a.equal(read(id+'.wording.txt'),d.usage.send);
 a.equal(d.usage.saving,Buffer.byteLength(d.forms.text)-Buffer.byteLength(d.usage.wording));
 a.equal(d.usage.adopt,d.validity.passed&&d.usage.saving>0);
 a(R.verify(d.roles));a.deepEqual(G.readGeometry(d.forms.svg),c.model)
}
const draft=F.replay(read('frozen.primitives.json')),lateM=read('later.measurements.csv'),lateP=read('later.preferences.csv');
a.deepEqual(F.extend(draft,lateM,lateP),cases.circle);
a(!draft.complete&&!draft.validity.passed&&!draft.aim.passed&&!draft.use.passed);
a.equal(cases.circle.usage.adopt,false);a.equal(cases.cylinder.usage.saving,7);a(cases.cylinder.usage.adopt);
a(!cases.alias.usage.adopt&&cases.alias.usage.saving>0);
a(cases.shift.validity.passed&&!cases.shift.aim.passed&&!cases.shift.use.passed);
a(cases.archive.validity.passed&&cases.archive.aim.passed&&!cases.archive.use.passed);
a(cases.relay.use.passed&&cases.relay.pre.selected!==cases.relay.pre.preferred);
a.equal(cases.circle.roles.translations[0].status,'abstain');a.equal(cases.relay.roles.translations[1].status,'exact');
const proposals=cases.criteria.aim;
a(proposals.probe&&proposals.probe.firstChoice!==proposals.probe.secondChoice);
for(const [i,k] of ['firstChoice','secondChoice'].entries())a.equal(A.decision(proposals.ranked[i],proposals.probe),proposals.probe[k]);
a.deepEqual(F.first(cases.criteria.input).aim.probe,proposals.probe);
a(!Object.hasOwn(proposals.probe,'prefer'));
let n=0;
function reject(f){a.throws(f);n++}
for(const mutate of [
 x=>x.pre.candidates.reverse(),x=>x.pre.priorities.weights.reverse(),x=>x.aim.panels[3].hit=0,x=>x.roles.status='abstain',
 x=>x.forms.text+='!',x=>x.coin.word='nono',x=>x.usage.adopt=true,x=>x.input.measurements=x.input.measurements.replace(',0.84\n',',0.22\n'),
 x=>x.pre.selected='M16',x=>x.scope[0].measured=99,x=>x.validity.passed=false,x=>x.input.receipts.goals[0]='timeline',x=>x.extra=5
]){
 const bad=JSON.parse(JSON.stringify(cases.circle));mutate(bad);reject(()=>F.replay(bad))
}
reject(()=>F.extend(draft,lateM,lateP.replace('D129,check','D129,study')));
reject(()=>F.extend(draft,lateM.replace('PairR33','PairR01'),lateP));
reject(()=>F.extend(draft,lateM.replace('R33,','R01,'),lateP));reject(()=>F.extend(cases.circle,lateM,lateP));
reject(()=>F.read(cases.cylinder.usage.send.replace('loru','lora')));
for(const v of ['1.00000001','-0.1','NaN','5e-1','1/4','Infinity','<script>',''])
 reject(()=>F.parse(cases.circle.input.measurements.replace(',0.84\n',','+v+'\n')));
const code=fs.readFileSync(engine,'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(code));
console.log('Bundle16 passed. '+list.length+' replayed investigations, both form pairs, operational word choice, frozen-panel append and '+n+' rejection checks.');
