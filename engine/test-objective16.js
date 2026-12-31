// Audit of preference discovery. Rebuild the entire family from a separate
// enumeration of quarter weights. A candidate earns a point for a strict
// correct decision only. The two reported costs determine that decision.
'use strict';
const a=require('node:assert/strict');
const {Aim16:A}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const phases=['study','choose','check','repeat'];
const part=(r,p)=>r.filter(x=>x.phase===p);
const early=r=>r.phase==='study'||r.phase==='choose';
const reverse=t=>t==='L'?'R':t==='R'?'L':'tie';
let audits=0,rules=0,judgments=0,rejected=0;
function deny(f){a.throws(f);rejected++}
const features=[null];
for(const reduce of ['max','mean'])for(const sign of ['abs','shortfall','excess'])for(const floor of [0,20,40]){
  if(reduce==='mean'&&sign==='abs'&&!floor)continue;
  features.push({sign,reduce,floor})
}
const family=[];
for(let i=0;i<features.length;i++)for(let w=0;w<=4;w++)for(let x=0;x<=4; x++)for(let y=0;y<=4;y++)for(let z=0;z<=4;z++){
  const h=4-w-x-y-z;
  if(h<0||(!i)!==(!h))continue;
  const weights=[w,x,y,z,h],f=features[i];
  family.push({id:'P'+i+'-'+weights.join(''),idx:i,weights,feature:f,
    parts:5-weights.filter(t=>!t).length+(i?1+Number(f.floor>0):0)})
}
a.equal(family.filter(r=>!r.idx).length,35);a.equal(family.length,630);
function refExtra(f,rs){
  if(!f)return 0;
  let total=0,peak=0;
  for(const x of rs){
    const d=f.sign==='abs'?Math.abs(x):f.sign==='shortfall'?x:-x;
    if(d>f.floor){const v=d-f.floor;total+=v;if(v>peak)peak=v}
  }
  return f.reduce==='max'?peak:total/rs.length
}
function refVector(o){
  let abs=0;
  for(const r of o.r)abs+=r<0?-r:r;
  return [o.e,abs/o.r.length,o.s,o.c]
}
function refCost(q,o){
  const [e,r,s,c]=refVector(o),v=refExtra(q.feature,o.r),w=q.weights;
  return Math.round((w[0]*e+w[1]*r+w[2]*s+w[3]*c+w[4]*v)/4*100000000)/100000000
}
const compare=(l,r)=>l<r?'L':l>r?'R':'tie';
function audit(csv){
  const rows=A.parse(csv),run=A.run(csv),learn=rows.filter(early);
  audits++;
  a.deepEqual(A.parse(A.csv(rows)),rows);
  const onStudy=part(rows,'study'),onChoice=part(rows,'choose');
  const fitted=A.fit(onStudy,onChoice);
  a.deepEqual(fitted.ranked,run.ranked);a.deepEqual(fitted.winner,run.winner);a.deepEqual(fitted.base,run.base);
  a.equal(fitted.ranked.length,630);
  const published=new Map(fitted.ranked.map(t=>[t.id,t]));
  const independentlyRanked=family.map(q=>{
    const found=published.get(q.id);a(found,q.id);
    a.equal(found.idx,q.idx);a.equal(found.parts,q.parts);a.deepEqual(found.weights,q.weights);
    for(const k of ['sign','reduce','floor'])a.equal(found.feature?.[k],q.feature?.[k]);
    if(q.feature)a(found.feature.formula.includes(q.feature.sign));
    let study=0,choose=0;
    for(const row of learn){
      const l=refCost(q,row.left),r=refCost(q,row.right);
      const d=compare(l,r);
      a.equal(l,A.score(found,row.left));a.equal(r,A.score(found,row.right));
      a.equal(A.decision(found,row),d);
      if(d===row.prefer)row.phase==='study'?study++:choose++;
      judgments++
    }
    a.equal(found.study,study,q.id+' study');a.equal(found.choose,choose,q.id+' choice');rules++;
    return {...q,study,choose}
  });
  const rank=(u,v)=>v.study-u.study||v.choose-u.choose||u.parts-v.parts;
  independentlyRanked.sort((u,v)=>rank(u,v)||(u.id<v.id?-1:u.id>v.id?1:0));
  a.deepEqual(run.ranked.map(t=>t.id),independentlyRanked.map(t=>t.id));
  const first=independentlyRanked[0],base=independentlyRanked.find(t=>!t.feature);
  a.equal(run.winner.id,first.id);a.equal(run.base.id,base.id);
  a.deepEqual(run.ties,independentlyRanked.filter(t=>!rank(t,first)).map(t=>t.id));
  a.equal(run.decisions.length,rows.length);
  const results={};
  for(const [i,row] of rows.entries()){
    const left=refCost(first,row.left),right=refCost(first,row.right);
    const predicted=compare(left,right),b=compare(refCost(base,row.left),refCost(base,row.right));
    const tally=results[row.phase]??={phase:row.phase,n:0,base:0,hit:0};
    tally.n++;tally.hit+=+(predicted===row.prefer);tally.base+=+(b===row.prefer);
    const d=run.decisions[i];
    for(const [k,v] of Object.entries({id:row.id,phase:row.phase,preferred:row.prefer,predicted,base:b,left,right}))a.equal(d[k],v)
  }
  a.deepEqual(run.panels,phases.filter(k=>results[k]).map(k=>results[k]));
  const ok=run.panels.length===4&&run.ties.length===1&&run.panels.every(p=>5*p.hit>=4*p.n)&&
    (!first.idx||['check','repeat'].every(k=>results[k].hit-results[k].base>=2));
  a.equal(run.passed,ok);a.equal(run.reasons.length===0,ok);
  if(run.witness){
    const r=run.witness;
    a.deepEqual(refVector(r.left),refVector(r.right));a.equal(r.phase,'study');
    a.equal(compare(refCost(first,r.left),refCost(first,r.right)),r.prefer);
    a.equal(compare(refCost(base,r.left),refCost(base,r.right)),'tie')
  }
  return run
}
const expected={Survey:'P0-13000',Relay:'P0-01030',Archive:'P0-01210',Watch:'P4-01003',Floor:'P16-01003',Reversal:'P4-01003'};
for(const [context,id] of Object.entries(expected)){
  const csv=A.sample(context),full=audit(csv),rows=A.parse(csv);
  a.equal(full.winner.id,id);a.equal(full.passed,!['Floor','Reversal'].includes(context));
  if(context==='Watch'){
    a(full.witness);
    a.deepEqual(full.panels.map(t=>t.hit),[80,48,32,32]);
    a.deepEqual(full.panels.map(t=>t.base),[41,21,17,16])
  }
  if(context==='Floor'){
    a.deepEqual(full.ties,['P16-01003','P17-01003']);a(full.panels.every(p=>p.hit===p.n));
  }
  if(context==='Reversal')a(full.panels[3].hit<full.panels[3].base);
  const plan=A.run(A.csv(rows.filter(early)));
  a.equal(plan.passed,false);a.deepEqual(plan.ranked,full.ranked);a.deepEqual(plan.panels,full.panels.slice(0,2));
  const changed=rows.map(r=>early(r)?r:{...r,prefer:reverse(r.prefer)});
  const flipped=A.run(A.csv(changed));a.deepEqual(flipped.ranked,plan.ranked);a.equal(flipped.passed,false);
  const swapped=rows.map(t=>({...t,left:t.right,right:t.left,prefer:reverse(t.prefer)})).reverse();
  const inverted=A.run(A.csv(swapped));a.deepEqual(inverted.ranked,full.ranked);
  a.deepEqual(inverted.panels,full.panels);a.equal(inverted.passed,full.passed);
  for(const [i,r] of inverted.decisions.entries())a.equal(r.predicted,reverse(full.decisions[rows.length-i-1].predicted))
}
// Perfect held-out decisions are insufficient if the extra criterion adds
// only one win. Compare the same plan with two wins, exactly at the floor.
const watch=A.parse(A.sample('Watch'));
function wins(n){
  let j=0;
  const rows=watch.map(r=>{
    if(r.phase!=='check')return r;
    const left={e:j,s:0,c:0,r:[-80]},right={e:j,s:0,c:0,r:[90]};
    if(j++<n)right.r=[80];
    return {...r,left,right,prefer:'L'}
  });
  const v=A.run(A.csv(rows)),p=v.panels[2];
  a.equal(p.hit,p.n);a.equal(p.hit-p.base,n);
  return v
}
a.equal(wins(1).passed,false);a.equal(wins(2).passed,true);
// A 4/5 boundary is inclusive on every panel, without averaging phases.
for(const correct of [7,8]){
  const rows=A.parse(A.sample('Survey')).filter(r=>r.phase!=='repeat');
  for(let i=0;i<10;i++)rows.push({id:'X'+i,source:'Y'+i,context:'Survey',phase:'repeat',
    left:{e:i,c:0,s:0,r:[0]},right:{e:i+1,c:0,s:0,r:[0]},prefer:i<correct?'L':'R'});
  a.equal(A.run(A.csv(rows)).passed,correct===8)
}
// Numeric edge case. A tie must be replayable from the costs as displayed.
// Include near-zero residuals to check round trips through decimal CSV.
const tiny=[];
for(const phase of phases)for(let i=1;i<=8;i++){
  const k=tiny.length+1;
  tiny.push({phase,id:'T'+k,source:'U'+k,context:'Small',
    left:{e:i/1e8,s:k,c:0,r:[0]},right:{e:2*i/1e8,s:k,c:0,r:[0]},prefer:'L'})
}
tiny[7].left.r=[-1e-8];
const edge=audit(A.csv(tiny));
a.deepEqual(A.parse(A.csv(tiny)),tiny);
const survey=edge.ranked.find(r=>r.id==='P0-13000');
a.equal(A.decision(survey,tiny[0]),'L');a.equal(A.decision(survey,tiny[1]),'tie');
// The search does not retain mutable references to weights or templates.
const study=part(watch,'study'),choose=part(watch,'choose');
const edits=A.fit(study,choose);edits.winner.weights[0]=100;
for(const c of edits.ranked){c.weights.length=0;if(c.feature)c.feature.floor=999}
a.equal(A.fit(study,choose).winner.id,'P4-01003');
let reads=0;
const secret={phase:'check',get prefer(){reads++;throw Error('held out')}};
deny(()=>A.fit(study,[...choose,secret]));deny(()=>A.fit([secret],choose));a.equal(reads,0);
deny(()=>A.fit([],choose));deny(()=>A.fit(study,[]));deny(()=>A.sample('Invented'));
const file=A.sample('Watch'),lines=file.split('\n');
function change(fn){const copy=lines.slice(),row=copy[1].split(',');fn(row,copy);copy[1]=row.join(',');deny(()=>A.parse(copy.join('\n')))}
for(const [index,value] of [[0,'1id'],[0,'A'.repeat(41)],[1,'future'],[2,'a b'],[3,'Other'],[4,'100.00000001'],[5,'-1'],[6,'00'],[7,''],[7,'1||3'],[7,'1|2|3'],[8,'01'],[9,'1e-8'],[10,'NaN'],[11,'1|2|3|4|-101'],[12,'tie']]){
  change(row=>{row[index]=value})
}
change((row,file)=>{row[0]=file[2].split(',')[0]});
change((row,file)=>{row[2]=file.at(-1).split(',')[2]});
change(row=>{row.push('extra')});
change(row=>{row[7]=row[11]=Array(513).fill(1).join('|')});
change(row=>{row.splice(8,4,...row.slice(4,8));row[11]=row[7].split('|').reverse().join('|')});
change((row,file)=>{
  const b=file.at(-1).split(',');
  row.splice(4,8,...b.slice(8,12),...b.slice(4,8));row[7]=row[7].split('|').reverse().join('|')
});
deny(()=>A.parse(file.replace('prefer','decision')));
deny(()=>A.parse(A.csv(watch.filter(r=>r.phase!=='repeat'))));
deny(()=>A.parse(A.csv(watch.filter((r,i)=>i<7||r.phase!=='study'))));
deny(()=>A.parse(''));deny(()=>A.parse('Z'.repeat(600001)));
const large=copy(watch.slice(0,1))[0];
large.left.r=Array(512).fill(-100);large.right.r=Array(512).fill(100);
a.equal(A.parse(A.csv([large,...watch.slice(1)]))[0].left.r.length,512);
console.log('Aim16 passed. '+audits+' audits, '+rules+' independently ranked rules, '+judgments+' decisions, '+rejected+' rejections.');
