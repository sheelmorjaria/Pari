'use strict';
const assert=require('node:assert/strict');

const P=require('./pari.js').Pari;
const declaration=[
 'type Sensor circle','type Unit diamond','object Air Sensor','object Filter Unit',
 'relation high Sensor Unit solid','relation alerts Sensor Unit double','relation checked Sensor Unit dashed'
].join('\n');
const numbers=[
 'test Check: Total gt Limit -> Air high Filter # a test can precede the calculation',
 'calc Total add First Next','value First number 20','value Next number 35','value Limit number 50'
].join('\n');
const rules=[
 'rule relay: ?a high ?b -> ?a alerts ?b',
 'rule reverse: ! ?a high ?b -> ! ?a alerts ?b',
 'action conduct: ?a alerts ?b -> add ?a checked ?b',
 'action erase: ?a high ?b -> remove ?a high ?b',
 'ask Air alerts Filter'
].join('\n');
const input=[declaration,numbers,rules].join('\n');
const m=P.solve(input),at=(m,r)=>P.status(m,'Air',r,'Filter');
assert.equal(m.values.length,4);assert.equal(m.tests.length,1);
const t=m.tests[0];assert.equal(t.name,'Check');assert.equal(t.left,'Total');assert.equal(t.right,'Limit');
assert.equal(t.op,'gt');assert.equal(t.line,8);assert.equal(t.passed,true);assert.equal(t.head.neg,false);
assert.equal(t.explanation,'Total (55) gt Limit (50) = true\ncalc Total add First Next');
assert.deepEqual(m.facts[0].proof,{rule:'test Check',keys:[],binding:{},test:'Check',explanation:t.explanation});
assert.equal(at(m,'alerts'),'yes');
assert.deepEqual(m.facts[1].proof.keys,['Air high Filter']);
assert.equal(P.matches(m,'erase').length,0);
const bind=P.matches(m,'conduct')[0];
const changed=P.transition(input,'conduct',bind);
assert.equal(changed.model.tests[0].passed,true);
assert.equal(at(changed.model,'checked'),'yes');
assert.equal(at(m,'checked'),'unknown');
const fail=input.replace('number 35','number 30'),no=P.solve(fail);
assert.equal(no.tests[0].passed,false);
assert.equal(no.tests[0].head.neg,false);
assert.equal(no.facts[0].neg,true);
assert.equal(at(no,'high'),'no');assert.equal(at(no,'alerts'),'no');
assert.throws(()=>P.transition(fail,'conduct',bind),/eligible/);
for(const model of [m,no,changed.model]){
 const text=P.canonical(model),copy=P.solve(text);
 assert.equal(text,P.canonical(copy));assert.equal((text.match(/^test /gm)||[]).length,1);
 assert.equal((text.match(/^(value|calc) /gm)||[]).length,4);
 assert(!/^(tell|deny) Air (high|alerts) Filter/m.test(text));
 assert.equal(at(copy,'alerts'),at(model,'alerts'));
}
const dup=P.solve(input+'\ntell Air high Filter');
assert.equal(dup.facts[0].proof,null);
assert.equal(dup.facts.filter(x=>x.r==='high').length,1);
const retract=P.transition(input+'\ntell Air high Filter','erase',P.matches(dup,'erase')[0]);
assert.equal(at(retract.model,'high'),'yes');assert.equal(retract.model.facts[0].proof.test,'Check');
const both=P.solve(input+'\ndeny Air high Filter');
assert.equal(at(both,'high'),'both');assert.equal(at(both,'alerts'),'both');
assert.equal(at(P.solve(input+'\ntest Under: Total lt Limit -> Air high Filter'),'high'),'both');
assert.equal(at(P.solve(input+'\ntest Again: Total gt Limit -> Air high Filter'),'high'),'yes');
for(const [op,pass] of [['lt',false],['le',false],['eq',false],['ne',true],['gt',true],['ge',true]]){
 assert.equal(P.solve(input.replace(' gt ',' '+op+' ')).tests[0].passed,pass);
}
const mixed=[
 'value Rain probability 0.2','calc Dry complement Rain','value Limit probability 0.8',
 'test Chance: Dry eq Limit -> Air high Filter',
 'value Dawn instant 2024-06-17T06:20Z','value Wait duration 30','calc Later shift Dawn Wait',
 'value Start instant 2024-06-17T06:50Z','test Clock: Later eq Start -> Air checked Filter',
 'value Small number 0.1','value Big number 0.2','calc Exact add Small Big','value Goal number 0.3',
 'test Addition: Exact eq Goal -> Air alerts Filter'
].join('\n');
const kinds=P.solve(declaration+'\n'+mixed);
assert.equal(kinds.tests.length,3);assert(kinds.tests.every(t=>t.passed));
assert.equal(P.solve(P.canonical(kinds)).tests.length,3);
for(const [source,pattern] of [
 ['test Check: Total lt Limit -> Air high Filter',/Duplicate test/],
 ['test Bad: Miss gt Limit -> Air high Filter',/Unknown value/],
 ['test Bad: Total gt ?v -> Air high Filter',/Invalid right value/],
 ['test Bad: Total gt 4 -> Air high Filter',/Invalid right value/],
 ['test Bad: Total > Limit -> Air high Filter',/Compare exactly/],
 ['test Bad: Total gt Limit -> ! Air high Filter',/positive link/],
 ['test Bad: Total gt Limit -> ?x high Filter',/positive link/],
 ['test Bad: Total gt Limit -> Filter high Air',/needs/],
 ['test Bad: Total gt Limit -> Air high Lost',/Unknown object/],
 ['test Bad: Total gt Limit -> Air missing Filter',/Unknown relation/],
 ['test Bad: Total gt Limit -> Air high Filter & Air checked Filter',/literal/],
 ['value New probability 0.2\ntest Bad: Total gt New -> Air high Filter',/Cannot compare/],
 ['value Total number 2',/Duplicate numeric/]
])assert.throws(()=>P.solve(input+'\n'+source),pattern,source);
const limit=Array.from({length:128},(_,i)=>'test T'+i+': A lt B -> Air high Filter');
const big=[declaration,'value A number 1','value B number 2',...limit].join('\n');
assert.equal(P.solve(big).tests.length,128);
assert.throws(()=>P.solve(big+'\ntest T128: A lt B -> Air high Filter'),/128/);
console.log('Numeric comparisons, provenance, action effects and validation passed.');
