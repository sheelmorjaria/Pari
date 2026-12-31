// Integration checks. Refit and score every candidate using direct row
// arithmetic rather than the engine's sums of sufficient statistics.
'use strict';
const a=require('node:assert/strict');
const {Frame15:F,Cases15:C,Stream15:T,Search15:S,Grammar15:G,Cases14:Old}=require(process.argv[2]||'./pari.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const phases=['study','choose','check','repeat'];
let refusals=0,forecasts=0,panels=0,models=0,mutations=0;
function reject(fn){a.throws(fn);refusals++}
function q(n,d=1n){
 n=BigInt(n);d=BigInt(d);
 let i=n,j=d;
 while(j){const k=i%j;i=j;j=k}
 return [n/i,d/i]
}
const parse=s=>{const [n,d='1']=s.split('/');return q(n,d)};
const show=([n,d])=>d===1n?String(n):n+'/'+d;
const plus=([n,d],[x,y])=>q(n*y+x*d,d*y);
const mean=xs=>{const [n,d]=xs.reduce(plus,[0n,1n]);return q(n,d*BigInt(xs.length))};
const half=([n,d])=>Number(2n*n>=d);
const square=([n,d],[x,y])=>q((n*y-x*d)**2n,(d*y)**2n);
const cmp=(lhs,rhs)=>{
 if(typeof lhs==='number')return Math.sign(lhs-rhs);
 const [n,d]=parse(lhs),[x,y]=parse(rhs);
 return n*y>x*d?1:n*y<x*d?-1:0
};
const order=(a,b)=>a.map((x,i)=>cmp(x,b[i])).find(x=>x)||0;
const dominates=(a,b)=>a.every((x,i)=>cmp(x,b[i])<=0)&&a.some((x,i)=>cmp(x,b[i])<0);
function index(c,row){
 const {model,defs}=c.frame,bits={...row.v};
 for(const d of defs){
   const [a,b]=row.pairs[d.channel];
   bits[d.name]=Number(d.op==='near'?Math.abs(b-a)<=d.cut:d.op==='lt'?a<b:d.op==='gt'?a>b:a===b)
 }
 return model.axes.map(z=>bits[z.name]).join('')
}
function evaluate(c,blocks){
 const {model:m}=c.frame,table=m.values.map(parse),size=table.length;
 a.equal(size,2**m.axes.length);
 a.equal(c.bytes,Buffer.byteLength(G.write(c.frame),'utf8'));
 models++;
 const scores={};
 for(const phase of phases){
   const rows=blocks[phase],by=table.map(()=>[]),losses=[];
   const wrong=new Set();
   for(const r of rows){
     const key=index(c,r),i=parseInt(key,2),predicted=m.values[i];
     a.deepEqual(S.prediction(c,r),{key,value:predicted});
     const actual=parse(r.y);
     by[i].push(actual);losses.push(square(table[i],actual));
     if(r.y!==predicted)wrong.add(i);
     forecasts++
   }
   if(phase==='study'){
     a(by.every(v=>v.length));
     for(let i=0;i<size;i++){
       const p=mean(by[i]);
       a.equal(m.values[i],m.kind==='binary'?String(half(p)):show(p))
     }
   }
   scores[phase]={loss:rows.length?show(mean(losses)):null,count:rows.length,covered:by.filter(z=>z.length).length,smallest:Math.min(...by.map(z=>z.length)),imperfect:wrong.size};panels++
 }
 const vector=[scores.choose.loss??scores.study.loss,size,Number(m.kind!=='binary'),scores.study.loss,c.bytes];
 return {scores,vector,id:c.id}
}
const decisions={beacon:'extend',dimmer:'generalise',chance:'generalise',space:'extend',time:'extend',context:'extend',joint:'extend',twins:'ambiguous',probe:'extend',retain:'retain',shift:'quarantine',copied:'withheld',prior:'generalise'};
const results={};
for(const [id,state] of Object.entries(decisions)){
 const x=C.run(id),v=x.verdict,pool=x.discovery.candidates;
 results[id]=x;
 a.equal(v.state,state);a.equal(v.accepted,['retain','extend','generalise'].includes(state));
 a.equal(x.manifest.generation,1);a.equal(x.manifest.selected,x.winning.id);
 a.equal(x.meta.task,id==='dimmer'?'degree':'event');
 const all=pool.map(c=>evaluate(c,x.blocks));
 a.deepEqual(all.map(c=>({id:c.id,...c.scores})),x.scores);
 const ranked=[...all].sort((a,b)=>order(a.vector,b.vector));
 a.deepEqual(ranked.map(t=>t.id),x.choice.ranking);
 a.equal(ranked[0].id,x.winning.id);
 a.deepEqual(x.choice.ties,ranked.filter(t=>!order(t.vector.slice(0,4),ranked[0].vector.slice(0,4))).map(t=>t.id));
 a.deepEqual(x.choice.frontier,ranked.filter(c=>!all.some(t=>dominates(t.vector,c.vector))).map(t=>t.id));
 const constant=mean(x.blocks.study.map(r=>parse(r.y)));
 a.equal(v.mean,show(constant));
 for(const panel of v.panels){
   a.equal(panel.after.loss,ranked[0].scores[panel.phase].loss);
   const rows=x.blocks[panel.phase];
   a.equal(panel.constant.loss,show(mean(rows.map(r=>square(constant,parse(r.y))))));
   const detail=panel.detail;
   for(const [i,g] of detail.entries()){
     const matching=rows.filter(r=>parseInt(index(x.winning,r),2)===i);
     a.equal(g.forecast,x.winning.frame.model.values[i]);
     a.equal(g.n,matching.length);a.deepEqual(g.ids,matching.map(r=>r.id));
     a.equal(g.mean,g.n?show(mean(matching.map(r=>parse(r.y)))):null)
   }
 }
 const b=x.translations.validity;
 const old=x.old.frame.model,win=x.winning.frame.model;
 const errs=[];
 let same=0,kept=0;
 for(let i=0;i<win.values.length;i++){
   const y=win.values[i],earlier=old.values[Math.floor(i*old.values.length/win.values.length)];
   errs.push(square(parse(y),parse(earlier)));
   if(y===earlier)same++;
   if(half(parse(y))===half(parse(earlier)))kept++
 }
 a.equal(b.same,same);a.equal(b.decisionSame,kept);a.equal(b.mse,show(mean(errs)));
 const p=x.translations.projection;
 const projected=old.values.map((k,i)=>{
   const span=win.values.length/old.values.length;
   return String(half(mean(win.values.slice(i*span,(i+1)*span).map(parse))))
 });
 a.deepEqual(projected,p.model.values);
 a(x.translations.lift.lossless);
 for(const style of ['tree','matrix']){
   a.equal(F.compare(x,x.forms[style].svg).report.exact,true);
   a(x.forms[style].changes<=x.forms[style].initial)
 }
 a(F.verify(x));a.deepEqual(F.replay(JSON.stringify(x.snapshot)),x);
 if(v.accepted)a.deepEqual(F.publish(x).frame,x.winning.frame);
 else reject(()=>F.publish(x));
 let stage=C.run(id,0);a(!stage.verdict.accepted);reject(()=>F.publish(stage));
 for(let n=1;n<4;n++){
   const next=C.run(id,n),tail=next.csv.split('\n').slice(stage.rows.length+1).join('\n');
   const combined=F.append(stage,tail);
   a.deepEqual(combined.snapshot,next.snapshot);a.deepEqual(next.discovery,stage.discovery);
   if(n<3)a(!next.verdict.accepted);
   if(n>1)a.deepEqual(stage.choice,next.choice);
   stage=combined
 }
 // Neither later panel may select a replacement, even when the responses
 // reverse and one of the alternate models would win if it were refitted.
 for(const phase of ['check','repeat']){
   const changed=clone(x.rows);for(const r of changed)if(r.phase===phase)r.y=({'0':'1','1':'0','1/4':'3/4','3/4':'1/4'})[r.y];
   const bad=F.run(T.write(x.meta,changed),x.origin);
   a.deepEqual(bad.choice,x.choice);a.deepEqual(bad.discovery,x.discovery);
   a.deepEqual(bad.winning,x.winning);a.deepEqual(bad.forms,x.forms);
   if(x.verdict.accepted){
     a(!bad.verdict.accepted,id+' must challenge the changed '+phase+' panel');
     if(['chance','prior','dimmer'].includes(id)){
       const ref=mean(x.blocks.study.map(r=>parse(r.y)));
       const refLoss=show(mean(bad.blocks[phase].map(r=>square(ref,parse(r.y)))));
       const z=bad.verdict.panels.find(t=>t.phase===phase);
       a(cmp(z.after.loss,z.before.loss)<0);
       a(cmp(z.after.loss,refLoss)>0)
     }
   }
   mutations++
 }
}
const {beacon,dimmer,chance,twins,probe,retain,shift,copied,prior,joint}=results;
a.deepEqual(beacon.winning.frame.model.values,['0','1/4','1/4','1']);
a.equal(beacon.verdict.panels[3].after.loss,'3/32');a.equal(beacon.verdict.panels[3].before.loss,'1/4');
a.deepEqual(dimmer.winning.frame.model.values,chance.winning.frame.model.values);
a.equal(dimmer.winning.frame.model.kind,'grade');a.equal(chance.winning.frame.model.kind,'chance');
a.equal(dimmer.verdict.panels[3].after.loss,'0');a.equal(chance.verdict.panels[3].after.loss,'3/16');
reject(()=>F.compare(dimmer,chance.forms.text));
a.equal(joint.hints.length,3);
for(const hint of joint.hints){a(hint.witness);a.notEqual(...hint.witness.map(t=>t.mean))}
a(twins.choice.ambiguity);a(!probe.choice.ambiguity);a(probe.manifest.probe);
const witness=twins.choice.ambiguity.witness,additional=probe.blocks.choose.at(-1);
a.deepEqual(additional.v,witness.v);a.deepEqual(additional.pairs,witness.pairs);
a.equal(probe.manifest.probe.observed,additional.y);
a.notEqual(...probe.manifest.probe.guesses);
a.deepEqual(shift.choice,beacon.choice);a.equal(shift.verdict.panels[3].after.loss,'5/32');
a.equal(copied.verdict.shared.length,1);
a.deepEqual(F.fromReview(Old.run('hidden').snapshot),C.run('prior',0));
a.equal(prior.prior.decision,'withheld');
for(const key of ['cut','odd']){
 const historical=Old.run(key),next=F.fromReview(historical.snapshot);
 a.equal(next.rows.length,historical.rows.length);
 a.deepEqual(next.rows.map(r=>r.v),historical.verdict.readings.map(t=>t.v));
 a.equal(next.prior.decision,historical.verdict.state);
 if(key==='cut')a.equal(next.prior.binding,historical.discovery.proposal.proof.bound.text)
}
// A new generation starts with an exact copy of the preceding repeat block.
// It accepts only distinct future sources and observation IDs.
const recovery=C.recovery(),restart=F.reopen(shift);
a.deepEqual(restart,C.recovery(0));a.deepEqual(recovery.snapshot.origin,shift.snapshot);
a.deepEqual(recovery.blocks.study,shift.blocks.repeat.map(r=>({...r,phase:'study'})));
a.equal(recovery.manifest.generation,2);a.equal(recovery.prior.decision,'quarantine');
a.equal(recovery.verdict.state,'retain');a.equal(recovery.translations.transition.changed,2);
a.equal(recovery.translations.transition.decisionChanged,1);
a(F.verify(recovery));a(F.verify(shift));
const suffix=(x,y)=>y.csv.split('\n').slice(1+x.rows.length).join('\n');
reject(()=>F.append(restart,suffix(restart,recovery)));
const beaconStudy=C.run('beacon',0),beaconChoice=C.run('beacon',1);
reject(()=>F.append(beaconStudy,suffix(beaconStudy,beacon)));
reject(()=>F.append(beaconChoice,'Late,choose,Second,1,10,11,0\n'+suffix(beaconChoice,beacon)));
a.deepEqual(F.append(beaconChoice,suffix(beaconChoice,beacon)),beacon);
const step=F.append(restart,suffix(restart,C.recovery(1)));
a.deepEqual(F.append(step,suffix(step,recovery)),recovery);
reject(()=>F.reopen(C.run('joint',2)));
reject(()=>F.run(recovery.csv.replace('Later1','First'),shift.snapshot));
reject(()=>F.run(recovery.csv.replace('Future32','S8'),shift.snapshot));
reject(()=>F.run(recovery.csv.replace('S97','Fresh'),shift.snapshot));
reject(()=>F.run(recovery.csv.replace('base.Lamp','base.Power'),shift.snapshot));
const phasesLater=phases.slice(1);
let d=retain;
for(let generation=2;generation<=4;generation++){
 const start=F.reopen(d);
 const fresh=phasesLater.map((phase,j)=>[0,1].map(v=>['Id'+generation+j+v,phase,'Source'+generation+j,v,v].join(',')).join('\n'));
 d=F.append(F.append(start,fresh[0]),fresh.slice(1).join('\n'));
 a.equal(d.verdict.state,'retain');a.equal(d.manifest.generation,generation);
 a(d.translations.transition.exact);a(F.verify(d));
 if(generation>=3)reject(()=>F.append(start,fresh[0].replace('Source'+generation+'0','Second')))
}
reject(()=>F.reopen(d));
// Alter one recorded claim per replay. Changes to geometry cannot be ignored
// because the human-readable dictionary is also present.
for(const mutate of [
 z=>z.csv=z.csv.replace('S1,study,','Z1,study,'),
 z=>z.manifest.ids.choose.reverse(),z=>z.manifest.generation++,
 z=>z.discovery.candidates[0].frame.model.values.reverse(),
 z=>z.choice.winner='Missing',z=>z.choice.frontier.length=0,
 z=>z.scores[0].study.count++,z=>z.scores[0].repeat.loss='0',
 z=>z.verdict.panels[1].detail.pop(),z=>z.verdict.accepted=false,
 z=>z.forms.matrix.svg+=' ',z=>z.forms.tree.svg+=' ',z=>z.forms.text+=' ',
 z=>z.translations.validity.same++,z=>z.translations.roundtrip.mae='4',
 z=>z.hints[0].witness=null,z=>z.undeclared=true
]){
 const z=clone(beacon.snapshot);mutate(z);reject(()=>F.replay(z))
}
const altered=clone(recovery.snapshot);altered.origin.manifest.selected='other';reject(()=>F.replay(altered));
const live=clone(beacon);live.winning.frame.model.values.reverse();reject(()=>F.publish(live));
const malformed=[
 '', '   ', 'id,phase,source,event\nA,study,One,1',
 retain.csv.replace('Lamp','constructor'),retain.csv.replace('Lamp','A.B'),
 retain.csv.replace('event','quality'),retain.csv.replace('S2,','S1,'),
 retain.csv.replace('S1,study','S1,choose'),retain.csv.replace('S1,study','S1,repeat'),
 retain.csv.replace(',First,0,0',',First,0,2'),retain.csv.replace(',First,0,0',',First,2,0'),
 dimmer.csv.replace('1/4','1/3'),dimmer.csv.replace('1/4','1/0'),dimmer.csv.replace('1/4','1.01'),
 beacon.csv.replace('space.East.b','space.West.b'),beacon.csv.replace('space.East.a','space.Lamp.a'),
 beacon.csv.replace('space.East.b','time.East.b'),beacon.csv.replace(',10,4,',',100000,4,'),
 'id,phase,source,base.X,event\nA,study,S,1,0'
];
for(const bad of malformed){a.notEqual(bad,beacon.csv);a.notEqual(bad,retain.csv);a.notEqual(bad,dimmer.csv);reject(()=>F.run(bad))}
reject(()=>S.fit(beacon.meta,beacon.rows));reject(()=>S.select(beacon.discovery,beacon.blocks.check));
for(const op of [()=>F.append(beacon,'Z,study,Fresh,0,1,0,0'),()=>F.append(beacon,''),()=>F.append(beacon,'S2,repeat,More,0,1,0,0'),()=>C.run('beacon',4),()=>C.recovery(5),()=>C.run('other')])reject(op);
const partial=C.run('beacon',2),few=beacon.rows.filter(r=>r.phase!=='repeat'||r.v.Lamp===0);
const limited=F.run(T.write(beacon.meta,few));
a(!limited.verdict.accepted);a(limited.verdict.panels[3].gaps.length>0);a.deepEqual(limited.choice,partial.choice);
const repeated=retain.rows.map((r,j)=>j===retain.rows.length-1?{...r,y:'0'}:r);
a.equal(F.run(T.write(retain.meta,repeated)).verdict.state,'quarantine');
// Omitted-input control. The predictor 1/4,3/4 is better than the
// binary comparator in all cases below, but may lose to a constant.
// A one-thousandth change separates a tie and a strict failure.
function reversePanel(later,which,extraStudy=0){
 const data=['id,phase,source,base.Input,degree'];
 for(const [j,phase] of phases.entries()){
   const values=phase===which?later:['1/4','3/4'];
   for(const i of [0,1])data.push(['R'+j+i,phase,'Panel'+j,i,values[i]].join(','));
   if(phase==='study')for(let i=0;i<extraStudy;i++)data.push('Plus'+i+',study,Panel0,0,1/4')
 }
 return F.run(data.join('\n'))
}
for(const phase of ['check','repeat']){
 const tie=reversePanel(['3/8','5/8'],phase),worse=reversePanel(['0.376','0.624'],phase);
 a(tie.verdict.accepted);a(!worse.verdict.accepted);
 a.deepEqual(tie.choice,worse.choice);
 a.equal(tie.verdict.panels.find(t=>t.phase===phase).after.loss,'1/64');
 // Two additional low observations move the control reference from 1/2
 // to 3/8. Refitting that reference on the later panel would be leakage.
 const values=['0.200','0.460'],balanced=reversePanel(values,phase),unequal=reversePanel(values,phase,2);
 a.deepEqual(balanced.winning.frame,unequal.winning.frame);
 a(balanced.verdict.accepted);a(!unequal.verdict.accepted);
}
// Independently specified data, including a grade coupled to an added
// context axis and an event likelihood with a non-terminating decimal.
const graded=['id,phase,source,base.Ready,context.Pair.a,context.Pair.b,degree'];
const event=['id,phase,source,base.Gate,event'];
for(const [j,phase] of phases.entries())for(const x of [0,1]){
 for(const same of [0,1])graded.push(['T'+j+x+same,phase,'S'+j,x,'A',same?'A':'B',(1+2*x+same)+'/5'].join(','));
 for(let r=0;r<7;r++)event.push(['U'+j+x+r,phase,'Trial'+j,x,+((r+j)%7<(x?5:1))].join(','))
}
const g=F.run(graded.join('\n')),u=F.run(event.join('\n'));
a.equal(g.verdict.state,'extend');a.equal(g.winning.frame.model.kind,'grade');
a.deepEqual(g.winning.frame.model.values,['1/5','2/5','3/5','4/5']);
a.equal(g.verdict.panels[2].after.loss,'0');a.equal(g.translations.roundtrip.mse,'1/10');
a.equal(u.verdict.state,'generalise');a.equal(u.winning.frame.model.kind,'chance');
a.deepEqual(u.winning.frame.model.values,['1/7','5/7']);
a.equal(u.verdict.panels[3].after.loss,'8/49');a.equal(u.translations.roundtrip.mse,'5/98');
for(const x of [g,u]){
 a(F.verify(x));a.deepEqual(G.fromSVG(x.forms.tree.svg).frame,x.winning.frame);
 a.deepEqual(G.fromSVG(x.forms.matrix.svg).frame,x.winning.frame)
}
// An exact 512-record bound and a nontrivial decimal-to-fraction conversion.
const full=['id,phase,source,base.Input,degree'];
for(const [j,phase] of phases.entries())for(let i=0;i<128;i++)full.push(['E'+j+'r'+i,phase,'P'+j,i%2,i%2?'0.999':'0.001'].join(','));
const maximum=F.run(full.join('\n'));
a.equal(maximum.rows.length,512);a.deepEqual(maximum.winning.frame.model.values,['1/1000','999/1000']);
a.equal(maximum.verdict.state,'generalise');a(F.verify(maximum));
reject(()=>F.run(full.join('\n')+'\nExtra,repeat,P3,1,0'));
console.log('Integrated framework review verified '+models+' candidates, '+forecasts+' direct predictions, '+panels+' exact panel scores, '+mutations+' later reversals and '+refusals+' rejections.');
console.log('Replayed thirteen simulated tasks and a recovery. Semantic and geometric readings, Pareto ranking, ambiguity, loss, provenance, four-generation isolation and 512-observation boundary passed.');
