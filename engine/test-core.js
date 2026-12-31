'use strict';
const a=require('node:assert/strict');
const P=require('./pari.js').Pari;
const solve=P.solve;
const basic=['type Person circle','type Student box extends Person','type Artist hexagon extends Student',
 'type Place diamond','object Ava Artist','object Ben Student','object Cam Person','object Dot Person','object York Place',
 'relation knows Person Person solid','relation works Person Place dashed','relation visits Person Place double',
 'relation trusts Person Person solid','relation studies Student Place dashed'].join('\n');
const fixture=[basic,
 '# assumptions and questions',
 'tell Ava knows Ben', 'tell Ben knows Cam', 'tell Cam knows Dot',
 'deny Ben works York', 'tell Dot works York',
 'ask Ava knows Dot', 'want Ben works York', 'ask Ben works York',
 'rule relay: ?x knows ?y & ?y knows ?z & ?x != ?z -> ?x knows ?z',
 'rule sign: ?x knows ?y & ! ?y works ?p -> ! ?x visits ?p',
 'rule good: ?c works ?p & ?b knows ?c -> ?b visits ?p',
 'rule confirm: ! ?x visits ?p & ?x visits ?p -> ?x trusts ?x'
 ].join('\n');
function verify(m){
 const keys=new Map();
 const rules=new Map(m.rules.map(x=>[x.name,x]));
 const facts=new Map(m.facts.map(x=>[x.key,x]));
 const types=new Map(m.objects.map(x=>[x.name,x.type]));
 const predicates=new Map(m.relations.map(x=>[x.name,x]));
 for(const x of m.facts){
   const rel=predicates.get(x.r);
   a(P.fits(m,types.get(x.a),rel.from));a(P.fits(m,types.get(x.b),rel.to));
   a(!keys.has(x.key));a.equal(x.key,P.key(x.a,x.r,x.b,x.neg));
   if(!x.proof)a(x.line>0);
   else{
     a.equal(x.line,null);
     const rule=rules.get(x.proof.rule), env=x.proof.binding;
     let c=0;const ground=v=>v.startsWith('?')?env[v]:v;
     for(const term of rule.body){
       if(term.r==='!='){a.notEqual(ground(term.a),ground(term.b));continue;}
       const premise=keys.get(x.proof.keys[c++]);
       a(premise,'Proof must cite earlier facts only');
       a.equal(premise.a,ground(term.a));a.equal(premise.b,ground(term.b));
       a.equal(premise.r,term.r);a.equal(premise.neg,term.neg);
     }
     a.equal(c,x.proof.keys.length);
     a.equal(ground(rule.head.a),x.a);a.equal(ground(rule.head.b),x.b);
     a.equal(rule.head.r,x.r);a.equal(rule.head.neg,x.neg);
   }
   keys.set(x.key,x);
 }
 a.equal(facts.size,keys.size);
}
function roundtrip(src){
 const m=solve(src), canon=P.canonical(m), m2=P.solve(canon);
 verify(m);verify(m2);
 a.equal(P.canonical(m2),canon);
 a.deepEqual(m2.facts.map(x=>x.key),m.facts.map(x=>x.key));
 for(let k of ['types','objects','relations'])a.deepEqual(m[k],m2[k]);
 return m;
}
const m=roundtrip(fixture);
a.equal(P.status(m,'Ava','knows','Dot'),'yes');
a.equal(P.status(m,'Ava','visits','York'),'both');
a.equal(P.status(m,'Ava','trusts','Ava'),'yes');
a.equal(P.status(m,'Ben','works','York'),'no');
a.equal(P.status(m,'Cam','works','York'),'unknown');
a.equal(P.status(m,'Cam','trusts','Cam'),'unknown');
a.equal(P.status(m,'Dot','works','York'),'yes');
a(P.fits(m,'Artist','Student'));a(P.fits(m,'Artist','Artist'));a(P.fits(m,'Artist','Person'));
a(!P.fits(m,'Person','Student'));a(!P.fits(m,'Person','Unknown'));a(!P.fits(m,'Unknown','Unknown'));
a.equal(m.queries.length,3);a.equal(m.rules[0].body[2].r,'!=');
a.equal(m.facts[0].line,16);
a.equal(m.queries[0].line,21);
a.equal(m.rules[0].line,24);
a(!P.canonical(m).includes('tell Ava knows Cam'));
a.equal(P.canonical(roundtrip(' # hello\r\n\r')),'');
const ar=roundtrip(fixture.split('\n').reverse().join('\r'));
a.deepEqual(m.facts.map(x=>x.key).sort(),ar.facts.map(x=>x.key).sort());
const safe=roundtrip(basic+'\nrule safe: ?x works ?a & ?x studies ?a -> ?x studies York\ntell Ava studies York\ntell Ava works York');
a.equal(P.status(safe,'Ava','studies','York'),'yes');
const weird=roundtrip('type Object triangle\nobject constructor Object\nobject toString Object\nrelation constructor Object Object dashed\nrule demo: ?x constructor ?y -> ?y constructor ?x\ntell constructor constructor toString');
a.equal(P.status(weird,'toString','constructor','constructor'),'yes');
const compact=roundtrip(basic+'\nrule b:?x!=?y&!?x knows ?y&?x!=Cam->!?y trusts ?x\ndeny Ava knows Ben\ndeny Cam knows Ben');
a.equal(P.status(compact,'Ben','trusts','Ava'),'no');
a.equal(P.status(compact,'Ben','trusts','Cam'),'unknown');
const repeated=roundtrip(basic+'\ntell Ava knows Ava\ntell Ava knows Ben\nrule repeat: ?x knows ?x & ?x knows ?x -> ?x trusts ?x');
a.equal(P.status(repeated,'Ava','trusts','Ava'),'yes');
a.equal(P.status(repeated,'Ben','trusts','Ben'),'unknown');
a.equal(P.status(roundtrip(basic+'\nrule stable: ?x trusts ?y -> ! ?x knows ?y\nrule cycle: ! ?x knows ?y -> ?x trusts ?y'),'Ava','knows','Ben'),'unknown');
a.equal(solve('type T capsule\nobject Ava T\nrelation R T T solid\nwant Ava R Ava').facts.length,0);
a.equal(solve(basic+'\nask Ava knows Ben').facts.length,0);
const bad=[
 'object 1bad Person','object _A Person','object A-B Person','object Ava Student',
 'object Wrong Other','type Person box','type X octagon','type X capsule extends Missing',
 'type U triangle extends V\ntype V box extends U','type D box extends D',
 'relation knows Student Person solid','relation x Student Missing dashed','relation x Person Student anything',
 'tell Ava knows Ben\ntell  Ava  knows   Ben # repeated','ask Ava knows Cam\nask Ava knows Cam',
 'tell ?x knows Ben','want York knows Ava','tell Ava knows York','tell Ava missing Ava',
 'deny Ava knows Missing','tell Ava knows','ask Ava','rule x: ?x works ?y -> ?a works ?y',
 'rule x: ?x knows ?y & ?x != ?b -> ?x knows ?y','rule x: ?x knows ?y & ?x != Nobody -> ?x knows ?y',
 'rule x: ?x knows ?y & ?y works ?x -> ?x knows ?y','rule x: ?x works ?p -> ?x studies ?p',
 'rule x: ?x works ?p -> ?p works ?x','rule x: ?x works ?p -> ! ?x studies ?p',
 'rule x: ?x works ?p & ! ?x unknown ?p -> ?x studies ?p',
 'rule x: ?a != ?b -> ?a knows ?b','rule x: ?x knows ?y -> ?a != ?b',
 'rule x: Ava knows Ben -> Ava knows Ben\nrule x: Cam knows Ben -> Ben knows Ava',
 'rule x: ?a knows ?b -> ?x knows ?y -> invalid','rule x: ?x knows ?y -> ?x knows ?y & ?x knows Ben',
 'type '+('x'.repeat(29))+' circle','rule x: '+('?a knows ?b & '.repeat(8))+'?x knows ?y -> ?x knows ?y',
 'object Ben','relation x','type','rule','rule x: ->','unsupported line','object ツ Person',
 'rule x: ?x knows ?a & ?a knows ?b &! -> ?x knows ?b'
];
for(const text of bad)a.throws(()=>solve(basic+'\n'+text),e=>e instanceof Error&&e.line>=15&&e.message.includes('Line '),text);
a.throws(()=>solve(null),/plain-text/);
a.throws(()=>solve(' '.repeat(P.limits.chars+1)),/characters/);
a.throws(()=>solve('\n'.repeat(P.limits.lines)),/lines/);
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('\n');
a.throws(()=>solve(many(65,i=>'type T'+i+' circle')),/at most 64/);
a.throws(()=>solve('type T box\n'+many(129,i=>'object O'+i+' T')),/at most 128/);
a.throws(()=>solve('type T box\n'+many(129,i=>'relation R'+i+' T T solid')),/at most 128/);
a.throws(()=>solve(basic+'\n'+many(129,i=>'rule R'+i+': ?x knows ?y -> ?x knows ?y')),/at most 128/);
const large='type T circle\nrelation R T T solid\nrelation S T T solid\n'+many(80,i=>'object O'+i+' T')+'\n';
const pair=i=>'O'+(i%80)+' R O'+(i/80|0);
a.throws(()=>solve(large+many(2049,i=>'tell '+pair(i))),/at most 2048/);
a.throws(()=>solve(large+many(257,i=>'ask '+pair(i))),/at most 256/);
a.throws(()=>solve(large+many(80,i=>'tell O'+i+' R O'+i)+'\nrule explode: ?a R ?a & ?b R ?b -> ?a S ?b'),/4096 fact limit/);
a.throws(()=>solve(large+many(80,i=>'tell O'+i+' R O'+i)+'\nrule costly: ?a R ?a & ?b R ?b & ?c R ?c & ?d R ?d -> ?a R ?a'),/Work limit/);
console.log('Malformed input, symbol resolution, subtype safety, explicit contradiction, proof checks and limits passed.');
// Independent reference: exhaustively compare all 3x3 directed graphs with finite boolean reachability.
const names=['A','B','C'], objects=names.map(s=>'object '+s+' V').join('\n');
const simple='type V box\nrelation R V V dashed\n'+objects+'\n';
for(let bits=0;bits<512;bits++){
 const mat=Array.from({length:3},(_,i)=>Array.from({length:3},(_,j)=>!!(bits&(1<<(3*i+j)))));
 let src=simple+'rule path: ?x R ?y & ?y R ?z -> ?x R ?z\n';
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(mat[i][j])src+='tell '+names[i]+' R '+names[j]+'\n';
 for(let k=0;k<3;k++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)mat[i][j]||=mat[i][k]&&mat[k][j];
 const m=roundtrip(src);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)a.equal(P.status(m,names[i],'R',names[j]),mat[i][j]?'yes':'unknown');
}
console.log('Exhaustive 512 directed graphs agree with independent transitive closure. All programme round trips passed.');
// Independent brute-force grounding for recursive signed rules and mixed joins.
let seed=23;
function roll(n){seed=(48271*seed)%2147483647;return seed%n;}
for(let sample=0;sample<310;sample++){
 const facts=new Set(), rules=[
  ['?a R ?b & ! ?b S ?c & ?a != ?c','?a S ?c'],
  ['?a S ?b & ?b R ?c','! ?a R ?c'],
  ['! ?b R ?a & ?b S ?c & ?c != B','! ?c S ?a'],
  ['! ?a R ?b & ?a S ?b','?b R ?b'],
  ['?a R ?a & ?b S ?c & ! ?a R ?b','?c R ?a'],
  ['?a R ?b & ! ?b S ?c & ?c R ?a','! ?a R ?a']
 ];
 let src=simple+'relation S V V double\n';
 for(const a of names)for(const b of names)for(const r of ['R','S'])for(const neg of [false,true]){
   if(roll(5))continue;
   const fact=a+' '+r+' '+b;
   src+=(neg?'deny ':'tell ')+fact+'\n';facts.add((neg?'! ':'')+fact);
 }
 rules.forEach(([body,h],i)=>src+='rule check'+i+': '+body+' -> '+h+'\n');
 const compiled=[];
 for(const [body,h] of rules)for(const x of names)for(const y of names)for(const z of names){
   const bind=s=>s.replaceAll('?a',x).replaceAll('?b',y).replaceAll('?c',z);
   const tt=bind(body).split(' & ');
   if(tt.some(s=>s.includes('!=')&&s[0]===s.at(-1)))continue;
   compiled.push([tt.filter(s=>!s.includes('!=')),bind(h)]);
 }
 let before;
 do{
   before=facts.size;
   for(const [body,h] of compiled)if(body.every(t=>facts.has(t)))facts.add(h);
 }while(before!==facts.size);
 const result=roundtrip(src);
 a.deepEqual(new Set(result.facts.map(x=>x.key)),facts);
}
console.log('310 signed recursive programmes agree with independent exhaustive grounding.');

// Actions are never fired by solve(). Each one produces a fresh source snapshot.
const gallery=[
 '# Persistent sample','type Work box','type Room hexagon',
 'type Studio diamond extends Room','object East Studio','object West Room','object South Room',
 'object Tide Work','object Echo Work',
 'relation hangsIn Work Room solid','relation scheduledFor Work Room dashed',
 'relation listedIn Work Room double','relation visits Work Room solid',
 'action relocate: ?w hangsIn ?old & ?w scheduledFor ?new & ?old != ?new -> remove ?w hangsIn ?old & add ?w hangsIn ?new',
 'action clear: ! ?w visits ?old -> remove ! ?w visits ?old & add ?w visits ?old',
 'action transfer: ?w listedIn ?old & ?w scheduledFor ?new & ?new != ?old -> remove ?w hangsIn ?old & add ?w hangsIn ?new',
 'action preserve: ?w listedIn ?old -> add ?w listedIn ?old',
 'action removeDerived: ?w listedIn ?old -> remove ?w listedIn ?old',
 'action set: Echo hangsIn South -> add Echo visits South',
 'action cancel: ?w hangsIn ?old -> remove ?w hangsIn ?old & add ! ?w hangsIn ?old',
 'rule relocate: ?w hangsIn ?p -> ?w listedIn ?p',
 'tell Tide hangsIn East','tell Tide scheduledFor West',
 'tell Tide scheduledFor East','tell Tide scheduledFor South','tell Echo hangsIn South',
 'deny Echo visits East','ask Tide listedIn East','want Tide listedIn West','# The ending.',''
].join('\r\n');
const gm=roundtrip(gallery);
a.equal(gm.actions.length,7);
a.equal(gm.actions[0].effects.length,2);
a.equal(gm.actions[0].line,14);
a.equal(gm.actions[0].text,gallery.split('\r\n')[13]);
a.deepEqual(gm.actions[1].effects[0],{op:'remove',a:'?w',r:'visits',b:'?old',neg:true});
a.equal(P.status(gm,'Tide','listedIn','West'),'unknown');
a.equal(P.status(gm,'Tide','listedIn','East'),'yes');
const choices=P.matches(gm,'relocate'),first={'?w':'Tide','?old':'East','?new':'West'};
a.deepEqual(choices,[first,{...first,'?new':'South'}]);
a.deepEqual(P.matches(gm,'transfer'),choices);
a.deepEqual(P.matches(gm,'clear'),[{'?w':'Echo','?old':'East'}]);
a.deepEqual(P.matches(gm,'set'),[{}]);
a.deepEqual(P.matches(gm,'removeDerived'),[]);
const move=P.transition(gallery,'relocate',{'?new':'West','?old':'East','?w':'Tide'});
a.equal(move.source,gallery.replace('tell Tide hangsIn East\r\n','')+'tell Tide hangsIn West\r\n');
a.equal(P.status(move.model,'Tide','listedIn','East'),'unknown');
a.equal(P.status(move.model,'Tide','listedIn','West'),'yes');
a.equal(P.status(move.model,'Tide','listedIn','South'),'unknown');
a.equal(P.status(gm,'Tide','listedIn','East'),'yes');
a.equal(P.status(gm,'Tide','listedIn','West'),'unknown');
a.deepEqual(move,P.transition(gallery,'transfer',first));
a.throws(()=>P.transition(move.source,'relocate',first),/no longer eligible/);
a.deepEqual(move.model,roundtrip(move.source));
const cleared=P.transition(gallery,'clear',{'?w':'Echo','?old':'East'});
a.equal(P.status(cleared.model,'Echo','visits','East'),'yes');
a.equal(P.matches(cleared.model,'clear').length,0);
const changed=P.transition(gallery,'set',{});
a.equal(P.status(changed.model,'Echo','visits','South'),'yes');
a.equal(P.matches(changed.model,'set').length,0);
a.equal(P.status(P.transition(gallery,'cancel',{'?w':'Tide','?old':'East'}).model,'Tide','hangsIn','East'),'no');
const pinned=P.transition(gallery,'preserve',{'?w':'Tide','?old':'East'});
const pinnedMoved=P.transition(pinned.source,'relocate',first);
a.equal(P.status(pinnedMoved.model,'Tide','listedIn','East'),'yes');
a.equal(P.status(pinnedMoved.model,'Tide','listedIn','West'),'yes');
a.equal(P.matches(pinnedMoved.model,'removeDerived').length,1);
const pinGone=P.transition(pinned.source,'removeDerived',{'?w':'Tide','?old':'East'});
a.equal(P.status(pinGone.model,'Tide','listedIn','East'),'yes');
a(pinGone.model.facts.find(x=>x.key==='Tide listedIn East').proof);
a.deepEqual(P.matches(solve(gallery+'tell Tide hangsIn West'),'relocate').every(b=>b['?new']!=='West'),true);
a.equal(P.status(P.transition(gallery+'deny Tide hangsIn West','relocate',first).model,'Tide','hangsIn','West'),'both');
for(const b of [undefined,null,'A',[],42,{}, {'?w':'Tide'}, {...first,'?x':'East'}, {...first,'?old':'York'}, {...first,'?new':'East'}, {...first,'?w':'Echo\ntell Tide listedIn East'}]){
  a.throws(()=>P.transition(gallery,'relocate',b),/binding/);
}
a.throws(()=>P.matches(gm,'bad'),/Unknown action/);
a.throws(()=>P.transition(gallery,'bad',{}),/Unknown action/);
const badActions=[
 'action a: ?x knows ?y -> add ?a works York',
 'action a: ?x knows ?y -> remove ?a works York',
 'action a: ?x knows ?y -> remove York works ?x',
 'action a: ?x knows ?y -> add ?y studies York',
 'action a: ?x knows ?y & ?x != ?z -> add ?y trusts ?x',
 'action a: ?x knows ?y & ?x works ?y -> add ?y trusts ?x',
 'action a: ?x knows ?y -> replace ?y trusts ?x',
 'action a: ?x knows ?y -> add ?x != ?y',
 'action a: ?x != ?y -> add Ava trusts Ben',
 'action a: ?x knows ?y -> remove ?x knows ?y & add ?x knows ?y',
 'action a: ?x knows ?y -> remove ! ?x knows ?y & remove !?x knows ?y',
 'action a: ?x knows ?y -> add ?y trusts ?x & add ?y trusts ?x',
 'action a: ?x knows ?y -> add ?y trusts ?x &',
 'action a: ?x knows ?y -> add ?y trusts ?x\naction a: ?x knows ?y -> add ?x trusts ?y',
 'action a: ?x knows ?y -> add ?y trusts ?x -> add ?x trusts ?y',
 'action a: ?x knows ?y -> '+('add ?x trusts ?y & '.repeat(8))+'remove ?y trusts ?x',
 'action a: '+('?x knows ?y & '.repeat(8))+'?y knows ?x -> remove ?y trusts ?x',
 'action','action a:','action a: -> remove','action 1too: ?x knows ?y -> remove ?x knows ?y'
];
for(const b of badActions)a.throws(()=>solve(basic+'\n'+b),e=>e.line>=15&&e.message.startsWith('Line '),b);
const colliding=solve(basic+'\ntell Ben knows Ben\ntell Ava knows Ben\naction reflect: ?x knows ?y & ?x knows ?y -> add ?x trusts ?y & add ?y trusts ?x');
a.deepEqual(P.matches(colliding,'reflect'),[{'?x':'Ava','?y':'Ben'}]);
a.throws(()=>solve(basic+'\n'+many(129,i=>'action A'+i+': ?x knows ?y -> add ?x trusts ?y')),/at most 128/);
const tooMany=solve(large+many(80,i=>'tell O'+i+' R O'+i)+'\naction explode: ?a R ?a & ?b R ?b -> add ?a S ?b');
a.throws(()=>P.matches(tooMany,'explode'),/4096 eligible/);
const expensive=solve(large+many(80,i=>'tell O'+i+' R O'+i)+'\naction costly: ?a R ?a & ?b R ?b & ?c R ?c & ?d R ?d -> add ?a R ?a');
a.throws(()=>P.matches(expensive,'costly'),/Work limit/);
const full=large+many(2048,i=>'tell '+pair(i))+'\naction more: O0 R O0 -> add O0 S O0';
a.throws(()=>P.transition(full,'more',{}),/at most 2048/);
a.equal(solve(full).facts.length,2048);
console.log('Actions validated, including exact matching, signs, edits, type checks, stale bindings, comments, provenance and budgets.');

// Generate every relation on 3 vertices. Match over recursive closure, but only
// allow removals of stated links. Compare every resulting graph to a fresh
// independent Floyd-Warshall computation.
let total=0;
const bit=(i,j)=>1<<(3*i+j);
function close(bits){
  for(let k=0;k<3;k++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)
    if((bits&bit(i,k))&&(bits&bit(k,j)))bits|=bit(i,j);
  return bits;
}
function toBits(m){return m.facts.reduce((s,f)=>s|bit(names.indexOf(f.a),names.indexOf(f.b)),0)}
for(let bits=0;bits<512;bits++){
  let src=simple+'rule path: ?x R ?y & ?y R ?z -> ?x R ?z\n'+
    'action splice: ?x R ?y & ?y R ?z & ?x != ?z -> remove ?x R ?y & add ?x R ?z\n';
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(bits&bit(i,j))src+='tell '+names[i]+' R '+names[j]+'\n';
  const m=solve(src), out=P.matches(m,'splice'), expected=close(bits);
  let count=0;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)
    if(i!==k&&(bits&bit(i,j))&&(expected&bit(j,k))&&!(bits&bit(i,k)))count++;
  a.equal(out.length,count);
  const unique=new Set();
  for(const binding of out){
    const [i,j,k]=['?x','?y','?z'].map(v=>names.indexOf(binding[v]));
    const key=[i,j,k].join(' ');
    a(!unique.has(key));unique.add(key);
    a(i!==k&&(bits&bit(i,j))&&(expected&bit(j,k))&&!(bits&bit(i,k)));
    const after=P.transition(src,'splice',binding);
    const stated=bits&~bit(i,j)|bit(i,k);
    a.equal(toBits({facts:after.model.facts.filter(f=>!f.proof)}),stated);
    a.equal(toBits(after.model),close(stated));
    total++;
  }
}
console.log('512 directed graphs and '+total+' individual action transitions match the independent reference.');
