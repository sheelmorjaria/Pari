'use strict';
const a=require('node:assert/strict');
const {Pari:P,Mapping:M,Packs:K,Equivalent:E}=require('./pari.js');
{
  const src='# pack notes@0.6\ntype Item box', alt='# pack notes@0.5\ntype Item box';
  a.deepEqual(K.identify(src),{packs:[{id:'notes',version:'0.6'}],warnings:[]});
  a.throws(()=>K.merge(src,alt),/version conflict.*notes.*0\.6.*0\.5/);
  a.throws(()=>K.merge(alt,src),/version conflict/);
  a.throws(()=>K.merge(src,alt,{map:'type Item -> new Different'}),/version conflict/);
  a.throws(()=>K.merge(src+'\n'+alt,''),/version conflict/);
  for(const bad of ['# pack notes','# pack notes@','# pack notes@test','# pack notes@0.6 mixed']){
    a.throws(()=>K.merge('',bad),/Invalid header/);
  }
  a.equal(K.merge(src,src).source,src);
  const isolated=K.prefix(src,alt,'Old');
  a.match(isolated,/^# pack Old_notes@0\.5\ntype Old_Item box$/);
  const pair=K.merge(src,isolated);
  a.deepEqual(pair.packs,[{id:'notes',version:'0.6'},{id:'Old_notes',version:'0.5'}]);
  a.equal(K.merge(pair.source,isolated).source,pair.source);
  for(const mode of ['schema','vocabulary','full']){
    const extracted=K.extract(pair.model,mode);
    a.deepEqual(K.identify(extracted).packs,pair.packs);
    a.throws(()=>K.merge(extracted,alt),/version conflict/);
  }
  const contributor=K.merge(src,'# pack duplicate@0.6\ntype Item box');
  a.equal(contributor.added.length,0);
  a.equal(contributor.packs.length,2);
  a.deepEqual(K.identify(contributor.source).packs,contributor.packs);
  a.equal(K.merge(src,'type Item box # pack notes@0.5\nobject A Item').packs.length,1);
  a.equal(K.identify('type Item box').packs.length,0);
  a.match(K.merge(src,'object A Item').warnings.join(' '),/Unversioned/);
  a.equal(K.merge('','').warnings.length,0);
  // These historic fixtures precede the version marker. The two model
  // files have identical declarations but distinguishable formatting.
  const v4="# A parcel is at a depot. Each depot in this example lies in one zone.\ntype Parcel box\ntype Depot hexagon\ntype Zone circle\nobject Fern Parcel\nobject Pier Depot\nobject Park Depot\nobject North Zone\nobject South Zone\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\n\ntell Fern at Pier\ntell Fern boundFor Park\ntell Pier inZone North\ntell Park inZone South\n\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b\n\nask Fern within North\nwant Fern within South",v5="type Parcel box\ntype Depot hexagon\ntype Zone circle\n\nobject Fern Parcel\nobject Pier Depot\nobject Park Depot\nobject North Zone\nobject South Zone\n\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\n\ntell Fern at Pier\ntell Fern boundFor Park\ntell Pier inZone North\ntell Park inZone South\n\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b\n\nask Fern within North\nwant Fern within South",schema="type Parcel box\ntype Depot hexagon\ntype Zone circle\nrelation at Parcel Depot solid\nrelation boundFor Parcel Depot dashed\nrelation inZone Depot Zone solid\nrelation within Parcel Zone double\nrule locate: ?p at ?d & ?d inZone ?z -> ?p within ?z\naction deliver: ?p at ?a & ?p boundFor ?b & ?a != ?b -> remove ?p at ?a & remove ?p boundFor ?b & add ?p at ?b";
  a.deepEqual(K.identify(v4).packs,[{id:'parcel-delivery',version:'0.4'}]);
  a.deepEqual(K.identify(v5.replaceAll('\n','\r\n')).packs,[{id:'parcel-delivery',version:'0.5'}]);
  a.deepEqual(K.identify(schema).packs,[{id:'parcel-delivery',version:'0.4+0.5'}]);
  a.throws(()=>K.merge(v4,v5),/version conflict/);
  for(const source of [v4,v5]){
    const old=K.merge('',source);
    a.match(old.warnings[0],/legacy/);
    const mapped=M.align('',source,M.parse('object Fern -> new Spring'));
    a.deepEqual(K.identify(mapped.source).packs,old.packs);
    a.throws(()=>K.merge(mapped.source,'# pack parcel-delivery@0.6\ntype Parcel box'),/version conflict/);
    a.equal(K.merge(schema,source).packs[0].version,old.packs[0].version);
    a.equal(K.merge(source,schema).packs[0].version,old.packs[0].version);
    a.throws(()=>K.merge(old.source,'# pack parcel-delivery@0.6\ntype Parcel box'),/version conflict/);
  }
  console.log('Pack identities, duplicate contributors, unknown imports, namespace isolation and legacy detection passed.');
}
{
  const base='# pack reader@0.6\ntype Reader circle', other='# pack client@0.6\ntype Client triangle';
  const map='type Client -> Reader';
  a.equal(K.merge(base,other,{map}).model.types.length,1);
  a.throws(()=>K.merge(base,other,{map:'type Client -> Raeder'}),/Unknown board type Raeder/);
  a.throws(()=>K.merge(base,other,{map:'type Client -> new Reader'}),/already has/);
  const create='type Client -> new Patron';
  a.deepEqual(M.parse(create),[{kind:'type',from:'Client',to:'Patron',fresh:true}]);
  a.equal(M.print(M.parse(create)),create);
  a.equal(K.merge(base,other,{map:create}).model.types[1].name,'Patron');
  a.throws(()=>M.print([{kind:'type',from:'Client',to:'Patron',fresh:'false'}]),/boolean/);
  a.throws(()=>M.align(base,other,[{kind:'type',from:'Client',to:'Raeder'}]),/Unknown board/);
  a.equal(K.merge('type new box',other,{map:'type Client -> new'}).model.types.length,1);
  a.equal(K.merge('',other,{map:'type Client -> new new'}).model.types[0].name,'new');
  console.log('Strict correspondence validation and explicit fresh targets passed.');
}
{
  const src=`# pack stock@0.6
type Thing circle
object Shop Thing
object Box Thing
relation holds Thing Thing solid
relation gave Thing Thing dashed
relation enough Thing Thing double
value Stock number 12 item
value Size number 2 item
value Batches number 2
calc Order multiply Size Batches
calc Next subtract Stock Order
value Other number 1 item
test supply: Stock ge Order -> support Shop enough Box
tell Shop holds Box
action send: ?x holds ?y & ?x enough ?y & ?x != ?y -> set Stock Next & add ?x gave ?y & remove ?x holds ?y`;
  const incoming='action ship: ?b != ?a & ?a enough ?b & ?a holds ?b -> remove ?a holds ?b & add ?a gave ?b & set Stock Next';
  const parsed=s=>P.parseActionLine(s,1);
  const body=src.split('\n').at(-1);
  a(E.same(parsed(body),parsed(incoming)));
  a(!E.same(parsed(body),P.parseRuleLine('rule send: ?x holds ?y -> ?x gave ?y',1)));
  const merged=K.merge(src,incoming);
  a.deepEqual(merged.equivalentActions,[{incoming:'ship',kept:'send'}]);
  a.deepEqual(merged.equivalent,[]);
  a.equal(merged.source,src);
  a.equal(merged.model.actions.length,1);
  a.equal(K.merge(src,incoming.replace('ship','send')).source,src);
  a.equal(K.merge(src.split('\naction')[0],incoming+'\n'+body).model.actions[0].name,'ship');
  for(const changed of [
    incoming.replace('set Stock Next','set Stock Other'),
    incoming.replace('set Stock Next','set Other Next'),
    incoming.replace('remove ?a holds','add ?a holds'),
    incoming.replace('add ?a gave','add ! ?a gave'),
    incoming.replace('add ?a gave ?b','add ?b gave ?a'),
    incoming.replace('add ?a gave ?b','add ?a gave Box'),
    incoming.replace('?a enough ?b','! ?a enough ?b'),
    incoming.replace('?a enough ?b','?a enough ?a'),
    incoming.replace('?b != ?a & ',''),
    incoming.replace(' & set Stock Next','')
  ]){
    a(!E.same(parsed(body),parsed(changed)),changed);
    a.equal(K.merge(src,changed).model.actions.length,2);
    a.throws(()=>K.merge(src,changed.replace('ship','send')),/Conflicting definition of action send/);
    a.throws(()=>K.merge(src,incoming+'\n'+changed),/Conflicting definition of action ship/);
  }
  const model=P.solve(src), schema=P.solve(K.extract(model,'schema'));
  a.deepEqual(schema.values.map(x=>x.name),['Stock','Size','Batches','Order','Next']);
  a.equal(schema.tests.length,0);a.equal(schema.actions.length,1);a.equal(schema.objects.length,0);
  const alternative=K.prefix('',src,'Alt');
  a.match(alternative,/set Alt_Stock Alt_Next/);
  a.match(alternative,/value Alt_Stock number 12 item/);
  a.match(alternative,/-> support Alt_Shop Alt_enough Alt_Box/);
  const duo=K.merge(src,alternative), second=P.transition(duo.source,'Alt_send',P.matches(duo.model,'Alt_send')[0]);
  a.equal(second.model.values.find(x=>x.name==='Stock').display,'12');
  a.equal(second.model.values.find(x=>x.name==='Alt_Stock').display,'8');
  a.equal(P.status(second.model,'Alt_Shop','Alt_gave','Alt_Box'),'yes');
  a.equal(P.status(second.model,'Shop','gave','Box'),'unknown');
  const shifted=src.replace('# pack stock','# pack other').replace(body,incoming)
    .replaceAll('Stock','Count').replaceAll('Next','Remaining').replaceAll('Shop','Store');
  const map='object Store -> Shop\nvalue Count -> Stock\nvalue Remaining -> Next\naction ship -> send';
  const alias=K.merge(src,shifted,{map});
  a.equal(alias.model.actions.length,1);a.equal(alias.model.tests.length,1);a.equal(alias.model.tests[0].supportOnly,true);
  a.equal(alias.equivalentActions.length,1);
  a.throws(()=>K.merge(src,shifted.replace('-> support','->'),{map}),/definitions differ/);
  const competing=K.merge(src,'test reverse: Stock lt Order -> Shop enough Box');
  a.equal(P.status(competing.model,'Shop','enough','Box'),'both');
  a(competing.warnings.some(x=>x.includes('reverse')));
  console.log('Action deduplication, consistent variable use, signed edits, value assignment, schema dependencies and test policy passed.');
}

{
const align=(base,p,str)=>M.align(base,p,M.parse(str));
const frame=`type Reader circle
type Member diamond extends Reader
type Book box
object Noor Member
object Atlas Book
relation requests Reader Book solid
relation holds Reader Book dashed
relation onLoanTo Book Reader double
rule inverse: ?r holds ?b -> ?b onLoanTo ?r
action issue: ?r requests ?b -> remove ?r requests ?b & add ?r holds ?b`;
const incoming=`# Keep Patron and Map in this note.
type Patron box
type Subscriber triangle extends Patron
type Volume box
object Jane Subscriber
object Map Volume
relation wants Patron Volume double
relation borrows Patron Volume solid
relation borrowedBy Volume Patron solid
rule mirror:?r borrows ?b -> ?b borrowedBy ?r
action change : ?r wants ?b -> remove ?r wants ?b & add ?r borrows ?b
tell Jane wants Map # Jane and Map in this note stay literal.
deny Jane borrows Map
ask Jane borrows Map
want Map borrowedBy Jane
rule counter: ! Jane borrows ?b & Jane != Jane -> ! ?b borrowedBy Jane
action resolve: ! Jane borrows ?b & ?b != Jane -> remove ! Jane borrows ?b`;
const plan=`type Patron -> Reader
type Subscriber -> Member
type Volume -> Book
object Jane -> Noor
object Map -> Atlas
relation wants -> requests
relation borrows -> holds
relation borrowedBy -> onLoanTo
rule mirror -> inverse
action change -> issue`;
a.equal(M.print(M.parse('# comment\n'+plan.replaceAll('\n','\r\n'))),plan);
a.equal(M.print(M.parse('type\tA->B  # inline')),'type A -> B');
a.equal(M.print(M.parse('  ')),'');
const before=P.canonical(P.solve(frame)),out=align(frame,incoming,plan);
a.equal(out.log.length,10);
a.match(out.log.join(' '),/Shape changes from box to circle/);
a.match(out.log.join(' '),/Stroke changes from solid to dashed/);
a.match(out.source,/tell Noor requests Atlas # Jane and Map in this note stay literal/);
a.match(out.source,/rule counter: ! Noor holds \?b & Noor != Noor -> ! \?b onLoanTo Noor/);
const joined=K.merge(frame,out.source);
a.equal(joined.skipped.length,10);
a.equal(joined.model.rules.length,2);a.equal(joined.model.actions.length,2);
a.equal(P.status(joined.model,'Noor','holds','Atlas'),'no');
a.equal(joined.model.queries[1].b,'Noor');
const issue=P.transition(joined.source,'issue',P.matches(joined.model,'issue')[0]);
a.equal(P.status(issue.model,'Noor','holds','Atlas'),'both');
a.equal(P.status(issue.model,'Atlas','onLoanTo','Noor'),'yes');
const resolve=P.transition(issue.source,'resolve',P.matches(issue.model,'resolve')[0]);
a.equal(P.status(resolve.model,'Noor','holds','Atlas'),'yes');
a.equal(P.canonical(P.solve(frame)),before);
a.equal(M.align(frame,'tell Noor requests Atlas',[]).source,'tell Noor requests Atlas');
console.log('Compatible type, object, relation, rule and action alignments passed, including signs, constants, filters, questions, goals and comments.');
const keyword=`type type circle
object type type
object Other type
relation type type type dashed
tell type type Other
rule type: type type ?type -> ?type type type
action action: ?type type Other -> add ! ?type type Other`;
const mapped=align('',keyword,`type type -> new Unit
object type -> new Other
object Other -> new type
relation type -> new arc
rule type -> new copy
action action -> new edit`);
a.match(mapped.source,/object Other Unit/);a.match(mapped.source,/object type Unit/);
a.match(mapped.source,/tell Other arc type/);
a.match(mapped.source,/rule copy: Other arc \?type -> \?type arc Other/);
a.match(mapped.source,/action edit: \?type arc type -> add ! \?type arc type/);
const manual=align('type Tool box','type Tool diamond','type Tool -> Tool');
a.equal(manual.source,'type Tool box');
a.equal(K.merge('type Tool box',manual.source).added.length,0);
a.equal(align('', 'type A circle\nobject constructor A\nobject toString A\nrelation constructor A A solid\ntell constructor constructor toString','object constructor -> new X\nobject toString -> new Y').source.split('\n').at(-1),'tell X constructor Y');
console.log('Simultaneous swaps, same-spelling alignment, namespaces, variables and identifier-like keywords passed.');
for(const invalid of ['unit Person -> A','type Person ->','object ?x -> A','type -A -> B','type A -> B -> C','type A -> B\ntype A -> B','object P -> Q\nobject R -> Q','type A -> '+ 'X'.repeat(29),'type A >> B','relation X -> X & add Y',null,1])a.throws(()=>M.parse(invalid));
for(const invalid of [null,{},[{kind:'type',from:'X',to:5}],[{kind:'type',from:'X',to:'Y',loose:true}],Array(1)])a.throws(()=>M.print(invalid));
a.throws(()=>align(frame,incoming,plan+'\ntype Missing -> Lost'),/Unknown incoming/);
a.throws(()=>align(frame,incoming,plan.replace('Jane -> Noor','Jane -> Atlas').replace('Map -> Atlas','Map -> new NewAtlas')),/Object types differ/);
a.throws(()=>align(frame,incoming,plan.replace('Subscriber -> Member','Subscriber -> Book').replace('Volume -> Book','Volume -> new NewBook')),/Parent types/);
a.throws(()=>align(frame,incoming,plan.replace('wants -> requests','wants -> onLoanTo').replace('borrowedBy -> onLoanTo','borrowedBy -> new another')),/endpoints differ/);
a.throws(()=>align(frame,incoming,plan.replace('change -> issue','change -> inverse')),/overlaps/);
a.throws(()=>align(frame,incoming,plan.replace('mirror -> inverse','mirror -> issue')),/overlaps/);
a.throws(()=>align(frame,incoming,plan.replace('mirror -> inverse','mirror -> renamed').replace('change -> issue','change -> renamed')),/overlaps/);
a.throws(()=>align(frame,incoming.replace('add ?r borrows','add ! ?r borrows'),plan),/definitions differ/);
a.throws(()=>align(frame,incoming.replace('-> ?b borrowedBy','-> ! ?b borrowedBy'),plan),/definitions differ/);
a.throws(()=>align('',keyword,'object type -> new Other'),/Two incoming/);
a.throws(()=>align(frame,'object A Reader','object A -> Noor'),/self-contained/);
a.throws(()=>align('type Tool box','type Tool circle\nobject X Tool','object X -> new Y'),/shapes differ/);
{
 const alpha=align(frame,incoming.replace('rule mirror:?r borrows ?b -> ?b borrowedBy ?r','rule mirror: ?x borrows ?z -> ?z borrowedBy ?x'),plan);
 a.equal(K.merge(frame,alpha.source).skipped.length,10);
}
console.log('Rejected malformed maps, missing sources, duplicate targets, hierarchy, endpoint, object, action and rule conflicts.');
}

{
const base=`type Reading box
object X Reading
object Y Reading
relation exceeds Reading Reading solid
relation follows Reading Reading double
value Start number 20
value Next number 35
value Limit number 50
calc Total add Start Next
test High: Total gt Limit -> X exceeds Y
rule copy: ?x exceeds ?y -> ?x follows ?y
ask X exceeds Y`;
const parallel=`type Kind circle
object Left Kind
object Right Kind
relation beats Kind Kind dashed
value add number 20   # add is the name
value gt number 35
value Cap number 50
calc Left add add gt
test Left : Left gt Cap->Left beats Right  # comparison
ask Left beats Right`;
const map=`type Kind -> Reading
object Left -> X
object Right -> Y
relation beats -> exceeds
value add -> Start
value gt -> Next
value Cap -> Limit
value Left -> Total
test Left -> High`;
const {source,log}=M.align(base,parallel,M.parse(map));
a.equal(log.length,9);
a.match(source,/calc Total add Start Next/);
a.match(source,/test High: Total gt Limit -> X exceeds Y # comparison/);
a.match(source,/value Start number 20 # add is the name/);
const unchanged=K.merge(base,parallel,{map});
a.equal(unchanged.source,base);a.equal(unchanged.added.length,0);a.equal(unchanged.skipped.length,10);
a.equal(P.status(unchanged.model,'X','follows','Y'),'yes');
const namespaced=K.prefix(base,parallel,'East');
a.match(namespaced,/calc East_Left add East_add East_gt/);
a.match(namespaced,/test East_Left: East_Left gt East_Cap -> East_Left East_beats East_Right/);
a.match(namespaced,/value East_add number 20 # add is the name/);
const joined=K.merge(base,namespaced);
a.equal(joined.model.values.length,8);a.equal(joined.model.tests.length,2);
a.equal(P.status(joined.model,'East_Left','East_beats','East_Right'),'yes');
a.equal(joined.added.length,10);a(joined.added.every(x=>typeof x==='string'&&x.length>0));
const m=P.solve(base+'\ndeny X exceeds Y');
a.equal(P.status(m,'X','exceeds','Y'),'both');
for(const mode of ['schema','vocabulary','full']){
 const text=K.extract(m,mode);
 a(!text.includes('tell X exceeds Y'));
 const reloaded=P.solve(text);
 const schema=mode==='schema';
 a.equal(reloaded.values.length,schema?0:4);a.equal(reloaded.tests.length,schema?0:1);
 a.equal(reloaded.rules.length,1);a.equal(reloaded.objects.length,schema?0:2);
 a.equal(P.status(reloaded,'X','exceeds','Y'),schema?'unknown':mode==='full'?'both':'yes');
}
const neg=K.merge(base,parallel.replace('Cap number 50','Cap number 90'),{map:map.replace('Cap -> Limit','Cap -> new Higher').replace('Left -> High','Left -> new Again')});
a.equal(neg.model.tests.length,2);
a.equal(P.status(neg.model,'X','exceeds','Y'),'both');
a.equal(neg.model.facts.find(f=>f.neg).proof.test,'Again');
for(const wrong of [
 parallel.replace('number 20','number 25'),
 parallel.replace('add add gt','add gt add'),
 parallel.replace('Left gt Cap','Left ge Cap'),
 parallel.replace('Left beats Right','Right beats Left')
])a.throws(()=>K.merge(base,wrong,{map}),/definitions differ/);
a.throws(()=>K.merge(base,'value Total number 55'),/Conflicting definition of value Total/);
a.throws(()=>K.merge(base,'calc Limit add Start Next'),/Conflicting definition of value Limit/);
a.throws(()=>K.merge(base,'test High: Total lt Limit -> X exceeds Y'),/Conflicting definition of test High/);
a.throws(()=>K.prefix(base+'\nvalue Foo_Start number 20',base,'Foo'),/already exists/);
a.throws(()=>K.prefix(base+'\ntest Foo_High: Total lt Limit -> X exceeds Y',base,'Foo'),/already exists/);
a.throws(()=>M.align('',base,M.parse('value Total -> Start')),/Two incoming/);
a.throws(()=>M.parse('calc Total -> Foo'));
console.log('Numeric pack alignment, shared literals and calculations, tests, conflicts, export modes and namespaces passed.');
const varied=`type Place hexagon
object Home Place
object Garden Place
relation opens Place Place solid
value Bell instant 2028-02-29T23:59Z
value Delta duration 60
calc Later shift Bell Delta
value Chance probability 0.75
calc Other complement Chance
test Open: Bell lt Later -> Garden opens Home
test Stay: Other gt Chance -> Home opens Garden`;
const fresh=K.prefix('',varied,'My');
a.match(fresh,/value My_Bell instant 2028-02-29T23:59Z/);
a.match(fresh,/calc My_Other complement My_Chance/);
const opt=M.align('',varied,M.parse('value Bell -> new Start\nvalue Chance -> new Rain\nvalue Other -> new Dry'));
a.match(opt.source,/test Stay: Dry gt Rain -> Home opens Garden/);
a.match(opt.source,/calc Later shift Start Delta/);
a.match(opt.source,/calc Dry complement Rain/);
a.equal(P.status(P.solve(opt.source),'Garden','opens','Home'),'yes');
a.equal(P.status(P.solve(opt.source),'Home','opens','Garden'),'no');
a.equal(K.merge(fresh,fresh).added.length,0);
console.log('Unary probability, duration, UTC leap-day input and date-time calculations survived both naming routes.');
}
