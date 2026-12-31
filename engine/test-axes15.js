// The predicates are evaluated here without consulting their implementation.
// The reference evaluator sees the written definitions and raw observations.
'use strict';
const a=require('node:assert/strict');
const {Axes15:A}=require(process.argv[2]||'./pari.js');
let trials=0,series=0,divergent=0,rejected=0,reads=0;
const reject=fn=>{a.throws(fn);rejected++};
const copy=x=>JSON.parse(JSON.stringify(x));
function reference(t,r){
 const [cmd,k,role,channel,op,cut]=t.split(' ');
 a.equal(cmd,'axis');a.match(k,/^[A-Za-z][A-Za-z0-9_]{0,19}$/);
 const [u,v]=r.pairs[channel];
 if(role==='context'){
   a.equal(op,'same');return Number(![u,v].some(z=>z!==u))
 }
 a(['time','space'].includes(role));
 const delta=v-u;
 if(op==='near'){
   a(+cut>0&&+cut<199998);
   return Number(delta>=-cut&&delta<= +cut)
 }
 a(['gt','eq','lt'].includes(op));return Number(Math.sign(delta)===['gt','eq','lt'].indexOf(op)-1)
}
function review(meta,rows){
 series++;
 const out=A.discover(meta,rows),active=out.defs;
 const obs=id=>rows.find(t=>t.id===id);
 const labels=new Set(meta.base.concat(meta.channels.map(c=>c.name)));
 const table=new Map();
 for(const t of out.trials){
   const {def:d}=t,source=A.write(d);
   a.deepEqual(A.read(source),d);a(!labels.has(d.name));labels.add(d.name);
   a(A.describe(d).includes(d.channel));
   const col=rows.map(r=>reference(source,r));
   a.deepEqual(col,rows.map(r=>A.apply(d,r)));
   a.equal(t.column,col.join(''));a.equal(t.firstZero,rows[col.indexOf(0)]?.id??null);a.equal(t.firstOne,rows[col.indexOf(1)]?.id??null);
   a.equal(t.constant,new Set(col).size===1?col[0]:null);
   table.set(d.name,source);trials++;reads+=col.length
 }
 a.deepEqual(active,out.trials.filter(t=>t.constant===null).map(t=>t.def));
 a.equal(out.aliases.length+out.separations.length,Math.abs(active.length*(active.length-1)/2));
 for(const rel of out.aliases){
   const u=table.get(rel.a),v=table.get(rel.b),w=rel.witness;
   a(rows.every(r=>(reference(u,r)===reference(v,r))!==rel.inverted));
   a.equal(reference(u,w),w.a);a.equal(reference(v,w),w.b);
   a.equal(w.a===w.b,rel.inverted);
   for(const k of meta.channels)if(k.role!=='context')a(w.pairs[k.name].every(t=>Number.isInteger(t)&&t>=-99999&&t<=99999));
   divergent++
 }
 for(const rel of out.separations){
   const u=table.get(rel.a),v=table.get(rel.b);
   a.equal(reference(u,obs(rel.matching)),reference(v,obs(rel.matching)));
   a.notEqual(reference(u,obs(rel.different)),reference(v,obs(rel.different)))
 }
 for(const rel of out.againstBase){
   a(rows.every(r=>(reference(table.get(rel.a),r)===r.v[rel.b])!==rel.inverted))
 }
 for(const k of out.cuts){
   const gap=r=>Math.abs(r.pairs[k.channel][0]-r.pairs[k.channel][1]);
   const positive=Array.from(new Set(rows.map(gap))).filter(x=>x>0).sort((u,v)=>u-v);
   a(k.selected.length<=2);a.deepEqual(k.selected.concat(k.skipped).sort((u,v)=>u-v),positive.slice(0,-1));
   a.deepEqual(k.selected,k.bounds.map(b=>b.cut));
   for(const b of k.bounds){
     a.equal(gap(obs(b.at)),b.cut);a.equal(gap(obs(b.above)),b.next);
     a(b.cut<b.next&&!rows.some(r=>gap(r)>b.cut&&gap(r)<b.next))
   }
 }
 for(const k of meta.channels){
   const opts=out.trials.filter(t=>t.def.channel===k.name);
   a(opts.length<=(k.role==='context'?1:5));
   a.deepEqual(opts.filter(t=>t.def.op!=='near').map(t=>t.def.op),k.role==='context'?['same']:['lt','eq','gt'])
 }
 return out
}
const unit={base:['Flag'],channels:[{role:'space',name:'Distance'}]};
const points=Array.from({length:11},(_,i)=>({id:'Z'+i,v:{Flag:i%2},pairs:{Distance:[7,i+2]}}));
for(let m=1;m<2048;m++)review(unit,points.filter((r,j)=>m&(1<<j)));
const inputs={base:['Light'],channels:[{name:'East',role:'space'},{name:'Arrival',role:'time'},{name:'Team',role:'context'}]};
const panel=g=>g.map((x,i)=>({id:'O'+i,v:{Light:i%2},pairs:{East:[0,x],Arrival:[x,0],Team:['First',x?'Second':'First']}}));
const sample=panel([-1,0,1,4]);
const selected=review(inputs,sample);
a.deepEqual(selected.cuts.map(z=>z.selected),[[1],[1]]);
a(selected.aliases.some(t=>t.a==='EastLt'&&t.b==='ArrivalGt'&&!t.inverted));
a(selected.aliases.some(t=>t.a==='EastEq'&&t.b==='TeamSame'&&!t.inverted));
for(const n of [-1,0,1,3,7])for(const m of [-2,0,1,6,7]){
 const x=panel([n,m,-m,-n]);
 const tainted=x.map(t=>({...t,phase:'study',get y(){throw Error('The outcome cannot contribute to candidate discovery.')}}));
 const result=review(inputs,x);
 a.deepEqual(A.discover(inputs,tainted),result);
 a.deepEqual(A.discover(inputs,x.slice().reverse()).defs,result.defs)
}
const sparse=review(unit,points.slice(0,2));a(sparse.defs.every(d=>d.op==='near'));
const extremes=review(unit,[[99999,-99999],[-99999,99999],[99999,-99998],[0,0]].map((Distance,i)=>({id:'P'+i,pairs:{Distance},v:{Flag:0}})));
a.equal(extremes.cuts[0].selected[0],199997);
const large={base:['X','PPPPPPPPPPPPPPPPPPLt'],channels:['PPPPPPPPPPPPPPPPPPPA','PPPPPPPPPPPPPPPPPPPB','PPPPPPPPPPPPPPPPPPPC'].map(name=>({name,role:'time'}))};
const full=Array.from({length:512},(_,i)=>({id:'O'+i,v:{X:i%2,PPPPPPPPPPPPPPPPPPLt:1},pairs:Object.fromEntries(large.channels.map(({name})=>[name,[0,(i%2?-1:1)*i]]))}));
const max=review(large,full);a.equal(max.defs.length,15);a.deepEqual(max.cuts[0].selected,[171,341]);
a.deepEqual(review({base:['A'],channels:[]},[{id:'R',v:{A:0}}]).defs,[]);
const proto={base:['constructor'],channels:[{name:'toString',role:'context'}]};
review(proto,[{id:'A',v:{constructor:0},pairs:{toString:['Red','blue']}},{id:'B',v:{constructor:1},pairs:{toString:['RED','RED']}}]);
for(const t of ['','axis','axis Flag space X lt 0','axis A space X near 01','axis A time X near 1.0','axis A time X near 1\n','axis A time X near +1','axis A time X near 0','axis A time X near 199998','axis A space X near 2.3','axis A time X near Infinity','axis A context X lt','axis A time X same','axis A bad X lt','axis A time X near','axis A  time X lt','axis A time X lt ','axis A time X lt junk','axis A time X something','axis A time X1! eq','axis 1A context X same','axis A time X gt\naxis B time Y lt','axis A.X time X gt',null,{},3])reject(()=>A.read(t));
for(const t of [null,[],Array(2),[...full,full[0]],sample.concat(sample),[{...sample[0],id:''}],[{...sample[0],id:undefined}],[{...sample[0],v:{Light:'0'}}],[{...sample[0],v:{}}],[{...sample[0],pairs:{}}]])reject(()=>A.discover(inputs,t));
for(const s of ['phase','stage','kind','split'])for(const v of ['check','test','repeat','validation',null])reject(()=>A.discover(inputs,[{...sample[0],[s]:v}]));
for(const [channel,xs] of [['East',[[1.1,1],[Infinity,1],[1,NaN],[1,1,1],[100000,0],[99999,-100000],['0','1'],[1,null],Array(2)]],['Team',[['A',null],['A',''],['A','x x'],['A','x'.repeat(21)],['A',1]]]])for(const p of xs){
 const row=copy(sample[0]);row.pairs[channel]=p;
 reject(()=>A.discover(inputs,[row]));reject(()=>A.apply(selected.defs.find(d=>d.channel===channel),row))
}
for(const m of [null,{}, {base:[],channels:[]},{...inputs,base:['East']},{...inputs,base:['A','A']},{...inputs,base:['A','B','C']},{...inputs,base:['A'.repeat(21)]},{base:['A'],channels:[{name:'B',role:'unused'}]},{base:['A'],channels:Array(1)}])reject(()=>A.discover(m,sample));
console.log('Study-only axes from '+series+' panels, '+trials+' executable declarations and '+reads+' independently evaluated pair comparisons. Checked '+divergent+' separating alias witnesses and '+rejected+' rejected inputs.');
