'use strict';
const assert = require('node:assert/strict');
const core = require(process.argv[2]||'./pari.js');
const P = core.Pari || core;
const demo = core.ScaleDemo;
const {source,verify}=demo;
const before=P.solve(source);
assert.equal(P.limits.objects,128);
assert.equal(P.limits.facts,4096);
assert.equal(P.limits.assertions,2048);
assert.throws(()=>P.solve(source+'\nobject Load65 Consignment'),/128 objects/);
assert.deepEqual(P.matches(before,'suspend'),[{'?a':'Stop48','?b':'Stop49'}]);
const binding=P.matches(before,'suspend')[0];
const update=P.transition(source,'suspend',binding),after=update.model;
assert.throws(()=>P.transition(update.source,'suspend',binding),/eligible/);
assert.equal(P.matches(after,'suspend').length,0);

const factSet=m=>new Set(m.facts.map(z=>z.key));
const left=factSet(before),right=factSet(after);
assert.equal([...left].filter(key=>!right.has(key)).length,1665);
assert.deepEqual([...right].filter(key=>!left.has(key)),['Stop48 suspended Stop49']);
assert.equal(before.facts.length,3906);
assert.equal(after.facts.length,2242);
assert.equal(new Set(before.facts.map(f=>P.key(f.a,f.r,f.b))).size,3905);
assert.equal(new Set(after.facts.map(f=>P.key(f.a,f.r,f.b))).size,2242);
assert.throws(()=>verify({...before,facts:before.facts.slice(0,-1)}),/Missing/);
assert.throws(()=>verify({...after,facts:after.facts.concat({key:'impossible'})}),/Unexpected/);

// Independent graph search over only explicitly stated segments and origins.
function verifyPaths(m){
  const edges=new Map(), origins=new Map();
  const direct=m.facts.filter(x=>!x.proof);
  const expected=new Set(direct.map(x=>x.key));
  for(const x of direct)if(!x.neg){
    if(x.r==='at')origins.set(x.a,x.b);
    if(x.r==='next'){
      if(!edges.has(x.a))edges.set(x.a,[]);
      edges.get(x.a).push(x.b);
    }
  }
  function routes(start){
    const todo=[...(edges.get(start)||[])],reached=new Set();
    while(todo.length){
      const id=todo.pop();
      if(reached.has(id))continue;
      reached.add(id);
      todo.push(...(edges.get(id)||[]));
    }
    return reached;
  }
  for(const o of m.objects){
    const isLoad=o.type==='Consignment';
    for(const target of routes(isLoad?origins.get(o.name):o.name)){
      expected.add(o.name+(isLoad?' canReach ':' reaches ')+target);
    }
  }
  assert.deepEqual(factSet(m),expected);
  assert.equal(m.facts.length,expected.size);
  // Every proof chain has a dependency order. Roots are stated facts.
  const seen=new Set();
  for(const f of m.facts){
    if(f.proof)for(const k of f.proof.keys)assert(seen.has(k),'Unrecorded dependency '+k);
    seen.add(f.key);
  }
}
function proofSize(m,root){
 const index=new Map(m.facts.map(x=>[x.key,x]));
 const todo=[root],leaves=new Set(),steps=new Set();
 while(todo.length){
  const q=todo.pop(),x=index.get(q);assert(x);
  if(!x.proof)leaves.add(q);
  else if(!steps.has(q)){steps.add(q);todo.push(...x.proof.keys)}
 }
 return [leaves.size,steps.size];
}
assert.deepEqual(proofSize(before,'Stop01 reaches Stop64'),[63,63]);
assert.deepEqual(proofSize(before,'Load01 canReach Stop64'),[44,44]);
for(const [m,statuses] of [[before,['yes','both','no','unknown','yes','yes']],[after,['unknown','no','no','unknown','yes','yes']]]){
 const rep=verify(m);
 assert(rep.length&&rep.every(s=>typeof s==='string'));
 const serial=P.canonical(m),reload=P.solve(serial);
 assert.equal(P.canonical(reload),serial);
 assert.deepEqual(verify(reload),rep);
 verifyPaths(m);verifyPaths(reload);
 assert.deepEqual(m.queries.map(q=>P.status(m,q.a,q.r,q.b)),statuses);
 console.log(rep.join(' '));
}

// Independent boundary fixture. 1,024 pairs per relation, four relation names.
const ids=Array.from({length:32},(_,i)=>'N'+i);
const basis=['type Node box',...ids.map(n=>'object '+n+' Node'),
 ...['p','q','r','s'].map(r=>'relation '+r+' Node Node solid'),
 ...ids.flatMap(x=>ids.map(y=>'tell '+x+' p '+y))];
const derivations=['q','r','s'].map(r=>'rule via'+r+': ?x p ?y -> ?x '+r+' ?y');
const dense=basis.concat(derivations).join('\n');
const denseOK=P.solve(dense);
assert.equal(denseOK.facts.length,4096);
assert.equal(P.solve(P.canonical(denseOK)).facts.length,4096);
assert.throws(()=>P.solve(dense+'\ndeny N1 p N2'),/4096/);
const fullInputs=basis.concat(ids.flatMap(x=>ids.map(y=>'deny '+x+' p '+y))).join('\n');
assert.equal(P.solve(fullInputs).facts.length,2048);
assert.throws(()=>P.solve(fullInputs+'\ntell N0 q N0'),/2048/);
const nearlyFull=dense+'\naction over: N0 p N1 -> add ! N0 p N1';
const eligible=P.matches(P.solve(nearlyFull),'over');
assert.deepEqual(eligible,[{}]);
assert.throws(()=>P.transition(nearlyFull,'over',eligible[0]),/4096/);
assert.equal(P.status(P.solve(nearlyFull),'N0','p','N1'),'yes');
console.log('Passed 128/129 objects, 2048/2049 direct statements, 4096/4097 signed facts and rejection of an overflowing action.');
