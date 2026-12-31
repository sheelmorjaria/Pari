'use strict';
// Rebuilding an SVG checks the structured representation, independently of human perception.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Scopes:S,Atlas:A,Iconic:I}=require(process.argv[2]||'./pari.js');
const copy=x=>JSON.parse(JSON.stringify(x)), root=S.parse(S.sample), initial=JSON.stringify(root.packet);
let count=0;
function round(d){
 for(const mode of ['fused','icons']){
   const svg=A.sheet(d.packet,mode);
   a(!/\b(?:NaN|undefined|Infinity)\b/.test(svg));
   const read=A.read(svg);
   a.deepEqual(read.packet,d.packet);
   a.equal(read.text,d.text);a.equal(A.sheet(read.packet,mode),svg);
   a.deepEqual(read.nodes.map(n=>n.model.facts),d.nodes.map(n=>n.model.facts));count++;
 }
}
for(const s of [S.sample,S.readings,S.third]){
 const d=S.parse(s);round(d);
 const file=n=>path.resolve(__dirname,'..','scenarios',d.name+n);
 if(!process.argv[2]){
   a.equal(fs.readFileSync(file('.worlds.txt'),'utf8').trim(),d.text);
   for(const [suffix,mode] of [['.worlds.svg','fused'],['-icons.worlds.svg','icons']])a.equal(fs.readFileSync(file(suffix),'utf8').trim(),A.sheet(d.packet,mode));
 }
}
const old=I.parse(I.sample);const legacy=S.parse(I.sample);round(legacy);
a.deepEqual(legacy.nodes[0].localDoc.packet.marks,old.packet.marks);a.deepEqual(legacy.nodes[0].model.facts,old.model.facts);
a.equal(S.explain(root,'Echo','Leave'),'Ivo believes that Noor believes that Leave does not occur.');
const moved=S.alter(root,'Echo',{op:'move',parent:'Harbour'});round(moved);
a.equal(S.explain(moved,'Echo','Leave'),'Noor believes that Leave does not occur.');
a.equal(S.get(moved,'Echo').frame.site,'Quay');a.equal(S.get(root,'Echo').frame.site,'Tower');
a.equal(S.status(moved,'Harbour','Leave'),'no');
for(const value of ['yes','no','both','unknown']){
 const d=S.alter(S.parse(S.readings),'Readings',{op:'set',event:'Open',value});
 a.equal(S.status(d,'Readings','Leave'),'unknown');round(d);
 for(const guardNegative of [false,true])for(const bodyNegative of [false,true]){
   const text=d.text.replace('if Pass Open -> Leave','if Pass '+(guardNegative?'!':'')+'Open -> '+(bodyNegative?'!':'')+'Leave');
   const before=S.parse(text),after=S.alter(before,'Inside',{op:'shift'}),back=S.alter(after,'Inside',{op:'shift'});
   a.equal(S.status(before,'Inside','Leave'),'unknown');
   a.equal(S.status(after,'Inside','Leave'),value===(guardNegative?'no':'yes')?(bodyNegative?'no':'yes'):'inactive');
   a.equal(S.status(after,'Readings','Leave'),'unknown');
   a.deepEqual(back.packet,before.packet);round(after);
 }
}
const edit={op:'frame',observer:'Ivo',site:'Tower',basis:'Radio',start:'2027-01-01T09:00+01:00',end:'2027-01-01T10:00+01:00'};
const pinned=S.alter(root,'Tide',edit);a.equal(S.get(pinned,'Tide').frame.start,'2027-01-01T08:00Z');round(pinned);
a.equal(S.alter(pinned,'Tide',{op:'inherit'}).text,root.text);
a.throws(()=>S.alter(root,'Harbour',{op:'inherit'}));a.throws(()=>S.alter(root,'Route',edit));
for(const bad of [{site:'Open'},{basis:'Ivo'},{start:edit.end},{observer:'Log'}])a.throws(()=>S.alter(root,'Tide',{...edit,...bad}));
a.equal(JSON.stringify(root.packet),initial);
const svg=A.sheet(root.packet),raw=svg.match(/<metadata id="worlds7">([^<]+)</)[1],meta=JSON.parse(decodeURIComponent(raw));
for(const edit of [
 p=>p.root.children[1].box='double',
 p=>p.root.children[2].children[0].agent=2,
 p=>p.root.children.push(p.root.children[2].children.pop()),
 p=>p.root.children[2].frame[1]=3,
 p=>p.root.children[0].marks[1][3]*=-1,
 p=>p.root.children[0].marks[0][1]=8,
 p=>p.root.frame[3]='2027-01-01T07:30Z',
 p=>p.key.splice(p.key.indexOf('allow report'),1)
]){
 const q=copy(meta);edit(q.packet);const changed=svg.replace(raw,encodeURIComponent(JSON.stringify(q)));a.notEqual(svg,changed);a.throws(()=>A.read(changed));
}
for(const bad of [svg.replace('>Echo<','>Tide<'),svg.replace('</svg>','<path/></svg>'),svg.replace(raw,'{}'),svg.replace(/<metadata[^<]+<\/metadata>/,''),svg.replace('stroke-dasharray="10 7"','stroke-dasharray="8 1"')]){a.notEqual(svg,bad);a.throws(()=>A.read(bad))}
a.throws(()=>A.read('<svg/>'));a.throws(()=>A.sheet(root.packet,'words'));
console.log(count+' structured SVG round trips passed, including 16 signed condition shifts. Stale metadata and changed graphics rejected.');
