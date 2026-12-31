// Exercise the distributed diagrams and source. Keep checks reproducible without graphic libraries.
'use strict';
const fs=require('node:fs'),a=require('node:assert/strict'),path=require('node:path');
const {Ensemble:E,Fan:F,Scopes:S}=require('./pari.js');
const file=(id,ext)=>fs.readFileSync(path.resolve(__dirname,'..','ensembles',id+'.ensemble.'+ext),'utf8').trim();
let count=0;
for(const id of ['Harbour-start','Harbour-manifest','Harbour-ping','Harbour-complete','Relay','Garden','Ten-events']){
 const d=E.parse(file(id,'txt')),svg=file(id,'svg');
 a.equal(F.sheet(d.packet),svg);a.equal(F.read(svg).text,d.text);
 for(const mode of ['icons','fused'])for(const page of [0,...(d.all.length>16?[63]:[])]){
   for(const index of d.queries.keys()){
     const pic=F.sheet(d.packet,mode,page,index);
     a(!/(?:NaN|undefined|Infinity)/.test(pic));a.equal((pic.match(/<g data-bits=/g)||[]).length,Math.min(d.all.length,F.pageSize));
     const r=F.read(pic);a.deepEqual(r.packet,d.packet);a.deepEqual(r.beliefs,d.beliefs);a.deepEqual(r.queries,d.queries);count++;
   }
 }
}
const raw=file('Harbour-complete','svg'),data=raw.match(/<metadata id="ensemble8">([^<]+)</)[1];
for(const mutate of [
  v=>v.page=1,v=>v.mode='icons',v=>v.index=2,v=>v.packet.base.root.children[2].agent=1,
  v=>v.packet.marks.at(-1)[1]='Lookup',v=>v.packet.prior[1]='7',
  v=>v.packet.marks.pop(),v=>v.packet.axes.reverse()
]){
 const z=JSON.parse(decodeURIComponent(data));mutate(z);const swapped=raw.replace(data,encodeURIComponent(JSON.stringify(z)));
 a.notEqual(swapped,raw);a.throws(()=>F.read(swapped))
}
for(const s of [raw.replace('5/6','9/10'),raw.replace('>Leave<','>Stay<'),raw.replace('/svg>','/svg><svg/>'),raw.replace(data,'{}')]){
 a.notEqual(s,raw);a.throws(()=>F.read(s))
}
const [base,manifest,ping,final]=['start','manifest','ping','complete'].map(k=>E.parse(file('Harbour-'+k,'txt')));
a.equal(base.text,E.parse(E.sample).text);
a.deepEqual([base,manifest,ping,final].map(d=>d.queries[0].posterior),['1/2','1/2','3/4','5/6']);
a.deepEqual([base,manifest,ping,final].map(d=>d.queries[1].posterior),['5/8','5/8','5/6','5/6']);
const evidence=['report Manifest 2 !Leave','sense Ping Leave 3/4 1/4','observe Gate Open'];
for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){
 let d=base;
 for(const i of order)d=E.change(d,{op:'put',line:evidence[i]});
 a.deepEqual(d.queries,final.queries);a.deepEqual(d.beliefs,final.beliefs);
 for(const i of order)d=E.change(d,{op:'drop',id:evidence[i].split(' ')[1]});
 a.equal(d.text,base.text)
}
const revised=E.revise(final);
a.equal(S.status(revised,'Tower','Leave'),'no');a.equal(S.status(final.base,'Tower','Leave'),'yes');
a.equal(S.status(revised,'Harbour','Leave'),'no');a.equal(S.status(E.preview(final,'11'),'Case11','Leave'),'yes');
a.equal(E.change(manifest,{op:'put',line:'report Witness 2 Leave'}).beliefs.Leave,'yes');
const relay=E.parse(E.relay);a.equal(E.change(relay,{op:'drop',id:'Red'}).beliefs.East,'yes');a.equal(E.change(relay,{op:'drop',id:'Track'}).queries[0].posterior,'1/2');
console.log(count+' query and display round trips, seven supplied diagram files, stale SVG rejection, revised snapshots and all six orders of Harbour evidence passed.');
