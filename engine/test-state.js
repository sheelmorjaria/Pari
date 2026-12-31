'use strict';
const assert=require('node:assert/strict');
const api=require(process.argv[2]||'./pari.js'), P=api.Pari||api;
const read=(m,name)=>m.values.find(v=>v.name===name);
const val=(m,name)=>read(m,name).display;
const status=(m,r)=>P.status(m,'Depot',r,'Order');
const facts=m=>m.facts.map(f=>f.key).sort();
function roundtrip(m){
  const text=P.canonical(m),copy=P.solve(text);
  assert.equal(P.canonical(copy),text);
  assert.deepEqual(facts(copy),facts(m));
  const values=m=>m.values.map(x=>[x.name,x.kind,x.unit,x.display]);
  assert.deepEqual(values(copy),values(m));
  assert.deepEqual(copy.warnings,m.warnings);
  assert.deepEqual(copy.headers,m.headers);
  assert.deepEqual(JSON.parse(JSON.stringify(m)),m);
}
const base=[
  '# pack order-example@0.6','type Entity box','object Depot Entity','object Order Entity',
  'relation enough Entity Entity solid','relation ready Entity Entity double',
  'relation open Entity Entity dashed','tell Depot open Order'
].join('\n');
const stock=base+'\n'+[
 '  value   Stock  number  7  item  # keep stock comment','value Cost number 3 item',
 'calc Next subtract Stock Cost','test stockCheck: Stock ge Cost -> Depot enough Order',
 'rule allow: ?d enough ?o & ?d open ?o -> ?d ready ?o',
 'action ship: ?d ready ?o -> set Stock Next',
 'action delist: ?d ready ?o -> remove ?d open ?o & set Stock Next & add ! ?d open ?o',
 'action erase: ?d enough ?o -> remove ?d enough ?o',
 'ask Depot enough Order','want Depot ready Order'
].join('\n');
const start=P.solve(stock);
assert.deepEqual(start.headers,['# pack order-example@0.6']);
assert.deepEqual(start.actions[0].effects,[{op:'set',a:'Stock',b:'Next'}]);
assert.deepEqual(P.parseActionLine(start.actions[0].text,31).effects,start.actions[0].effects);
assert.deepEqual(P.matches(start,'erase'),[]);
const binding={'?d':'Depot','?o':'Order'};
assert.deepEqual(P.matches(start,'ship'),[binding]);
const first=P.transition(stock,'ship',binding);
assert.equal(first.source,stock.replace('7  item','4  item'));
assert.equal(val(first.model,'Stock'),'4');
assert.equal(val(first.model,'Next'),'1');
assert.equal(val(start,'Stock'),'7');
const last=P.transition(first.source,'ship',binding);
assert.equal(status(last.model,'enough'),'no');
assert.equal(status(last.model,'ready'),'unknown');
assert.equal(val(last.model,'Stock'),'1');
assert.deepEqual(P.matches(last.model,'ship'),[]);
assert.throws(()=>P.transition(last.source,'ship',binding),/eligible/);
assert.throws(()=>P.transition(stock,'ship',{}),/eligible/);
for(const state of [start,first.model,last.model])roundtrip(state);
for(const eol of ['\r\n','\r','\n']){
 const src=(stock+'\n').replaceAll('\n',eol);
 const to=P.transition(src,'delist',binding);
 assert.equal(status(to.model,'open'),'no');
 assert.equal(status(to.model,'ready'),'unknown');
 assert.equal(val(to.model,'Stock'),'4');
 assert.equal(to.source,src.replace('tell Depot open Order'+eol,'').replace('7  item','4  item')+'deny Depot open Order'+eol);
 roundtrip(to.model);
}
const duplicate=P.solve(stock+'\ntest same: Stock gt Cost -> Depot enough Order');
assert.equal(duplicate.warnings.length,1);
assert.match(duplicate.warnings[0],/Multiple tests.*stockCheck.*same/);
const conflict=P.solve(stock+'\ntest opposite: Stock lt Cost -> Depot enough Order');
assert.equal(status(conflict,'enough'),'both');
assert.equal(status(conflict,'ready'),'yes');
assert.match(conflict.warnings[0],/Conflicting tests.*stockCheck.*opposite.*both/);
assert.match(P.solve(stock+'\ndeny Depot enough Order').warnings[0],/conflicts/);
const quiet=P.solve(stock+'\ntest conditional: Stock lt Cost -> support Depot enough Order');
assert.equal(status(quiet,'enough'),'yes');
assert.equal(quiet.tests[1].supportOnly,true);
assert.equal(quiet.tests[1].emitted,false);
assert.match(quiet.warnings[0],/silent/);
const silent=last.source.replace('-> Depot enough Order','-> support Depot enough Order');
assert.equal(status(P.solve(silent),'enough'),'unknown');
assert.equal(status(P.solve(silent+'\ntell Depot enough Order'),'enough'),'yes');
assert.equal(status(P.solve(silent+'\ndeny Depot enough Order'),'enough'),'no');
const named=stock+'\nobject support Entity\ntest nameCheck: Stock lt Cost -> support enough Order';
assert.equal(P.status(P.solve(named),'support','enough','Order'),'no');
const silentTrue=stock.replace('-> Depot enough Order','-> support Depot enough Order');
assert.equal(status(P.solve(silentTrue),'enough'),'yes');
assert.equal(P.solve(silentTrue).tests[0].emitted,true);
for(const m of [duplicate,conflict,quiet,P.solve(silent),P.solve(named),P.solve(silentTrue)])roundtrip(m);
const snapshot=base+'\n'+[
 'value A number 3','value B number 4','calc Sum add A B',
 'action swap: Depot open Order -> set A B & set B A',
 'action combined: Depot open Order -> set A B & set B Sum',
 'action unchanged: Depot open Order -> set A A',
 'action mixed: Depot open Order -> set A A & add Depot ready Order'
].join('\n');
const swapped=P.transition(snapshot,'swap',{}),together=P.transition(snapshot,'combined',{});
assert.equal(val(swapped.model,'A'),'4');
assert.equal(val(swapped.model,'B'),'3');
assert.equal(P.transition(swapped.source,'swap',{}).source,snapshot);
assert.equal(val(together.model,'A'),'4');
assert.equal(val(together.model,'B'),'7');
assert.deepEqual(P.matches(P.solve(snapshot),'unchanged'),[]);
assert.equal(status(P.transition(snapshot,'mixed',{}).model,'ready'),'yes');
const fails=base+'\nvalue Zero number 0\nvalue A number 1\ncalc Rate divide A A\naction makeZero: Depot open Order -> set A Zero & remove Depot open Order';
const clean=P.solve(fails);
assert.throws(()=>P.transition(fails,'makeZero',{}),/Division by zero/);
assert.equal(status(clean,'open'),'yes');
assert.equal(val(clean,'A'),'1');
for(const [tail,rx] of [
 ['set Stock Missing',/Unknown value/],['set Missing Cost',/Unknown value/],
 ['set Next Cost',/calculated/],['set Stock ?x',/assignment source/],['set Stock 0',/assignment source/],
 ['set Stock add Cost',/Input Result/],['set Stock',/Input Result/],
 ['set Stock Next & set Stock Cost',/Duplicate assignment/],
 ['set Stock Num\nvalue Num number 2 kg',/matching units/],
 ['set Stock Num\nvalue Num number 2',/matching units/],
 ['set Stock Num\nvalue Num duration 2',/matching kinds/]
])assert.throws(()=>P.solve(stock+'\naction bad: Depot open Order -> '+tail),rx,tail);
const rational=base+'\n'+[
 'value A number 1 kg','value Three number 3','calc Third divide A Three',
 'value B number 2/3 kg','calc Ratio divide A B','calc Product multiply Three B',
 'action divideWeight: Depot open Order -> set A Third'
].join('\n');
let fraction=P.transition(rational,'divideWeight',{});
assert.equal(val(fraction.model,'A'),'1/3');
assert.equal(read(fraction.model,'A').unit,'kg');
assert.equal(read(fraction.model,'Third').unit,'kg');
assert.equal(read(fraction.model,'Product').unit,'kg');
assert.equal(read(fraction.model,'Ratio').unit,'');
assert.equal(val(fraction.model,'Ratio'),'0.5');
assert.equal(val(fraction.model,'Product'),'2');
assert(fraction.source.includes('value A number 1/3 kg'));
roundtrip(fraction.model);
for(const [tail,rx] of [
 ['value C number 3 lb\ncalc Bad add A C',/units/],
 ['value C number 3 kg\ncalc Bad multiply A C',/unit/],
 ['value C number 3 lb\ncalc Bad divide A C',/units/],
 ['value C duration 3\ncalc Bad multiply C B',/unit/],
 ['value C duration 3\ncalc Bad divide C B',/unit/],
 ['value C number 2 lb\ntest Bad: C eq A -> Depot enough Order',/matching units/],
 ['value C number 1/0',/Division by zero/],
 ['value C number 1/-3',/signed decimal/],
 ['value C number '+'1'.repeat(257)+'/1',/256/],
 ['value C number 1/'+'1'.repeat(257),/256/],
 ['value C probability 2/1',/between 0 and 1/],
 ['value C probability 1 chance',/kind literal/],
 ['value C duration 1 min',/kind literal/]
])assert.throws(()=>P.solve(rational+'\n'+tail),rx,tail);
const huge='9'.repeat(96),big=base+'\nvalue A number '+huge+'\nvalue B number 0\ncalc Square multiply A A\naction save: Depot open Order -> set B Square';
const save=P.transition(big,'save',{});
assert.equal(val(save.model,'B'),String(BigInt(huge)**2n));
assert.equal(read(save.model,'B').token,val(save.model,'B')+'/1');
roundtrip(save.model);
const times=base+'\n'+[
 'value At instant 2027-01-01T00:50+01:00','value End instant 2026-12-31T18:55-05:30',
 'calc Span elapsed At End','value Wait duration 35','calc Later shift At Wait',
 'value Chance probability 2/3','calc Opposite complement Chance',
 'action advance: Depot open Order -> set At Later & set Wait Span & set Chance Opposite',
 'test clock: Later eq End -> Depot enough Order'
].join('\n');
const time=P.solve(times);
assert.equal(val(time,'At'),'2026-12-31T23:50Z');
assert.equal(val(time,'End'),'2027-01-01T00:25Z');
assert.equal(val(time,'Span'),'35');
assert.equal(status(time,'enough'),'yes');
const moved=P.transition(times,'advance',{});
assert.equal(val(moved.model,'At'),val(time,'End'));
assert.equal(val(moved.model,'Chance'),'1/3');
assert.equal(val(moved.model,'Span'),'0');
assert.equal(status(moved.model,'enough'),'no');
roundtrip(time);roundtrip(moved.model);
const utc=literal=>val(P.solve('value X instant '+literal),'X');
assert.equal(utc('2024-03-01T00:01+14:00'),'2024-02-29T10:01Z');
assert.equal(utc('2024-02-29T12:00-14:00'),'2024-03-01T02:00Z');
for(const t of ['2027-01-01T00:00+14:01','2027-01-01T00:00+00:60','2027-01-01T00:00-15:00','2027-01-01T00:00+1:00','2027-02-29T00:00+01:00','0001-01-01T01:00+02:00','9999-12-31T23:30-00:31'])assert.throws(()=>utc(t),/UTC/);
let steps=0;
for(let n=0;n<21;n++)for(let c=1;c<=6;c++){
 const original=stock.replace('7  item',n+'  item').replace('3 item',c+' item');
 let current={source:original,model:P.solve(original)};
 for(let i=0;i<Math.floor(n/c);i++){
   assert.deepEqual(P.matches(current.model,'ship'),[binding]);
   current=P.transition(current.source,'ship',binding);
   assert.equal(val(current.model,'Stock'),String(n-(i+1)*c));
   steps++;
 }
 assert.equal(val(current.model,'Stock'),String(n%c));
 assert.equal(status(current.model,'enough'),'no');
 assert.equal(status(current.model,'ready'),'unknown');
 assert.deepEqual(P.matches(current.model,'ship'),[]);
}
console.log('Passed '+steps+' inventory changes over 126 stock and cost combinations, mixed edits, exact assignment, units, UTC offsets, signed tests, support-only tests and conflict warnings.');
// Instead of reusing either formula, enumerate all possible 2x2 tables over
// 70 outcomes consistent with two marginal counts. Test the endpoints using
// exact equality, including fractions that have no finite decimal expansion.
let bounds=0;
for(let i=0;i<=10;i++)for(let j=0;j<=7;j++){
 const feasible=[];
 for(let both=0;both<=70;both++){
   const aOnly=i*7-both,bOnly=j*10-both,neither=70-aOnly-bOnly-both;
   if(Math.min(aOnly,bOnly,neither)>=0)feasible.push(both);
 }
 const model=P.solve([base,
   'value A probability '+i+'/10','value B probability '+j+'/7',
   'calc Lower bothLower A B','calc Upper bothUpper B A',
   'calc Independent independentBoth A B',
   'value Minimum probability '+feasible[0]+'/70',
   'value Maximum probability '+feasible[feasible.length-1]+'/70',
   'test low: Lower eq Minimum -> Depot enough Order',
   'test high: Upper eq Maximum -> Depot ready Order',
   'test above: Independent ge Lower -> Order enough Depot',
   'test below: Independent le Upper -> Order ready Depot'
 ].join('\n'));
 assert(model.tests.every(t=>t.passed),i+','+j);
 assert.equal(read(model,'Lower').kind,'probability');
 assert.equal(read(model,'Upper').kind,'probability');
 bounds++;
}
for(const op of ['bothUpper','bothLower']){
 assert.throws(()=>P.solve('value A number 1\nvalue B probability 1\ncalc C '+op+' A B'),/requires probability/);
 assert.throws(()=>P.solve('value A probability 1\ncalc C '+op+' A'),/two named operands/);
}
const example=P.solve('value A probability .90\nvalue B probability .80\ncalc L bothLower A B\ncalc U bothUpper A B\ncalc I independentBoth A B');
assert.deepEqual(['L','U','I'].map(k=>val(example,k)),['0.7','0.8','0.72']);
console.log('Joint probability bounds agree with every feasible endpoint from '+bounds+' enumerated marginal pairs.');
