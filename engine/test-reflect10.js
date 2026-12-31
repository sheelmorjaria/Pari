'use strict';
// All models are local synthetic examples. Test advice against fresh evaluations.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Verify:V,Reflect10:M,Syntax10:S}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const review=src=>M.analyze(V.parse(src)), offers=z=>z.candidates.filter(x=>x.safe);
let examined=0,adopted=0,blocked=0,models=0;
function replay(d){
 const before=JSON.stringify(d),r=M.analyze(d);
 a.deepEqual(r,copy(r));a.deepEqual(r,review(d.text));
 a.equal(r.examined,r.skipped+r.candidates.length);
 for(const c of r.candidates){
   examined++;
   a.equal(c.score,c.gained.length-c.lost.length);
   const line=d.text.split('\n');
   a.equal(line[c.line-1],c.before);
   a.match(c.before,/^(?:for \w+ )?(?:threshold|cause|require) /);
   line[c.line-1]=c.after;
   const exact=V.parse(line.join('\n'));
   a.equal(exact.status,c.status);
   a.deepEqual(exact.packet.checks,d.packet.checks);
   a.deepEqual(exact.packet.scope,d.packet.scope);
   a.deepEqual(exact.exchange,d.exchange);
   a.deepEqual(V.report(exact),V.report(M.preview(d,copy(r),c.id)));
   const names=x=>x.runs.flatMap(y=>y.checks.filter(v=>v.status==='pass').map(v=>y.agent+' / '+v.id));
   a.deepEqual(c.gained,names(exact).filter(x=>!names(d).includes(x)));
   a.deepEqual(c.lost,names(d).filter(x=>!names(exact).includes(x)));
   if(c.safe){
     const newer=M.apply(d,copy(r),c.id);
     a.equal(newer.text,exact.text);a(newer.ok);a(!d.ok);a(!c.lost.length);a(!c.vacuous.length);
     adopted++;
   }else{
     a.throws(()=>M.apply(d,r,c.id),/Only/);
     blocked++
   }
 }
 a.equal(JSON.stringify(d),before);
 models++;
 return r
}

const reversed=V.edit(V.parse(V.gate),{kind:'reverse'});
const gate=replay(reversed);
a.equal(offers(gate).length,1);const chosen=offers(gate)[0];
a.equal(chosen.after,'require Passage Leave -> Open');
a.deepEqual(chosen.gained,['Ivo / Safety','Ivo / Waiting']);
a.match(chosen.witness,/01/);
a.equal(M.apply(reversed,gate,chosen.id).text,V.parse(V.gate).text);
a.throws(()=>M.apply(reversed,gate),/Choose/);
a.throws(()=>M.preview(reversed,gate,'toString'),/Choose/);

const archive=V.parse(M.sample),fixed=replay(archive),one=offers(fixed)[0];
a.equal(fixed.candidates.length,1);a.equal(one.after,'cause Entry Pass & Staff');
a.equal(one.gained.length,8);a.equal(one.score,8);a.equal(one.lost.length,0);
const applied=M.apply(archive,fixed,one.id);
a.deepEqual(applied.runs.map(r=>r.queries[0].p),['3/8','0']);
a.deepEqual(applied.runs.map(r=>r.decisions[0].answer),[true,false]);
a.equal(offers(M.analyze(applied)).length,0);
a.ok(applied.text.includes('for Bo observe Closed !Staff'));
for(const edit of [
 z=>z.candidates[0].after='cause Entry !Pass',
 z=>z.candidates[0].before='cause Entry !Staff',
 z=>z.candidates[0].score=999,
 z=>z.candidates[0].gained.pop(),
 z=>z.candidates[0].safe=false,
 z=>z.candidates[0].line=1,
 z=>z.status='pass',
 z=>z.candidates.push(z.candidates[0]),
 z=>z.summary='Changed'
]){
 const altered=copy(fixed);edit(altered);
 a.throws(()=>M.preview(archive,altered,one.id),/changed/);
 a.throws(()=>M.apply(archive,altered,one.id),/changed/)
}
a.throws(()=>M.apply(applied,fixed,one.id),/stale/);
const d=copy(archive);d.runs[0].checks[0].status='pass';a.throws(()=>M.analyze(d),/Reopen/);
console.log('Gate reversal, competing evidence contexts, unchanged evidence, stale reviews and nine altered reports passed.');

const tie=V.parse(M.tie),options=replay(tie);
a.equal(options.tied.length,2);
a.ok(options.probe);a.match(options.distinguish,/Maia/);
a.equal(new Set(options.probe.results.map(x=>x.status)).size,2);
a.equal(options.tied.length,options.probe.results.length);
for(const {id,status} of options.probe.results){
 const demo=M.apply(tie,options,id);
 a(!demo.text.includes('possible Probe'));
 const probe=V.edit(demo,{kind:'check',line:options.probe.line});
 a.equal(probe.runs[0].checks.at(-1).status,status)
}
const extended=review(M.tie+'\n'+options.probe.line);
a.equal(offers(extended).length,1);
a.equal(offers(extended)[0].id,options.probe.results.find(z=>z.status==='pass').id);
a.match(review(M.tie+'\npossible Probe Escort').probe.line,/ProbeX/);
const pad=Array.from({length:44},(_,i)=>'possible Tie'+i+' Badge').join('\n');
a.equal(review(M.tie+'\n'+pad).probe,null);

const wind=replay(V.parse(M.threshold));
a.equal(offers(wind).length,1);a.equal(offers(wind)[0].after,'threshold Halt Wind ge 6');
a.ok(wind.candidates.some(c=>c.gained.length&&c.lost.length&&!c.safe));
a.equal(wind.candidates.length,5);
const beacon=replay(V.parse(M.vacuous));
a.equal(beacon.status,'pass');a.deepEqual(beacon.vacuous,['Jo / Trigger']);
a.match(beacon.warnings[0],/excluded by observations/);
a.equal(review(M.vacuous.replace('Warning retained','Warning all')).vacuous.length,0);
const blocker=replay(V.parse('lab Coverage\nagent Jo\ncoin P 1/2\ncause A P | !P\nask Q A\nvalidate Rules\ninvariant None A -> !A'));
a.ok(blocker.candidates.some(c=>c.status==='pass'&&c.vacuous.length&&!c.safe));
const boundary=replay(V.parse(V.edge));
a.equal(offers(boundary).length,0);
a.deepEqual(boundary.conflicts,[{agent:'Noor',ids:['BoundaryCheck','AtSix']}]);
a.ok(boundary.candidates.some(c=>c.gained.includes('Noor / BoundaryCheck')&&c.lost.includes('Noor / AtSix')));
a.match(boundary.diagnostics[0],/Height in \{6\}.*mass 0/);
console.log('Tied proposals, a new discriminating check, review-only regressions, hidden premises and incompatible logical contracts passed.');

const basic='lab Constraint\nagent Kip\ncoin P 1/2\ncoin R 1/2\nask Q P\nvalidate Cases\n';
for(const body of [
 'invariant Positive P\ninvariant Negative !P',
 'possible Missing P & !P',
 'invariant Both P & R\npossible Neither !P | !R',
 'expect Lower Q gt 1/3\nexpect Upper Q le 2/6',
 'expect Edge Q gt 1',
 'expect Low Q ge 1/3\nexpect High Q le 1/3\nexpect Avoid Q ne 1/3'
])a.equal(review(basic+body).conflicts.length,1);
for(const body of [
 'possible Yes P\npossible No !P',
 'invariant Either P | R\npossible One !P\npossible Two !R',
 'expect Lower Q gt 1/3\nexpect Upper Q lt 1/2',
 'expect Edge Q ge 1\nexpect Top Q ne 0',
 'expect Low Q ge 1/3\nexpect High Q le 1/3\nexpect Want Q eq 1/3'
])a.equal(review(basic+body).conflicts.length,0);
const axes='lab Limits\nagent Jo\nuniform X -2 10 m\nthreshold Good X lt 0\nask Q Good\nvalidate Core\n';
a.equal(review(axes+'mean A X le -1\nmean B X gt -1').conflicts.length,1);
a.equal(review(axes+'mean A X lt -1').conflicts.length,0);
const repeated=V.gate.replace('require Passage','require Same Leave -> Open\nrequire Passage');
a.deepEqual(review(repeated).redundant,['Same','Passage']);
const unsat=review(V.gate.replace('require Passage','require No !Leave\nrequire Yes Leave\nrequire Passage'));
a.ok(unsat.warnings.some(x=>x.includes('no case')));
const impossible=review(basic.replace('ask Q P','observe None P & !P\nask Q P')+'justify Check Q');
a.equal(impossible.status,'unknown');a(!impossible.candidates.length);
a.ok(impossible.warnings.some(s=>s.includes('exclude every')));
const noncovered=review(basic.replace('agent Kip','agent Kip\nagent Jan')+'for Jan possible A P');
a.equal(noncovered.status,'untested');a.match(noncovered.warnings.join(' '),/No test/);
const deep=Array.from({length:40},()=>'(P & R)').join(' | ');
const many=review(basic.replace('ask Q P',Array.from({length:5},(_,i)=>'cause Y'+i+' '+deep.slice(0,87).trim().replace(/\s*\|$/,'')).join('\n')+'\nask Q P')+'justify Check Q');
a.equal(many.examined,M.limits.variants);a(many.truncated);
const nine=Array.from({length:9},(_,i)=>'U'+i);
const large=review(basic.replace('ask Q P',nine.map(k=>'cause '+k+' P').join('\n')+'\nask Q P')+'invariant Bound '+nine.join(' | '));
a.match(large.diagnostics.join(' '),/skipped/);
console.log('Contradictory and compatible scalar and logical constraints, duplicate rules, unknown and untested agents, deterministic search budgets passed.');

const folder=[path.resolve(__dirname,'../validation'),path.resolve(__dirname,'tmp9/kit/validation')].find(fs.existsSync);
for(const file of fs.readdirSync(folder).filter(f=>f.endsWith('.pari.txt'))){
 const src=fs.readFileSync(path.join(folder,file),'utf8');
 const d=V.parse(src);const original=M.analyze(d);
 a.equal(original.status,d.status);
 const round=M.analyze(S.resolve(S.parse(src)));
 a.deepEqual(round.candidates.map(x=>[x.gained,x.lost,x.safe]),original.candidates.map(x=>[x.gained,x.lost,x.safe]))
}
console.log('All 13 earlier validation files keep review outcomes after syntax conversion. '+models+' dedicated models, '+examined+' single edits, '+adopted+' explicit adoptions and '+blocked+' blocked suggestions verified.');
