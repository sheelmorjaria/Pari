'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const engine=path.resolve(__dirname,process.argv[2]||'pari.js');
const {Understand20:K,Mechanism20:M,Proof19:P,Limit19:L,Sign20:G,Criteria20:C,Transfer20:T}=require(engine);
const root=path.resolve(__dirname,process.argv[3]||'../understanding'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),json=f=>JSON.parse(read(f));
const lines=read('decisions.csv').trim().split('\n').slice(1);a.equal(lines.length,20);
const cases={};let proofs=0,forms=0;
for(const line of lines){
 const [id]=line.split(','),d=K.replay(read(id+'.understanding.json')),{input,history,fit:f,pair,active,study:{report:r}}=d;
 a(!Object.hasOwn(cases,id));cases[id]=d;
 a.deepEqual(input,json(id+'.input.json'));a(M.verify(f));a(C.verify(r));
 a.equal([id,input.pair.join(' '),active??'none',f.n,f.yes,f.no,f.answer??f.status,pair.ordinary.length,pair.forced.length,pair.patch.length,history.length,r.plan.n,r.check?.n??0,r.plan.sets.length,r.plan.keys.length].join(','),line);
 if(!f.n){a.equal(d.forms,null);a.equal(active,null);a.equal(d.transfer,null);a.equal(d.recovery,null);continue}
 const lead=d.agents.find(x=>x.id===active).model;
 for(const [suffix,model] of [['',lead],['.translated',d.transfer.target]]){
   const text=read(id+suffix+'.circuit.txt'),svg=read(id+suffix+'.circuit.svg');
   a.deepEqual(G.write(model),{text,svg});a.deepEqual(K.read(text),model);a.deepEqual(K.read(svg),model);
   a.deepEqual(G.readGeometry(svg,model.names),model);forms++
 }
 a.deepEqual(d.forms,G.write(lead));
 a.deepEqual(T.translate(d.transfer.target,d.transfer.inverse,lead.names),lead);
 a(d.transfer.rows.every(t=>t.ok));a(d.transfer.infer.full.includes(input.encoding));
 a.equal(d.recovery.remaining,0);a.deepEqual(d.recovery.model,d.agents.find(t=>t.id==='Compact').model);
 for(const q of d.agents){
   if(!q.model){a.equal(q.proof,null);a.equal(q.explanation,null);continue}
   const earlier=L.replay(read(id+'.'+q.id+'.limits.json'));
   a(P.verify(q.proof));a.deepEqual(earlier.proof,q.proof);
   a.equal(q.proof.derived,!!q.v.y);a.equal(q.proof.refuted,!q.v.y);a.equal(q.proof.n,1);
   a.equal(q.explanation.y,q.v.y);a.equal(q.explanation.m,q.v.m);
   proofs++
 }
}
a.equal(forms,38);a.equal(proofs,57);
const {relay,compiled,scout,recall,conflict,sparse,empty,resolved,history,revised,recoded,frozen,external,collision,stable,shifted,repeat,rewire}=cases;
a.equal(relay.fit.n,16);a.equal(relay.fit.yes,8);a.equal(relay.pair.ordinary.length,0);a.equal(relay.pair.forced.length,4);
a.equal(relay.fit.probe.opposed,64);a.equal(relay.fit.identify[0].length,4);
a.equal(compiled.pair.patch.length,32);a.equal(compiled.pair.forced.length,0);a.equal(compiled.pair.ordinary.length,0);
a.equal(scout.agents.find(t=>t.id==='Scout').v.contested,true);a.equal(recall.agents[0].v.route,'recall');
a.equal(sparse.fit.n,64);a.equal(empty.fit.n,4096);a.equal(resolved.fit.n,1);a.equal(conflict.fit.status,'conflict');
a.deepEqual(K.proof19(relay,'Compact'),json('relay.Compact.limits.json'));
for(const change of [history,revised]){
 const t=change.history[0];
 a.deepEqual(K.observe(relay,t.obs),change);a(t.first);a.equal(t.before,16);a.equal(t.after,8);
 a.deepEqual(t.results.map(v=>v.y),relay.agents.map(v=>v.v.y));
 a(t.results.every(v=>v.after===t.obs.y));
 a.deepEqual(K.change(change,{initial:relay.input.initial}),relay)
}
a.equal(history.history[0].results[1].verdict,'wrong');a.equal(revised.history[0].results[1].verdict,'right');
a.equal(history.fit.answer,0);a.equal(revised.fit.answer,1);
a.deepEqual(K.change(K.change(relay,{pair:['Compact','Direct']}),{encoding:31}),recoded);
const natural=K.fromSign(relay,compiled.forms.text),full=K.fromSign(relay,compiled.forms.svg,true);
a.equal(natural.fit.n,16);a.equal(full.fit.n,1);a.deepEqual(natural.fit.models,relay.fit.models);a.deepEqual(full.fit.models[0],K.read(compiled.forms.text));
const checkRows=json('check-rows.json'),extra=json('external-check-rows.json'),externalFrozen=cases['external-frozen'];
a.deepEqual(K.freeze(relay),frozen);a.deepEqual(K.append(frozen),relay);a.deepEqual(K.append(frozen,checkRows).study.report,relay.study.report);
a.deepEqual(K.freeze(external),externalFrozen);a.deepEqual(K.append(externalFrozen,extra),external);
a.deepEqual(external.study.report.input,json('external-criteria.json'));a(!external.study.report.check.sets[0].passed);
a.deepEqual(relay.study.report.plan,stable.study.report.plan);a.deepEqual(relay.study.report.plan,shifted.study.report.plan);
a.deepEqual(relay.study.report.check.sets.map(s=>s.failures.length),[18,24]);a.equal(relay.study.report.check.keys[0].wrong.length,48);
a.equal(relay.study.report.check.collisions.length,6);a(stable.study.report.check.keys[0].passed);a(!shifted.study.report.check.keys[0].passed);
a(!repeat.study.report.plan.controlled);a.equal(rewire.study.report.plan.keys.length,2);a.equal(collision.study.report.plan.keys.length,0);
let rejected=0;function deny(f){a.throws(f);rejected++}
for(const edit of [q=>q.fit.models=[],q=>q.fit.yes++,q=>q.input.observations[0].y=1,q=>q.history[0].results[1].verdict='right',q=>q.history.pop(),q=>q.agents[1].proof.derived=true,
 q=>q.agents[1].v.y=1,q=>q.input.encoding=23,q=>q.forms.svg+=' ',q=>q.forms.text+=' ',q=>q.transfer.rows.pop(),q=>q.recovery.patch++,q=>q.robust=null,
 q=>q.study.report.plan.keys=[],q=>q.study.report.check.sets=[],q=>q.study.traces.pop(),q=>q.extra=0]){
 const b=JSON.parse(JSON.stringify(history));edit(b);deny(()=>K.replay(b))
}
deny(()=>K.change(relay,{pair:['Scout','Scout']}));deny(()=>K.change(relay,{pair:['Scout','Unknown']}));deny(()=>K.change(relay,{encoding:32}));
deny(()=>K.change(relay,{initial:relay.input.initial,encoding:0}));deny(()=>K.change(relay,{query:{ab:'00'}}));
deny(()=>K.observe(history,history.history[0].obs));deny(()=>K.run({...relay.input,observations:Array(17).fill(history.history[0].obs)}));
deny(()=>K.proof19(relay,'Compiled'));deny(()=>K.proof19(conflict,'Compact'));deny(()=>K.append(relay));deny(()=>K.append(externalFrozen));
deny(()=>K.append(frozen,[]));deny(()=>K.append(frozen,[{...checkRows[0],source:relay.study.report.input.rows[0].source}]));
deny(()=>K.read('<svg/>'));deny(()=>K.read(relay.forms.text+'!'));deny(()=>K.fromSign(relay,relay.forms.svg,1));
const code=fs.readFileSync(engine,'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(code));
console.log('Understanding bundle passed. '+lines.length+' replayed investigations, '+forms+' paired circuit forms, '+proofs+' proof exports, evidence updates, generated and external freeze and append, recoding and '+rejected+' refusals.');
