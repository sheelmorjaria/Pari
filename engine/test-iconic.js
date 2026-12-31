// Validate the coded grammar and board projection independently of the renderer.
// This suite does not measure how people interpret the figures.
'use strict';
const a=require('node:assert/strict');
const {Pari:P,Iconic:I,Signs:G}=require(process.argv[2]||'./pari.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const signs=doc=>doc.model.facts.map(f=>f.key).sort();
const status=(doc,k)=>P.status(doc.model,...k.split(' '));
function roundtrip(text){
  const one=I.parse(text),tuple=clone(one.packet),two=I.decode(tuple);
  a.deepEqual(one.packet,tuple,'The decoder must leave the input intact.');
  a.deepEqual(two.packet,tuple);
  a.deepEqual(two.text,one.text);
  a.deepEqual(two.source,one.source);
  a.deepEqual(two.frame,one.frame);
  a.deepEqual(two.roles,one.roles);
  a.deepEqual(two.stamps,one.stamps);
  a.deepEqual(two.claims,one.claims);
  a.deepEqual(two.model,one.model);
  a.deepEqual(I.parse(two.text).packet,one.packet);
  return one;
}
const sample=roundtrip(I.sample),head=sample.packet.header.join('\n');
const marks=[
  ['S1','+',['ticks',4,1,5]],
  ['S2','+',['pulse',4,2,5]],
  ['S3','sector',6,'0.72',5],
  ['S4','+',['target',1,3,6]],
  ['S5','gate',['pulse',4,2,5],['shaft',5,4,6]],
  ['S6','steps',1,'S2',4]
];
a.deepEqual(sample.packet.marks,marks);
a.deepEqual(sample.roles,['Person','Event','Place','Record']);
a.deepEqual(sample.frame,{observer:'Noor',site:'Quay',basis:'Log',start:'2027-01-01T08:00Z',end:'2027-01-01T09:00Z'});
a.deepEqual(signs(sample),['Noor intends Leave','Open permits Leave','Signal before Open','Signal triggers Open']);
const permit=sample.model.facts.find(x=>x.key==='Open permits Leave');
a.equal(permit.proof.rule,'S5');a.deepEqual(permit.proof.keys,['Signal triggers Open']);

// Exhaust all subsets of the six claims. A rating without a target and
// an empty document are invalid. Otherwise S2 AND S5, exactly, fire S5.
const lines=sample.claims.map(c=>c.line);
let accepted=0,rejected=0;
for(let mask=0;mask<64;mask++){
  const has=i=>!!(mask&(1<<(i-1)));
  const text=[head,...lines.filter((_,i)=>has(i+1))].join('\n');
  if(!mask||(has(6)&&!has(2))){a.throws(()=>I.parse(text));rejected++;continue}
  const d=roundtrip(text),expected=[];
  if(has(1))expected.push('Signal before Open');
  if(has(2))expected.push('Signal triggers Open');
  if(has(4))expected.push('Noor intends Leave');
  if(has(2)&&has(5))expected.push('Open permits Leave');
  a.deepEqual(signs(d),expected.sort(),'Unexpected inference at subset '+mask);
  a.deepEqual(d.packet.marks,marks.filter((_,i)=>has(i+1)));accepted++;
}
a.deepEqual([accepted,rejected],[47,17]);
const temporal=roundtrip([head,lines[0],lines[4]].join('\n'));
const causal=roundtrip([head,lines[1],lines[4]].join('\n'));
a.equal(status(temporal,'Open permits Leave'),'unknown');
a.equal(status(causal,'Open permits Leave'),'yes');
a.equal(status(causal,'Signal before Open'),'unknown');
const denial=roundtrip(I.sample.replace('say S2','deny S2'));
a.deepEqual(denial.packet.marks[1],['S2','×',['pulse',4,2,5]]);
a.equal(status(denial,'Signal triggers Open'),'no');
a.equal(status(denial,'Open permits Leave'),'unknown');
const conflict=roundtrip(I.sample+'\ndeny S7 Signal triggers Open');
a.equal(status(conflict,'Signal triggers Open'),'both');
a.equal(status(conflict,'Open permits Leave'),'yes');
console.log('All 64 subsets of the harbour claims checked. The causal premise activates the gate. Temporal order alone does not.');

// The same statement and event remain the referents of confidence and chance.
for(let level=0;level<=5;level++)for(const p of ['0','1/3','0.7','1']){
  const updated=roundtrip(I.sample.replace('0.72',p).replace('Noor S2 4','Noor S2 '+level));
  a.deepEqual(updated.packet.marks[5],['S6','steps',1,'S2',level]);
  a.deepEqual(updated.packet.marks[2],['S3','sector',6,p,5]);
  a.deepEqual(signs(updated),signs(sample));
}
const unconditional=roundtrip(I.sample.replace('0.72 given Open','1/3'));
a.deepEqual(unconditional.packet.marks[2],['S3','sector',6,'1/3',0]);
const local=roundtrip(I.sample.replace('08:05Z','10:05+02:00').replace('08:07Z','03:07-05:00'));
a.deepEqual(local.stamps,sample.stamps);
const typed=roundtrip(I.sample.replace('object Noor Person','type Pilot diamond extends Person\nobject Noor Pilot'));
a.deepEqual(typed.packet.marks,marks);
const names=roundtrip(I.sample.replaceAll('Noor','Ola').replaceAll('Event','Occurrence').replaceAll('triggers','starts'));
a.deepEqual(names.packet.marks,marks);a.equal(status(names,'Signal starts Open'),'yes');
a.equal(status(names,'Open permits Leave'),'yes');
console.log('Reference frames, fixed offsets, subtypes, local keys, explicit denials, exact fractions and all six confidence levels passed.');

const malformed=[
  ['context Harbour',''],['context Harbour','context Harbour\ncontext Canal'],
  ['frame Noor Quay Log','frame Unknown Quay Log'],['frame Noor Quay Log','frame Quay Noor Log'],
  ['frame Noor Quay Log','frame Noor Quay Open'],['09:00Z','08:00Z'],['09:00Z','07:59Z'],
  ['08:05Z','07:55Z'],['08:07Z','09:01Z'],['08:07Z','08:03Z'],['08:05Z','08:07Z'],
  ['08:05Z','10:05+14:15'],['at Signal','at Noor'],['at Open','at Signal'],
  ['at Signal 2027-01-01T08:05Z',''],['roles Person Event Place Record','roles Person Event Place Place'],
  ['roles Person Event Place Record','roles Person Event Place File'],['type Event capsule','type Event capsule extends Person'],
  ['allow cause triggers Event Event','allow cause triggers Person Event'],
  ['allow cause triggers Event Event','allow cause before Event Event'],
  ['allow intent intends Person Event','allow intent intends Event Event'],
  ['allow time before Event Event','allow time before Event Person'],
  ['allow probability',''],['allow if',''],['allow confidence',''],
  ['allow probability','allow probability\nallow probability'],
  ['say S2 Signal triggers Open','say S2 Signal starts Open'],
  ['say S2 Signal triggers Open','say S2 Quay triggers Open'],
  ['say S1','say S2'],['say S1','say ?x'],['chance S3 Leave','chance S3 Noor'],
  ['0.72','1.01'],['0.72','-0.1'],['0.72','1/0'],['given Open','given Noor'],['given Open','given Leave'],
  ['Noor S2 4','Quay S2 4'],['Noor S2 4','Noor S9 4'],['Noor S2 4','Noor S6 4'],
  ['Noor S2 4','Noor S2 6'],['Noor S2 4','Noor S2 -1'],['Noor S2 4','Noor S2 1/2'],
  ['-> Open permits Leave','-> Open before Signal'],['-> Open permits Leave','-> Leave before Signal'],
  ['-> Open permits Leave','-> Open permits Log'],['-> Open permits Leave','-> Open permits Leave & Noor intends Leave']
];
for(const [from,to] of malformed){
  a(I.sample.includes(from),from);
  a.throws(()=>I.parse(I.sample.replace(from,to)),from+' became '+to);
}
a.throws(()=>I.parse(I.sample+'\nallow link also Event Event'));
a.throws(()=>I.parse(I.sample+'\nconfidence S7 Noor S6 3'));
a.throws(()=>I.parse(head+'\n'+Array.from({length:49},(_,i)=>'chance Q'+i+' Open 0.7').join('\n')));
a.throws(()=>I.parse('x'.repeat(60001)));

// Corrupt a single part of an otherwise valid packet. Array lengths, index
// types, operator signatures and independent metadata constraints all matter.
const corrupt=[
  p=>p.reference='Another observer',
  p=>p.header.pop(),p=>p.header.push('say Extra Noor intends Leave'),
  p=>p.header[0]+='\ncontext Second',p=>p.header[0]='context   Harbour',
  p=>p.header[2]=p.header[2].replace('Noor','Quay'),
  p=>p.header=p.header.filter(x=>x!=='allow probability'),
  p=>p.marks[0][2][0]='pulse',p=>p.marks[1][2][0]='ticks',p=>p.marks[1][2][2]=1,
  p=>p.marks[3][2][1]=2,p=>p.marks[4][2][1]=0,p=>p.marks[4][3][2]=99,
  p=>p.marks[4][2][2]='2',p=>p.marks[0][2][1]=1.5,p=>p.marks[0][2].push(0),
  p=>p.marks[2][2]=1,p=>p.marks[2][3]='2',p=>p.marks[2][3]=0.72,p=>p.marks[2][4]=1,
  p=>p.marks[5][2]=2,p=>p.marks[5][3]='Missing',p=>p.marks[5][3]='S6',p=>p.marks[5][4]=12,
  p=>p.marks[5][4]='4',p=>p.marks[0][0]='S2',p=>p.marks[1][1]='unknown',
  p=>p.marks[0].push('unread'),p=>p.marks[0][0]+='\nsay X Signal triggers Open'
];
for(const mutate of corrupt){
  const packet=clone(sample.packet);mutate(packet);
  a.throws(()=>I.decode(packet),String(mutate));
}
for(const bogus of [null,{},[],{header:[],marks:[]},{header:[1],marks:marks},{header:sample.packet.header,marks:[null]}])
  a.throws(()=>I.decode(bogus));
console.log('Malformed context, statement, operator, reference and metadata probes rejected.');

// Only original Pari sheets can be read. Regeneration must reproduce both
// the declared context and the visible drawing, including local key labels.
for(const style of ['icons','fused'])for(const d of [sample,causal,temporal,denial,conflict,unconditional,typed,names,local]){
  const svg=G.sheet(d.packet,style);
  a(!/\b(?:NaN|undefined|Infinity)\b/.test(svg));
  const restored=G.read(svg);
  a.deepEqual(restored.packet,d.packet);
  a.deepEqual(signs(restored),signs(d));
  a.equal(G.sheet(restored.packet,style),svg);
}
const sheet=G.sheet(sample.packet,'icons');
const metadata=/<metadata id="pari6">([^<]+)<\/metadata>/;
const raw=metadata.exec(sheet)[1];
const inner=JSON.parse(decodeURIComponent(raw));
a.deepEqual(inner.packet,sample.packet);
for(const change of [
  d=>d.form='fused',
  d=>d.form='words',
  d=>d.packet.header[0]='context Dock',
  d=>d.packet.header[2]=d.packet.header[2].replace('Noor','Open'),
  d=>d.packet.marks[0][2][0]='pulse',
  d=>d.packet.marks[1][1]='×',
  d=>d.packet.marks[2][3]='0.73',
  d=>d.packet.marks[5][4]=2,
  d=>d.packet.unused='extra'
]){
  const data=clone(inner);change(data);
  const stale=sheet.replace(raw,encodeURIComponent(JSON.stringify(data)));
  a.notEqual(stale,sheet);
  a.throws(()=>G.read(stale));
}
for(const bad of [sheet.replace(metadata,''),sheet.replace(raw,'%'),sheet.replace(raw,'{}'),
  sheet.replace('>O4<','>O5<'),sheet.replace('Harbour','Dock'),sheet.replace('</svg>','<g/></svg>')]){
  a.notEqual(bad,sheet);
  a.throws(()=>G.read(bad));
}
a.throws(()=>G.sheet(sample.packet,'words'));
console.log('18 context sheets round-tripped. Changed graphics, stale metadata and unknown packet keys rejected.');

a.throws(()=>I.parse(I.sample+'\nchance Q Open 0'),/conditioning/);
{
 const d=I.parse(head+'\n'+lines[0]);
 const sheet=G.sheet(d.packet,'icons');
 const match=metadata.exec(sheet)[1],obj=JSON.parse(decodeURIComponent(match));
 obj.packet.header=obj.packet.header.filter(x=>x!=='allow confidence');
 a.throws(()=>G.read(sheet.replace(match,encodeURIComponent(JSON.stringify(obj)))));
}
