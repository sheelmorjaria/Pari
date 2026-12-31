// Full frozen-plan audit across the 11 apparatus settings and 6 preference
// contexts. Reconstruct the formula lengths, measurements, comparison costs,
// admissions and decisions without calling Metric16, Glyph16 or Aim16.
'use strict';
const a=require('node:assert/strict');
const {Frame16:F,Cases16:C}=require(process.argv[2]||'./pari.js');
const fmt=x=>x.toFixed(8).replace(/0+$/,'').replace(/\.$/,'');
function text(m){
  let dist=m.period?'loop(x,'+m.period+')':'gap(x)';
  if(m.kind==='constant')dist='0';
  if(m.kind==='y')dist='gap(y)';
  if(m.kind==='cut')dist='above(gap(x),'+fmt(m.cut)+')';
  if(['plane','taxi','cylinder'].includes(m.kind))dist=(m.kind==='taxi'?'L1':'L2')+'('+dist+',gap(y))';
  return 'distance = '+dist+'\nstrength = clip('+fmt(m.a)+(m.b<0?' - ':' + ')+fmt(Math.abs(m.b))+' * distance,0,1)'
}
function forecast(m,r){
  const dx=Math.abs(r.ax-r.bx),dy=Math.abs(r.ay-r.by);
  const z=m.period?Math.abs(dx-m.period*Math.round(dx/m.period)):0;
  const d={constant:0,x:dx,y:dy,cut:+(dx>m.cut),plane:Math.hypot(dx,dy),taxi:dx+dy,
    circle:z,cylinder:Math.hypot(z,dy)}[m.kind];
  const p=m.a+m.b*d;
  return p>1?1:p<0?0:p
}
function score(c,rows){return rows.reduce((s,r)=>s+(forecast(c.model,r)-r.y)**2,0)/rows.length}
const rd=x=>Math.round(1e8*x)/1e8||0;
const avg=ls=>ls.reduce((s,v)=>s+v,0)/ls.length;
const alt=(u,v)=>u.complexity-v.complexity||parseInt(u.id.slice(1))-parseInt(v.id.slice(1));
const early=p=>p==='study'||p==='choose';
const late=csv=>csv.split('\n').filter((l,i)=>!i||!early(l.split(',')[1])).join('\n');
const sign=x=>x>0?(x>=.025?1:0):x<=-.025?-1:0;
const near=(a0,b0)=>a(Math.abs(a0-b0)<1e-13,a0+' vs '+b0);
const costs={constant:1,x:2,y:2,cut:3,plane:4,taxi:4,circle:5,cylinder:7};
const truth={constant:'M1',cut:'M2',x:'M3',y:'M4',plane:'M5',taxi:'M6',circle:'M15',cylinder:'M36',
  alias:'M3',probe:'M3',drift:'M15'};
const priority={Watch:'P4-01003',Reversal:'P4-01003',Survey:'P0-13000',Relay:'P0-01030',
  Archive:'P0-01210',Floor:'P16-01003'};
function offer(c,study,choice,ctx){
  near(score(c,study),c.study.mse);near(score(c,choice),c.choose.mse);
  let errors=0;
  for(let i=0;i<study.length;i++)for(let j=0;j<i;j++){
    errors+=+(sign(study[i].y-study[j].y)!==sign(forecast(c.model,study[i])-forecast(c.model,study[j])))
  }
  a.equal(errors,c.errors);a.equal(c.pairs,120);
  const values=choice.map(r=>rd((r.y-forecast(c.model,r))*100));
  const e=rd(100*errors/120),r=avg(values.map(Math.abs)),s=rd(costs[c.model.kind]*100/7);
  const bytes=Buffer.byteLength(text(c.model),'utf8'),b=Math.min(bytes,100);
  a.equal(c.bytes,bytes);a.equal(c.complexity,costs[c.model.kind]);
  a.deepEqual({e,r:values,s,c:b},c.offer);
  const cost={
    Watch:r+3*Math.max(0,...values),Reversal:r+3*Math.max(0,...values),Survey:e+3*r,
    Archive:r+2*s+b,Relay:r+3*b,Floor:r+3*avg(values.map(x=>Math.max(0,-x-20)))
  }[ctx];
  a.equal(rd(cost/4),c.cost)
}
function panelResults(adjudication,byID,rows){
  a.deepEqual(adjudication.panels.map(t=>t.phase),['check','repeat']);
  let pass=true;
  for(const panel of adjudication.panels){
    const held=rows.filter(r=>r.phase===panel.phase);
    const loss=score(byID.get(adjudication.id),held),control=score(byID.get('M1'),held);
    near(panel.score.mse,loss);near(panel.control.mse,control);
    const isMean=adjudication.id==='M1';
    a.equal(panel.passed,isMean||loss+1e-10<control);
    if(!(isMean?loss<=1e-10:loss+1e-10<control))pass=false
  }
  return pass
}
let n=0,m=0;
for(const g of Object.keys(truth))for(const ctx of Object.keys(priority)){
  const source=C.sample(g,ctx),x=F.run(source);
  const rows=F.parse(source.measurements),study=rows.filter(r=>r.phase==='study'),choice=rows.filter(r=>r.phase==='choose');
  const p=F.first(source);
  a.deepEqual(p.pre,x.pre);
  a(!p.complete&&!p.validity.passed&&!p.use.passed&&!p.aim.passed);
  const later=F.extend(p,late(source.measurements),late(source.preferences));
  a.deepEqual(x,later);
  const byID=new Map(x.pre.candidates.map(c=>[c.id,c]));
  a.equal(x.forms.text,text(byID.get(x.pre.selected).model));
  a.equal(x.pre.priorities.id,priority[ctx]);a.equal(x.pre.selected,truth[g]);
  for(const c of x.pre.candidates){offer(c,study,choice,ctx);m++}
  const order=c=>Math.round(score(c,choice)*1e10);
  const numeric=x.pre.candidates.slice().sort((u,v)=>order(u)-order(v)||alt(u,v));
  a.equal(numeric[0].id,x.pre.selected);
  a.deepEqual(numeric.filter(c=>order(c)===order(numeric[0])).map(c=>c.id),x.pre.ties);
  const optimized=x.pre.candidates.slice().sort((u,v)=>u.cost-v.cost||alt(u,v));
  a.equal(optimized[0].id,x.pre.unconstrained);
  const eligible=optimized.filter(c=>score(c,choice)+1e-10<score(byID.get('M1'),choice));
  a.deepEqual(eligible.map(c=>c.id),x.pre.eligible);
  a.equal(eligible[0]?.id??'M1',x.pre.preferred);
  const confirmed=panelResults(x.validity,byID,rows)&&g!=='alias';
  const recommended=panelResults(x.use,byID,rows)&&confirmed&&!['Reversal','Floor'].includes(ctx);
  a.equal(x.validity.passed,confirmed);a.equal(x.use.passed,recommended);
  // In the dial study the cheaper y-only proxy beats the mean by chance.
  // Reassigning heights independently of the dial on the last two panels
  // exposes its failure. Descriptive and contextual decisions must diverge.
  if(g==='circle'&&ctx==='Archive'){
    a.equal(x.pre.unconstrained,'M1');a.equal(x.pre.preferred,'M4');
    a(confirmed&&!recommended&&x.use.panels.every(t=>t.score.mse>t.control.mse))
  }
  if(g==='cylinder'&&ctx==='Relay')a(x.pre.preferred==='M4'&&recommended);
  n++
}
console.log('Selection16 passed. '+n+' frozen plans rebuilt on independent panels, '+m+' candidate cost and admission checks.');
