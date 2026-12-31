'use strict';
// Run with node test-verify9.js [./path/to/pari.js]. All data are synthetic.
const a=require('node:assert/strict');
const {Verify:V,Recheck:R,Hybrid:H,Ensemble:E}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const outcomes=d=>d.runs.map(r=>r.checks.map(c=>c.status));
const probs=d=>d.runs.map(r=>r.queries.map(q=>q.p));
const decision=d=>d.runs.map(r=>r.decisions[0].answer);
const tag=(d,id)=>d.runs[0].checks.find(c=>c.id===id);
let roundTrips=0,mutations=0;
function round(d,status){
  a.equal(d.status,status);
  a.equal(d.ok,status==='pass');
  const report=V.report(d),restored=V.decode(copy(d.packet));
  a.deepEqual(restored.packet,d.packet);
  a.equal(restored.text,d.text);
  a.deepEqual(V.report(restored),report);
  a.equal(V.replay(report),true);
  a.equal(V.replay(JSON.stringify(report)),true);
  roundTrips++;
  return d
}
const check=(source,status='pass')=>round(V.parse(source),status);

// Derive the reference frequencies directly, without either formula evaluator.
// The four input assignments 00, 01, 10, 11 have weights 6, 3, 2, 1 out of 12.
const terms=['(!A & !B)','(!A & B)','(A & !B)','(A & B)'];
const freq=[6,3,2,1];
function ratio(n,d){
  let x=n,y=d;
  while(y)[x,y]=[y,x%y];
  return d===x?String(n/x):(n/x)+'/'+(d/x)
}
for(let mask=0;mask<16;mask++){
  const truth=terms.map((_,i)=>!!(mask&(1<<i)));
  const f=terms.filter((_,i)=>truth[i]).join(' | ')||'A & !A';
  const total=freq.reduce((s,w,i)=>s+(truth[i]?w:0),0);
  const withA=2*Number(truth[2])+Number(truth[3]);
  const src=['lab Grid','agent Jan','coin A .25','coin B 1/3','cause Result '+f,
    'ask Probability Result','ask Conditional Result given A','validate AllCases',
    'equivalent Mechanism Result == '+f,'invariant Universal Result','possible Exists Result',
    'expect Marginal Probability eq '+ratio(total,12),'expect Filtered Conditional eq '+ratio(withA,3),
    'justify Recompute Conditional'].join('\n');
  const d=V.parse(src),r=d.runs[0];
  a.equal(r.all.length,4);
  for(const row of r.all){
    const index=2*Number(row.values.A)+Number(row.values.B);
    a.equal(row.values.Result,truth[index]);
    a.equal(row.mass,ratio(freq[index],12))
  }
  a.deepEqual(probs(d),[[ratio(total,12),ratio(withA,3)]]);
  a.deepEqual(outcomes(d),[['pass',mask===15?'pass':'fail',mask===0?'fail':'pass','pass','pass','pass']]);
  a.equal(d.ok,mask===15);
  const q=r.queries[1];
  a.deepEqual([q.count,q.yes,q.numerator,q.denominator],[2,truth.slice(2).filter(Boolean).length,ratio(withA,12),'1/4']);
  if(mask!==15)a.equal(tag(d,'Universal').witness.values.Result,false);
  if(mask!==0)a.equal(tag(d,'Exists').witness.values.Result,true)
}
console.log('All 16 two-input truth tables agree with direct joint and conditional counts.');

// A check is a read-only assertion. Retained narrows the logical quantifier.
// Numeric checks always refer to the posterior, in either population.
const starts='lab Filter\nagent Jan\nuniform X -2 2 m\nthreshold Above X gt 0\nobserve Seen Above\nask Q Above';
const claims=['invariant Strict Above','possible Negative !Above','equivalent Identical Above == !!Above',
  'expect Chance Q eq 1','mean Average X eq 1','justify Trace Q'].join('\n');
const full=check(starts+'\nvalidate Test all\n'+claims,'fail');
const kept=check(starts+'\nvalidate Test retained\n'+claims,'fail');
a.deepEqual(full.runs[0].all,kept.runs[0].all);
a.deepEqual(full.runs[0].rows,kept.runs[0].rows);
a.deepEqual(outcomes(full),[['fail','pass','pass','pass','pass','pass']]);
a.deepEqual(outcomes(kept),[['pass','fail','pass','pass','pass','pass']]);
a.deepEqual([tag(full,'Strict').tests,tag(kept,'Strict').tests],[5,2]);
a.equal(tag(full,'Strict').witness.values.Above,false);
a.equal(tag(kept,'Negative').witness,null);
a.equal(kept.runs[0].evidenceMass,'1/2');
const edge=check(V.edge,'fail'),boundary=tag(edge,'BoundaryCheck').witness;
a.deepEqual(probs(edge),[['2/5','2/5']]);
a.deepEqual([boundary.mass,boundary.ranges.Height,boundary.actual,boundary.comparison],['0','{6}',true,false]);
a.equal(tag(edge,'AtSix').witness.id,boundary.id);
const nothing=check(starts.replace('Seen Above','Seen Above & !Above')+'\nvalidate Test retained\n'+claims,'unknown');
a.equal(nothing.runs[0].rows.length,0);
a.ok(nothing.runs[0].checks.every(c=>c.status==='unknown'&&!c.witness));
const exact=starts.replace('gt 0','eq 0')+'\nvalidate Test retained\n'+claims.replace('X eq 1','X eq 0').replace('possible Negative !Above','possible Point Above');
const zero=check(exact,'unknown');
a.equal(zero.runs[0].rows.length,1);
a.equal(zero.runs[0].evidenceMass,'0');
a.deepEqual(outcomes(zero),[['pass','pass','pass','unknown','unknown','unknown']]);
a.equal(zero.runs[0].mean.X,null);
const pinned=check(exact.replace('observe Seen Above','do X 0'));
a.equal(pinned.runs[0].evidenceMass,'1');
a.equal(pinned.runs[0].mean.X,'0');
const emptyGiven=check('lab Ask\nagent Lee\ncoin B 0\nask Q B given B\ndecide Act Q ge 0\nvalidate Limits\npossible Maybe B\njustify Explain Q','unknown');
a.deepEqual(probs(emptyGiven),[[null]]);
a.deepEqual(decision(emptyGiven),[null]);
a.equal(tag(emptyGiven,'Maybe').witness.mass,'0');
round(V.edit(emptyGiven,{kind:'check',line:'invariant False B'}),'fail');
console.log('All versus retained cases, zero-mass witnesses, undefined means and nonvacuous checks passed.');

// A tracked source affects different agents according to their current policy.
const harbour=check(V.sample),setting=value=>round(V.edit(harbour,{kind:'setting',value}),'pass');
a.deepEqual(probs(harbour),[['3/4','17/20','15/17'],['1/2','7/10','5/7']]);
a.deepEqual(decision(harbour),[true,false]);
const seen=setting('see'),forced=setting('do');
a.deepEqual(probs(seen),[['15/17','1','15/17'],['5/7','1','5/7']]);
a.deepEqual(probs(forced),[['3/4','1','3/4'],['1/2','1','1/2']]);
a.deepEqual(seen.runs.map(r=>r.mean.Tide),['91/17','41/7']);
a.deepEqual(forced.runs.map(r=>r.mean.Tide),['5','5']);
a.deepEqual(seen.runs.map(r=>r.rows.length),[8,8]);
a.deepEqual(forced.runs.map(r=>r.rows.length),[10,10]);
a.deepEqual(V.edit(forced,{kind:'setting',value:'base'}).packet,harbour.packet);
const toggle=(d,line)=>V.edit(d,{kind:'toggle',line});
const trusted=round(toggle(harbour,'trust Ivo Noor'),'pass');
a.deepEqual(decision(trusted),[true,true]);
a.equal(trusted.runs[1].queries[0].p,'5/7');
const revoked=round(toggle(trusted,'withdraw Dock'),'pass');
a.deepEqual(decision(revoked),[false,false]);
a.deepEqual(probs(toggle(revoked,'withdraw Dock')),probs(trusted));
const network=check(V.network);
a.deepEqual(probs(network),[['3/4'],['12/19'],['11/19']]);
a.deepEqual(probs(check(V.safeTie)),[['3/10','3/5'],['1/5','2/5']]);
const partial=check(harbour.source+'\nvalidate One\nfor Noor expect P Departure eq 3/4','untested');
a.deepEqual(partial.runs.map(r=>r.status),['pass','untested']);
a.deepEqual(outcomes(partial),[['pass'],[]]);
const added=round(V.edit(partial,{kind:'check',line:'for Ivo expect Other Departure eq 1/2'}),'pass');
const changed=round(V.edit(added,{kind:'append',line:'do Ready 0'}),'fail');
a.deepEqual(probs(changed),[['0','2/5','0'],['0','2/5','0']]);
a.deepEqual(probs(harbour),probs(V.parse(V.sample)));
console.log('Causal settings, learned parameters, policy edits, withdrawals and agent-specific checks passed.');

// Existing ensemble models use an independent world generator and prior grammar.
for(const [source,probabilities,worlds,surviving] of [
  [E.sample,['1/2','5/8','3/10'],3,3],
  [E.rain,['1/2','2/3','1/6','1'],4,3],
  [E.relay,['4/5','1/5','1'],2,2]
]){
  const model=E.parse(source),original=copy(model.packet),d=round(V.from(model),'pass');
  a.equal(d.mode,'ensemble');
  a.deepEqual(d.packet.base,original);
  a.deepEqual(model.packet,original);
  a.equal(R.ensemble(model),surviving);
  a.deepEqual([d.runs[0].all.length,d.runs[0].rows.length],[worlds,surviving]);
  a.deepEqual(probs(d),[probabilities])
}
const gate=check(V.gate),reverse=round(V.edit(gate,{kind:'reverse'}),'fail');
a.deepEqual([tag(reverse,'Safety').witness.id,tag(reverse,'Safety').witness.mass],['01','0']);
a.equal(tag(reverse,'Contrapositive').status,'pass');
a.equal(tag(reverse,'Waiting').status,'fail');
a.deepEqual(V.edit(reverse,{kind:'reverse'}).packet,gate.packet);
const rain=V.from(E.parse(E.rain));
const wet=rain.source+'\nvalidate Observation all\ninvariant WetNow Wet\nexpect Learned Rainfall eq 1/2';
a.deepEqual(outcomes(check(wet,'fail')),[['fail','pass']]);
a.deepEqual(outcomes(check(wet.replace('Observation all','Observation retained'))),[['pass','pass']]);
const importNegative=E.parse(E.sample.replace('happens S3 Leave','take Leave'));
a.deepEqual(round(V.from(importNegative),'pass').runs[0].rows.map(r=>r.id),['00','10']);
round(V.from(E.parse(E.sample+'\nobserve Never Open & !Open')),'unknown');
console.log('Imported Ensembles, fixed imports, ranked evidence, likelihoods, observations and reversed implications passed.');

// Exercise each comparator with an exact tie and strict inequalities, including
// negative means. No binary floating-point conversion is needed.
const comparisons={lt:(x,y)=>x<y,le:(x,y)=>x<=y,eq:(x,y)=>x===y,ne:(x,y)=>x!==y,ge:(x,y)=>x>=y,gt:(x,y)=>x>y};
for(const [op,f] of Object.entries(comparisons))for(const n of [-1,0,1]){
  const source=['lab Exact','agent Fin','uniform X -3 1 m','coin Flag 1/3','ask Q Flag',
    'decide Pick Q '+op+' '+(1+n)+'/3','validate Compare',
    'mean M X '+op+' '+(-1+n),'expect P Q '+op+' '+(1+n)+'/3'].join('\n');
  const d=V.parse(source),pass=f(0,n);
  a.equal(d.ok,pass);
  a.deepEqual(outcomes(d),[Array(2).fill(pass?'pass':'fail')]);
  a.deepEqual(decision(d),[pass])
}
const large=V.parse('lab Precision\nagent Fin\ncoin B 1/3\nask Q B\nvalidate Exact\nexpect Almost Q gt .333333333333333333333333333333333333333333');
a.equal(large.ok,true);
for(const s of ['!A | B & C','A -> B -> C','!!A -> !(B | C)','(!B | A) & (B -> !C)']){
  const pred=R.compile(s,['A','B','C']);
  for(let k=0;k<8;k++){
    const values={A:!!(k&1),B:!!(k&2),C:!!(k&4)};
    a.equal(pred(values),H.test(s,values))
  }
}

// Multiple independent continuous inputs, reordered declarations and exact
// pin values exercise the joint coverage check and both calculation paths.
const mixed=['cause D C & A0 | B0','uniform A -3 2 m','uniform B -.1 0.3 kg',
  'coin C $Rate','threshold A0 A le 0','threshold B0 B gt 1/5'];
let combinations=0;
for(const Rate of ['0','1','1/2','3/7'])
for(const setting of [[],['do A 0'],['do B0 1'],['do D 1'],['do C 0'],['do C 1'],['do B 1/4','do D 0']])
for(const obs of [[],['observe Seen D'],['observe Seen !D'],['observe None C & !C']]){
  const input=[...obs,...setting,...mixed],d=H.run(input,{Rate});
  a.equal(R.lab(input,copy(d),{Rate}),d.total);
  const {p,yes,count}=R.query(d.rows,d.events,'B0 | C');
  a.deepEqual(H.query(d,'B0 | C'),{p,yes,count});
  combinations++
}
console.log(combinations+' independent cross-checks of multidimensional models passed.');

// Perturb one field at a time. A replay can reproduce a failed contract, but
// a stale result attached to modified source material must be rejected.
function tamper(original,edits,refused){
  for(const [name,edit] of Object.entries(edits)){
    const changed=copy(original);
    edit(changed);
    a.notDeepEqual(changed,original,'No mutation in '+name);
    refused(changed,name);mutations++
  }
}
tamper(V.report(edge),{
  forgedStatus:r=>r.status='pass',flag:r=>r.ok=true,wrongScope:r=>r.domain='retained',
  staleSource:r=>r.text=r.text.replace('Strict Height gt 6','Strict Height ge 6'),
  witness:r=>r.runs[0].checks[2].witness.ranges.Height='{5}',
  lostCheck:r=>r.runs[0].checks.pop(),probability:r=>r.runs[0].queries[0].p='1',
  numerator:r=>r.runs[0].queries[0].numerator='1',mass:r=>r.runs[0].evidenceMass='0',
  mean:r=>r.runs[0].mean.Height='4'
},(r,k)=>a.equal(V.replay(r),false,k));
tamper(V.report(network),{
  decision:r=>r.runs[0].decisions[0].answer=false,
  sample:r=>r.exchange.ledger[0].ids=[],
  delivery:r=>r.exchange.deliveries[0].status='held',
  missingAgent:r=>r.runs.pop()
},(r,k)=>a.equal(V.replay(JSON.stringify(r)),false,k));
for(const x of ['{',null,42,{},'[]'])a.equal(V.replay(x),false);
tamper(harbour.packet,{
  version:p=>p.version=8,mode:p=>p.mode='ignore',unknown:p=>p.extra=true,
  domain:p=>p.scope.push('best'),badID:p=>p.checks[0][1]='1',
  missingCheck:p=>p.checks=[],mixedTokens:p=>p.base[0]=['lab Harbour']
},(p,k)=>a.throws(()=>V.decode(p),k));
const lines=['uniform X 0 2 s','threshold High X ge 1','coin B $Rate','cause D High | B',
  'cause Locked D & !B','do Locked 1','observe Seen D'];
const params={Rate:'1/3'},h=H.run(lines,params);
a.equal(R.lab(lines,h,params),10);
tamper(h,{
  duplicateCell:x=>x.axes[0].cells[1]=copy(x.axes[0].cells[0]),
  axisPin:x=>x.axes[0].pin='2',axisUpper:x=>x.axes[0].cells[1].hi='10',
  units:x=>x.all[0].units='1',failed:x=>x.all[0].failed=[],
  graph:x=>x.graph.find(v=>v.name==='D').inputs=[],order:x=>x.order.reverse(),
  eventNames:x=>x.events.reverse(),assignment:x=>x.all[0].values.Extra=true,
  detached:x=>x.rows[0].mass='1/7',
  partition:x=>x.axes[0].cells[1].weight='1',centre:x=>x.axes[0].cells[1].mean='3/4',
  range:x=>x.all[0].ranges.X='{7}',size:x=>x.all.pop(),duplicated:x=>x.all[1]=copy(x.all[0]),
  threshold:x=>x.all[0].values.High=true,equation:x=>x.all[0].values.D=true,
  intervention:x=>x.all[0].values.Locked=false,observation:x=>x.all[0].passed=true,
  wrongWeight:x=>x.all[0].raw='1',posterior:x=>x.all[0].mass='1',
  retained:x=>x.rows.pop(),evidence:x=>x.evidenceMass='1',mean:x=>x.mean.X='2'
},(x,k)=>a.throws(()=>R.lab(lines,x,params),k));
a.throws(()=>R.lab(lines,h,{Rate:'1/2'}));
tamper(E.parse(E.sample),{
  order:d=>d.all.reverse(),population:d=>d.priorCount++,
  filter:d=>d.all[1].rejected=[],observation:d=>d.all[0].blocked.push('Seen'),
  prior:d=>d.all[0].prior='1',posterior:d=>d.all[0].posterior='1',
  winner:d=>d.all[0].best=!d.all[0].best,missing:d=>d.rows.pop()
},(d,k)=>a.throws(()=>R.ensemble(d),k));
console.log(mutations+' altered reports, packets and calculation records rejected.');

const prefix='lab Guard\nagent Lin\ncoin X 1/2\nask Q X\n';
const invalid=['validate Test','validate 1\npossible C X','validate Test best\npossible A X',
  'validate Test\nunknown C X','validate Test\nfor Ada possible C X',
  'validate Test\npossible C X\ninvariant C X','validate Test\nequivalent C X = X',
  'validate Test\nexpect C Q eq 3/2','validate Test\nexpect C Q eq 1/0',
  'validate Test\nexpect C Wrong eq 1','validate Test\nmean C X eq 0',
  'validate Test\njustify C Wrong','validate Test\njustify C Q extra',
  'validate Test\ninvariant C X | Missing','validate Test\npossible C (X',
  'validate Test\npossible C X ->','validate Test\npossible C !!',
  'validate Test\npossible C X X','validate Test\npossible C X\nobserve Late X',
  'validate Test\n'+Array.from({length:49},(_,i)=>'possible Case'+i+' X').join('\n'),
  'ask Q !X\nvalidate Test\npossible A X','ask Blank X given\nvalidate Test\npossible A X',
  'decide Pick Bad ge 0\nvalidate Test\npossible A X',
  'decide Pick Q eq -1\nvalidate Test\npossible A X'];
for(const tail of invalid)a.throws(()=>V.parse(prefix+tail),tail);
for(const op of [{kind:'check',line:'possible C Ready\npossible D Ready'},
  {kind:'append',line:'ask X Open\nagent Sid'},{kind:'setting',value:'imagine'},
  {kind:'reverse'},{kind:'toggle',line:'ask Ghost Open'}])a.throws(()=>V.edit(harbour,op));
a.throws(()=>V.edit(gate,{kind:'append',line:'agent Lin'}));
const tooMany=['lab Limit',...Array.from({length:9},(_,i)=>'agent A'+i),
  ...Array.from({length:12},(_,i)=>'coin X'+i+' 1/2'),
  'ask Q X0','validate Cases','possible Any X0'].join('\n');
a.throws(()=>V.parse(tooMany),/32,768/);
console.log(roundTrips+' packet and report round trips passed. Malformed checks, unsafe edits and aggregate bounds rejected.');
