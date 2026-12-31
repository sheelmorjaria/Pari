// End-to-end tests from independent syntax trees through standalone diagrams.
// The numerical oracle uses integer counts for the eight input assignments.
'use strict';
const a=require('node:assert/strict');
const {Syntax10:S,Geometry10:G,Reflect10:R,Verify:V,Mirror10:M}=require(process.argv[2]||'./pari.js');
const operator={
  and:(x,y)=>x&&y,
  or:(x,y)=>x||y,
  implies:(x,y)=>!x||y
};
const binary=Object.keys(operator);
const literal=(k,n,m)=>m&(1<<n)?['not',k]:k;
const word=(k,n,m)=>m&(1<<n)?'!'+k:k;
const toggle=(b,n,m)=>m&(1<<n)?!b:b;
const join=(op,x,y)=>'('+x+' '+({and:'&',or:'|',implies:'->'})[op]+' '+y+')';
function probability(p,total){
  let x=p,y=total;
  while(y)[x,y]=[y,x%y];
  return x===total?String(p/x):[p/x,total/x].join('/')
}
let count=0,assignments=0;
const seen=new Set();
for(const op of binary)for(const inner of binary)for(let mask=0;mask<8;mask++)for(const left of [false,true]){
  const [A,B,C]=['A','B','C'].map((k,n)=>literal(k,n,mask));
  const [x,y,z]=['A','B','C'].map((k,n)=>word(k,n,mask));
  const formula=left?[op,[inner,A,B],C]:[op,A,[inner,B,C]];
  const expression=left?join(op,join(inner,x,y),z):join(op,x,join(inner,y,z));
  const tree=[['lab','Trial'],['agent','River'],['coin','A','1/4'],['coin','B','1/3'],['coin','C','1/2'],
              ['cause','Result',formula],['ask','Score','Result'],['validate','TrialRules'],['justify','Proof','Score']];
  const svg=G.draw(tree);
  a.doesNotMatch(svg,/<metadata\b|data-instruction|<(?:script|foreignObject)\b/i);
  a(!seen.has(svg),'Distinct logical trees rendered identically');seen.add(svg);
  const key=G.lexicon(tree).slice().reverse();
  const bare=G.draw(tree,key);a.doesNotMatch(bare,/<(?:metadata|text|title|desc)\b|data-/i);
  const bareTree=G.read(bare,key);a.deepEqual(bareTree,tree);
  const recovered=G.read(svg);
  a.deepEqual(recovered,bareTree);
  a.deepEqual(recovered,tree);
  const program=['lab Trial','agent River','coin A 1/4','coin B 1/3','coin C 1/2',
                 'cause Result '+expression,'ask Score Result','validate TrialRules','justify Proof Score'].join('\n');
  a.deepEqual(S.parse(program),tree);
  const d=S.resolve(recovered);
  a.equal(d.status,'pass');
  const run=d.runs[0];a.equal(run.all.length,8);
  a.equal(new Set(run.all.map(r=>['A','B','C'].map(k=>Number(r.values[k])).join(''))).size,8);
  let num=0;
  for(const row of run.all){
    const {A,B,C,Result}=row.values;
    const p=toggle(A,0,mask),q=toggle(B,1,mask),r=toggle(C,2,mask);
    const expected=left?operator[op](operator[inner](p,q),r):operator[op](p,operator[inner](q,r));
    const weight=(A?1:3)*(B?1:2);
    a.equal(Result,expected,expression);
    a.equal(row.mass,probability(weight,24));
    if(expected)num+=weight;
    assignments++
  }
  a.equal(run.queries[0].p,probability(num,24),expression);
  a.equal(V.parse(S.write(recovered)).runs[0].queries[0].p,probability(num,24));
  count++
}
console.log(count+' logical trees in labelled, geometric-only and semantic forms agreed on '+assignments+' truth assignments and exact weighted answers.');

// The independent proofreading pass must survive every representation change.
const wrong=V.edit(V.parse(V.gate),{kind:'reverse'});
const correct=V.parse(V.gate);
const draw=d=>G.draw(S.parse(d.text));
const replay=svg=>S.resolve(G.read(svg));
const start=draw(wrong);
const reversed=replay(start);
a.equal(reversed.status,'fail');
a.equal(reversed.runs[0].checks.find(c=>c.id==='Safety').witness.id,'01');
const parsedWrong=S.parse(reversed.text);
const context=G.lexicon(parsedWrong);
const index=parsedWrong.findIndex(c=>c[0]==='require'&&c[1]==='Passage');
a(index>=0);
const pure=G.draw(parsedWrong,context);
const rotated=G.turn(pure,[index,2],context);
a.doesNotMatch(rotated,/<(?:metadata|text|title|desc)\b|data-/i);
a.deepEqual(G.read(rotated,context),S.parse(correct.text));
a.deepEqual(G.read(pure,context),parsedWrong);
const result=R.analyze(reversed);
a.equal(result.source,reversed.text);
const fix=result.candidates.find(c=>c.safe&&c.status==='pass'&&/Leave\s*->\s*Open/.test(c.after));
a(fix,'A safe orientation repair was not identified');
const preview=R.preview(reversed,result,fix.id);
const now=R.apply(reversed,result,fix.id);
a.equal(now.status,'pass');
a.deepEqual(S.parse(now.text),G.read(rotated,context));
a.deepEqual(V.report(now),V.report(preview));
a.deepEqual(V.report(replay(draw(now))),V.report(now));
a.notEqual(draw(now),start);
a.equal(draw(reversed),start);
a.throws(()=>R.apply(now,result,fix.id));
a.throws(()=>R.apply(V.parse(V.edge),result,fix.id));
const conflict=replay(draw(V.parse(V.edge)));
const alt=R.analyze(conflict);
a(!alt.candidates.some(c=>c.safe&&c.status==='pass'));
for(const item of alt.candidates.filter(c=>!c.safe)){
  a.throws(()=>R.apply(conflict,alt,item.id));
  const other=R.preview(conflict,alt,item.id);
  a.deepEqual(V.report(replay(draw(other))),V.report(other));
  a.equal(other.text.split('validate ')[1],conflict.text.split('validate ')[1]);
}
console.log('Geometry-first diagnosis, preview, explicit repair, re-reading, blocked regressions and preserved contracts passed.');

// Two revisions have equal probability but disagree when only a badge is present.
const tied=replay(draw(V.parse(R.tie)));
const proposals=R.analyze(tied);
a.equal(proposals.tied.length,2);
const variants=proposals.tied.map(id=>R.apply(tied,proposals,id));
const admitted=[];
for(const d of variants){
  const t=S.parse(d.text),key=G.lexicon(t);
  const reread=S.resolve(G.read(G.draw(t,key),key));
  const run=reread.runs[0];
  a.equal(reread.status,'pass');
  a.equal(run.queries[0].p,'13/16');
  a.equal(run.all.length,16);
  const probe=run.all.find(({values:v})=>v.Badge&&!v.Code&&!v.Escort&&!v.Permit);
  a(probe);admitted.push(probe.values.Enter);
}
a.deepEqual(admitted.sort(),[false,true]);
const holdout=tied.text+'\ninvariant Solo Badge & !Code & !Escort & !Permit -> Enter';
const extra=replay(draw(V.parse(holdout)));
const chosen=R.analyze(extra).candidates.filter(c=>c.safe);
a.equal(chosen.length,1);
const tested=R.apply(extra,R.analyze(extra),chosen[0].id);
a.equal(tested.status,'pass');
a.equal(tested.runs[0].all.find(({values:v})=>v.Badge&&!v.Code&&!v.Escort&&!v.Permit).values.Enter,true);
a.throws(()=>R.apply(extra,proposals,proposals.tied[0]));
console.log('A held-out logical case distinguished two geometric revisions with equal probability and invalidated the earlier review.');

// A syntactically redundant pair of parentheses in an unchanged protected check
// must survive the lock semantically when another rule is edited on the drawing.
const untouched=V.parse(V.sample),before=S.parse(V.sample),i=before.findIndex(t=>t[0]==='cause');
const edited=M.update(untouched,[i,2],'and'),after=S.parse(edited.text);
const expected=JSON.parse(JSON.stringify(before));expected[i][2][0]='and';
a.deepEqual(after,expected);
a.deepEqual(S.parse(untouched.text),before);
a.throws(()=>M.update(untouched,[before.findIndex(t=>t[0]==='invariant'),2],'turn'));
a.throws(()=>M.update(untouched,[before.findIndex(t=>t[0]==='equivalent'),3],'or'));
console.log('The rule lock preserves canonical check trees through a visual edit, including redundant parentheses.');
