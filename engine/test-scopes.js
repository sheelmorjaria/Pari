// Software verification. Each expected state comes from independent bit masks.
// A one bit represents positive evidence, a two bit represents a denial.
'use strict';
const a=require('node:assert/strict');
const {Scopes:S}=require(process.argv[2]||'./pari.js');
const clone=v=>JSON.parse(JSON.stringify(v));
const four=['unknown','yes','no','both'];
function roundtrip(text){
 const doc=S.parse(text), packet=clone(doc.packet), decoded=S.decode(packet);
 a.deepEqual(packet,doc.packet,'Decoding modified the packet.');
 a.deepEqual(decoded.packet,doc.packet,'The decoded grammar changed its geometry.');
 a.equal(decoded.text,doc.text,'The decoded grammar changed its normalized text.');
 a.deepEqual(S.parse(decoded.text).packet,packet,'The normalized reading changed its geometry.');
 return doc;
}
const header=`context Terminal
roles Person Event Place Record
frame Ari Pier Journal 2027-02-01T09:00Z 2027-02-01T12:00Z
type Person circle
type Observer hexagon extends Person
type Event capsule
type Voyage triangle extends Event
type Place hexagon
type Record box
object Ari Observer
object Bea Person
object Cam Person
object Pier Place
object Cove Place
object Journal Record
object Interview Record
object Signal Event
object Rise Event
object Sail Voyage
object Dock Event`;
const key=header+`
allow occurs
allow possible
allow belief
allow plan
allow report
allow if
allow probability
allow confidence
allow time precedes Event Event
allow cause starts Event Event
allow link permits Event Event
allow intent seeks Person Event`;
const model=(...rows)=>[key,...rows].filter(Boolean).join('\n');
const state=(doc,context,what,answer,inside=false)=>{
 const seen=S.status(doc,context,what,inside);
 a.equal(seen,answer,[context,what,inside?'local':'effective',answer,'vs',seen,doc.text].join(' '));
};
const node=(doc,id)=>{
 const v=doc.nodes.filter(n=>n.id===id);
 a.equal(v.length,1,'Expected one node named '+id);
 return v[0];
};
const frame=(doc,id,observer,site='Pier',basis='Journal',start='09:00',end='12:00')=>{
 a.deepEqual(node(doc,id).frame,{observer,site,basis,start:'2027-02-01T'+start+'Z',end:'2027-02-01T'+end+'Z'});
};
const refs=model(
 'happens H Signal',
 'scope Other possible',
 'frame Bea Cove Interview 2027-02-01T11:00+01:00 2027-02-01T11:30+01:00',
 'absent H Signal',
 'scope B belief Cam',
 'happens H Rise',
 'scope Future plan Ari',
 'happens H Sail',
 'end','end',
 'scope R report Bea',
 'happens H Dock',
 'end','end',
 'scope Else belief Ari','absent H Rise','end'
);
const refDoc=roundtrip(refs);
a.equal(refDoc.nodes.length,6);
a.equal(node(refDoc,'Terminal').kind,'record');
frame(refDoc,'Terminal','Ari');frame(refDoc,'Else','Ari');
for(const [id,agent] of [['Other','Bea'],['B','Cam'],['Future','Ari'],['R','Bea']]){
 frame(refDoc,id,agent,'Cove','Interview','10:00','10:30');
}
const expected={
 Terminal:[1,0,0,0], Other:[2,0,0,0], B:[0,1,0,0],
 Future:[0,0,1,0], R:[0,0,0,1], Else:[0,2,0,0]
};
for(const [id,row] of Object.entries(expected)){
 a.equal(node(refDoc,id).active,true);
 ['Signal','Rise','Sail','Dock'].forEach((o,i)=>state(refDoc,id,o,four[row[i]]));
}
const renamed=roundtrip(refs.replaceAll('Person','Reader').replaceAll('Event','Episode').replaceAll('Voyage','Trip').replaceAll('Signal','Call').replaceAll('Cam','Dana'));
state(renamed,'Terminal','Call','yes');state(renamed,'Other','Call','no');
frame(renamed,'B','Dana','Cove','Interview','10:00','10:30');
console.log('Nested reference frames, time offsets, role subtypes, local IDs and observer changes passed.');

// Exhaust the independent evidence for a recorded signal, a private signal,
// private sailing evidence, and a hypothetical signal. A rule may use one
// matching sign in a dispute. Only undisputed evidence enables a belief guard.
function signed(event,bits){
 return [(bits&1)&&'happens Y'+event+' '+event,(bits&2)&&'absent N'+event+' '+event].filter(Boolean).join('\n');
}
const ordered=['if DockRule Sail -> Dock','if SailRule Rise -> Sail','if Up Signal -> Rise',
 'if Down !Signal -> !Rise','if NoSail !Rise -> !Sail','if NoDock !Sail -> !Dock'];
for(let cases=0;cases<256;cases++){
 const root=cases&3,belief=(cases>>2)&3,trip=(cases>>4)&3,world=(cases>>6)&3;
 const input=model(
  signed('Signal',root),
  'scope Local belief Bea',...ordered,signed('Signal',belief),signed('Sail',trip),
  'scope Inner belief Cam when Rise','happens In Dock','end',
  'scope Neg belief Cam when !Rise','absent Out Dock','end','end',
  'scope World possible',signed('Signal',world),'end',
  'scope Plus belief Bea when Signal','happens Act Sail',
  'scope Deep belief Cam when Sail','absent Stop Dock','end','end',
  'scope Minus belief Bea when !Signal','happens Act Sail','end',
  'scope Copy report Cam','take Signal','end'
 );
 const d=cases%17===0?roundtrip(input):S.parse(input);
 state(d,'Terminal','Signal',four[root]);state(d,'Terminal','Sail','unknown');
 state(d,'Terminal','Dock','unknown');
 state(d,'Local','Signal',four[belief]);state(d,'Local','Rise',four[belief]);
 state(d,'Local','Sail',four[belief|trip]);state(d,'Local','Dock',four[belief|trip]);
 state(d,'World','Signal',four[world]);state(d,'World','Sail','unknown');
 state(d,'Copy','Signal',four[root]);state(d,'Copy','Rise','unknown');
 const branches=[['Inner',belief===1,'Dock','yes'],['Neg',belief===2,'Dock','no'],
  ['Plus',root===1,'Sail','yes'],['Minus',root===2,'Sail','yes'],['Deep',root===1,'Dock','no']];
 for(const [id,on,event,inside] of branches){
  a.equal(node(d,id).active,on,[cases,id,'guard'].join(' '));
  state(d,id,event,on?inside:'inactive');state(d,id,event,inside,true);
  state(d,id,'Signal','unknown',true);
 }
}
console.log('256 independent evidence combinations passed for local rules, signed guards, inactive descendants, take and sibling isolation.');

// A person's rule about the world and a world-dependent attribution of a
// belief have different scopes. In each case the other premise is absent.
for(const [seen,privateSignal] of [[1,0],[0,1],[1,1],[0,0]]){
 const x=roundtrip(model(signed('Signal',seen),
  'scope BRule belief Bea',signed('Signal',privateSignal),'if Add Signal -> Sail','end',
  'scope BGuard belief Bea when Signal','happens Add Sail','end'));
 state(x,'BRule','Sail',privateSignal?'yes':'unknown');
 state(x,'BGuard','Sail',seen?'yes':'inactive');
 state(x,'Terminal','Sail','unknown');
}
const an=roundtrip(model(
 'happens H Signal','scope Agent belief Ari','absent N Signal',
 'scope Reported belief Bea','take Signal','end','end',
 'scope Direct belief Bea','take Signal','end'));
state(an,'Reported','Signal','no');state(an,'Direct','Signal','yes');
state(an,'Terminal','Signal','yes');
const swapped=roundtrip(an.text.replace('belief Ari','belief Cam'));
frame(swapped,'Agent','Cam');frame(swapped,'Reported','Bea');
state(swapped,'Reported','Signal','no');
console.log('Conditional belief scope, belief in a conditional and nested attribution remained distinct.');

// The output of a parent rule is available through take. Edits can withdraw
// that proof without deleting independent child evidence. Re-evaluate from text.
for(let bits=0;bits<4;bits++){
 const d=roundtrip(model(
  signed('Signal',bits),'if X Signal -> Rise','if Y !Signal -> !Rise',
  'scope Log report Ari','take Rise','absent Z Rise','if L !Rise -> Dock',
  'scope Trip possible','take Rise','if M Rise -> Sail','end','end',
  'scope Test belief Cam when Rise','happens H Dock','end'));
 state(d,'Terminal','Rise',four[bits]);state(d,'Log','Rise',four[bits|2]);
 state(d,'Log','Dock','yes');state(d,'Trip','Dock','unknown');
 state(d,'Trip','Rise',four[bits|2]);state(d,'Trip','Sail',bits&1?'yes':'unknown');
 state(d,'Test','Dock',bits===1?'yes':'inactive');
}
const cycle=roundtrip(model('if Back Dock -> Signal','if Round Signal -> Dock',
 'scope Alt possible','happens H Dock','end'));
state(cycle,'Terminal','Signal','unknown');state(cycle,'Terminal','Dock','unknown');
state(cycle,'Alt','Signal','unknown');
console.log('Live imports, signed derived premises, unsupported cycles and fresh evaluation passed.');

// Reuse the relation grammar without conflating an event's timestamp,
// probability, an agent's intention or a causal assertion with occurrence.
const recordRows=[
 'at Signal 2027-02-01T09:10Z','at Rise 2027-02-01T09:12Z',
 'say S1 Signal precedes Rise','say S2 Signal starts Rise',
 'if S3 Signal starts Rise -> Rise permits Sail',
 'say S4 Ari seeks Sail','chance S5 Sail 1','confidence S6 Ari S2 5'
];
const relationDoc=roundtrip(model(...recordRows,'scope ObserverCopy report Bea',
 'at Rise 2027-02-01T09:10Z','at Signal 2027-02-01T09:12Z',
 'say S1 Rise precedes Signal','deny S2 Signal starts Rise',
 'if S3 Signal starts Rise -> Rise permits Sail','chance S5 Sail 0',
 'confidence S6 Bea S2 1','end'));
const evidence=(d,id)=>new Set(node(d,id).model.facts.map(f=>f.key));
const rootFacts=evidence(relationDoc,'Terminal'),reportFacts=evidence(relationDoc,'ObserverCopy');
for(const fact of ['Signal precedes Rise','Signal starts Rise','Rise permits Sail','Ari seeks Sail']){
 a(rootFacts.has(fact));a(!reportFacts.has(fact));
}
for(const fact of ['Rise precedes Signal','! Signal starts Rise']){
 a(!rootFacts.has(fact));a(reportFacts.has(fact));
}
for(const id of ['Terminal','ObserverCopy'])for(const what of ['Signal','Rise','Sail'])state(relationDoc,id,what,'unknown');
console.log('Temporal claims, probability, confidence, intention and causal evidence remained local and distinct from occurrence.');

// Scope boundaries, observer checks and permissions apply equally when a
// guard is closed. A malformed claim cannot be hidden in a dormant branch.
const dormant=(...rows)=>['scope Sleeping belief Cam when Signal',...rows,'end'].join('\n');
const invalid=[
 'scope Lost possible','scope A belief Bea\nend\nend','end','scope Terminal possible\nend',
 'scope S possible\nscope S possible\nend\nend',
 'scope S report Ari\nend\nscope S belief Cam\nend',
 'scope S report\nend','scope S plan Rise\nend','scope S belief Pier\nend',
 'scope S unknown Bea\nend','scope S belief Unknown\nend','scope S belief Bea when Ari\nend',
 'scope S belief Bea when !!Rise\nend','scope S belief Bea when Lost\nend',
 'scope S belief Bea when\nend','scope S belief Bea extra\nend',
 'scope S belief Bea\nframe Cam Pier Journal 2027-02-01T09:00Z 2027-02-01T09:30Z\nend',
 'scope S possible\nframe Bea Pier Rise 2027-02-01T09:00Z 2027-02-01T09:30Z\nend',
 'scope S possible\nframe Bea Pier Journal 2027-02-01T09:30Z 2027-02-01T09:00Z\nend',
 'happens Q Signal\nabsent Q Signal','happens Q Unknown','happens Q Cam','absent Q Pier',
 'happens Q Signal extra','absent Q Signal extra','if T Rise -> Unknown','if T Cam -> Rise',
 'if T Rise -> !Pier','if T !Signal ->','if T Signal -> Rise Dock','if T Rise -> !!Sail',
 'take Rise','scope A possible\ntake Journal\nend','scope A possible\ntake Unknown\nend',
 'at Signal 2027-02-01T09:10Z\nat Rise 2027-02-01T09:12Z\nscope A possible\nsay X Signal precedes Rise\nend',
 'say Parent Ari seeks Sail\nscope A belief Bea\nconfidence C Bea Parent 5\nend',
 dormant('happens X Cam'),dormant('take Pier'),dormant('absent X Missing'),
 dormant('at Signal 2027-02-01T13:00Z','happens C Signal'),dormant('if T Rise -> Unknown')
];
for(const bad of invalid)a.throws(()=>S.parse(model(bad)),bad);
const privileges=[
 ['possible','scope A possible\nend'],['report','scope A report Cam\nend'],
 ['plan','scope A plan Bea\nend'],['belief','scope A belief Ari\nend'],
 ['occurs','happens H Signal'],['occurs','absent H Signal'],['occurs','if T Signal -> Sail'],
 ['if','if T Signal -> Sail'],['if',dormant('happens S Rise')]
];
for(const [priv,text] of privileges){
 const allowed=model(text);
 S.parse(allowed);
 const bad=allowed.replace('allow '+priv+'\n','');
 a.notEqual(allowed,bad);a.throws(()=>S.parse(bad),'missing '+priv+' for '+text);
}
a.throws(()=>S.decode({...refDoc.packet,unknownOperator:1}));
for(const v of [null,[],{},true,0,'A'])a.throws(()=>S.decode(v));
console.log(invalid.length+' malformed documents and '+privileges.length+' missing permissions rejected.');

// Moving a subtree must re-evaluate its references, parent-dependent guard,
// and explicit imports, without moving evidence into either surrounding box.
const base=roundtrip(model('happens H Signal','absent N Rise',
 'scope Old report Bea',
 'frame Bea Cove Interview 2027-02-01T10:00Z 2027-02-01T11:30Z',
 'absent N Signal','happens H Rise',
 'scope Moved belief Cam when Signal','take Rise','if Q Rise -> Dock',
 'scope Child plan Bea','take Dock','end','end','end',
 'scope New possible','take Signal','take Rise','end'));
function change(d,id,edit){
 const before=clone(d.packet),out=S.alter(d,id,edit);
 a.deepEqual(d.packet,before,'An edit modified the initial geometry.');
 a.deepEqual(roundtrip(out.text).packet,out.packet,'Edited geometry and reading disagree.');
 return out;
}
function refuse(d,id,edit){
 const before=clone(d.packet),text=d.text;
 a.throws(()=>S.alter(d,id,edit),JSON.stringify(edit));
 a.deepEqual(d.packet,before);a.equal(d.text,text);
}
state(base,'Moved','Rise','inactive');state(base,'Moved','Rise','yes',true);
state(base,'Child','Dock','inactive');state(base,'Child','Dock','yes',true);
frame(base,'Moved','Cam','Cove','Interview','10:00','11:30');
const moved=change(base,'Moved',{op:'move',parent:'New'});
a.deepEqual(node(moved,'Child').path,['Terminal','New','Moved','Child']);
frame(moved,'Moved','Cam');frame(moved,'Child','Bea');
state(moved,'Moved','Rise','no');state(moved,'Moved','Dock','unknown');
state(moved,'Child','Dock','unknown');state(moved,'Old','Rise','yes');
state(moved,'New','Rise','no');state(moved,'Terminal','Rise','no');
const reversed=change(moved,'Moved',{op:'move',parent:'Old'});
a.deepEqual(reversed.packet,base.packet);
const open=change(base,'Moved',{op:'guard',when:'Signal',negative:true});
state(open,'Moved','Rise','yes');state(open,'Child','Dock','yes');
const closed=change(open,'Old',{op:'set',event:'Signal',value:'both'});
state(closed,'Moved','Rise','inactive');state(closed,'Child','Dock','inactive');
const unconditional=change(closed,'Moved',{op:'guard',when:''});
state(unconditional,'Child','Dock','yes');
const independent=change(unconditional,'Moved',{op:'take',event:'Rise'});
state(independent,'Moved','Rise','unknown');state(independent,'Child','Dock','unknown');
state(independent,'Old','Rise','yes');
const made=change(independent,'Moved',{op:'add',id:'Pending',kind:'belief',agent:'Ari',when:'Rise'});
state(made,'Pending','Signal','inactive');
const live=change(made,'Moved',{op:'take',event:'Rise'});
state(live,'Pending','Signal','unknown');
const imported=change(live,'Moved',{op:'set',event:'Rise',value:'both'});
state(imported,'Moved','Rise','both');state(imported,'Pending','Signal','inactive');
const retained=change(imported,'Moved',{op:'take',event:'Rise'});
state(retained,'Moved','Rise','both');
const cleared=change(imported,'Moved',{op:'set',event:'Rise',value:'unknown'});
state(cleared,'Moved','Rise','yes');state(cleared,'Pending','Signal','unknown');
a.deepEqual(cleared.packet,live.packet);
for(const [id,edit] of [
 ['Moved',{op:'move',parent:'Moved'}],['Old',{op:'move',parent:'Child'}],
 ['Terminal',{op:'move',parent:'Child'}],['Moved',{op:'move',parent:'Unknown'}],
 ['Old',{op:'guard',when:'Signal'}],['Moved',{op:'guard',when:'Ari'}],
 ['Child',{op:'take',event:'Ari'}],['Terminal',{op:'take',event:'Signal'}],
 ['Moved',{op:'add',kind:'belief',agent:'Journal',id:'Else'}],
 ['Moved',{op:'add',kind:'possible',id:'New'}],['New',{op:'add',kind:'record',id:'Other'}],
 ['Missing',{op:'set',event:'Signal',value:'yes'}],['Old',{op:'set',event:'Signal',value:'uncertain'}]
])refuse(base,id,edit);
console.log('Movement, local edits, changing guards, new frames, live transfer, cycle prevention and rejected edits passed.');

// Measure both sides of the advertised frame and claim budgets.
const chain=n=>model(...Array.from({length:n},(_,i)=>'scope N'+i+' possible'),...Array(n).fill('end'));
const siblings=n=>model(...Array.from({length:n},(_,i)=>'scope K'+i+' possible\nend'));
const claims=n=>Array.from({length:n},(_,i)=>'if F'+i+' Rise -> Sail').join('\n');
const many=n=>model(...Array.from({length:5},(_,i)=>'scope K'+i+' possible\n'+claims(48)+'\nend'),'scope Last possible',claims(n),'end');
for(const [legal,overflow] of [[chain(6),chain(7)],[siblings(31),siblings(32)],[model(claims(48)),model(claims(49))],[many(0),many(1)]]){
 roundtrip(legal);a.throws(()=>S.parse(overflow));
}
for(const [id,parent] of [['Old','Other'],['New','Old']]){
 const packet=clone(base.packet);
 packet.root.children.find(q=>q.id===id).parent=parent;
 a.throws(()=>S.decode(packet));
}
for(const fn of [
 p=>p.version=8,p=>p.root.box='cut',p=>p.root.agent=1,p=>p.root.guard=8,
 p=>p.root.children[0].agent=1,p=>p.root.children[0].box='doubleBad',
 p=>p.root.children[0].children[0].guard=1,p=>p.root.children[0].children[0].guard='8',
 p=>p.root.children[0].children[0].marks[0][1]=0,p=>p.root.marks[0].push(0),
 p=>p.root.children[1].id='Old',p=>p.key.push('allow occurs')
]){
 const packet=clone(base.packet);fn(packet);a.throws(()=>S.decode(packet),String(fn));
}
console.log('Depth 6, 32 frames, 48 local claims and 240 total claims passed at their limits. Excess sizes and malformed packets rejected.');
