// An independent reader uses mark order and bar lengths, ignoring every
// character of lettering, colour, and all the engine's layout helpers.
'use strict';
const a=require('node:assert/strict'),{Sign22:S}=require(process.argv[2]||'./pari.js');
const strip=s=>s.replace(/<text\b[^>]*>[^<]*<\/text>/g,'');
let count=0,largest=0,gauges=0,phases=0,markers=0,rejected=0;
const units=new Set(),levels=new Set(),scores=new Set(),floors=new Set(),cuts=new Set();
function inspect(s,k){
 const parts=[...s.matchAll(/<(circle|rect|path) ([^>]+)\/>/g)].map(m=>{
   const p={tag:m[1]};for(const z of m[2].matchAll(/([a-z-]+)="([^"]+)"/g))p[z[1]]=z[2];return p
 });
 const dots=parts.filter(t=>t.tag==='circle'&&['2','5'].includes(t.r));
 a.equal(dots.length,7);
 const exponent=dots.findIndex(t=>t.r==='5');a(exponent>=0);
 a.equal(dots.filter(t=>t.r==='5').length,1);
 const max=[1,2,5][exponent%3]*10**Math.floor(exponent/3);units.add(max);
 const tracks=parts.filter(t=>t['stroke-width']==='6'&&t.d),bars=parts.filter(t=>t['stroke-width']==='10'&&t.d);
 const flags=parts.filter(t=>t.tag==='circle'&&t.r==='8'||t.d?.endsWith('l9 9 -9 9 -9 -9Z')).slice(1);
 const floorMarks=parts.filter(t=>t.width==='3'&&t.height==='26');
 // The header diamond is the first flagged shape. All others describe records.
 a.equal(flags.length,k.records.length);a.equal(floorMarks.length,k.records.length);
 a.equal(bars.length,k.records.length*(1+k.features.length));a.equal(tracks.length,bars.length);
 let idx=0,floor=null;
 function number(length,span){
   const n=length*max/span;
   a(Math.abs(n-Math.round(n))<1e-8);return Math.round(n)
 }
 const bar=()=>{
   const [line,filled]=[tracks[idx].d,bars[idx++].d].map(d=>d.slice(1).split(/[ h]/).map(Number));
   a.deepEqual(line.slice(0,2),filled.slice(0,2));
   a.equal(line[2],90);gauges++;
   return {zero:line[0],span:line[2],v:number(filled[2],line[2])}
 };
 const records=k.records.map((id,i)=>{
   const phase=flags[i].tag==='circle'?'learn':'check';
   const row=k.features.map(()=>bar().v),o=bar(),m=floorMarks[i];
   const f=number(+m.x + m.width/2-o.zero,o.span);
   if(floor===null)floor=f;
   a.equal(floor,f);markers++;phases++;
   return {id,phase,levels:row,later:o.v}
 });
 return {features:k.features,target:k.target,floor,records}
}
const deny=fn=>{a.throws(fn);rejected++};
function trial(m){
 const out=S.write(m),{text,svg}=out,s=strip(svg);
 a(text.length<=8192&&svg.length<=500000);largest=Math.max(largest,svg.length);
 const k={features:m.features,target:m.target,records:m.records.map(r=>r.id)};
 a.deepEqual(S.key(m),k);
 a.deepEqual(inspect(s,k),m);a.deepEqual(S.readText(text),m);a.deepEqual(S.readSVG(svg),m);
 a.deepEqual(S.readGeometry(s,k),m);a.deepEqual(S.readGeometry(svg),m);
 a.deepEqual(S.write(S.readText(text)),out);a.deepEqual(S.write(S.readGeometry(s,k)),out);
 const {width,height}=S.size(m);a(svg.includes('viewBox="0 0 '+width+' '+height+'"'));
 a.doesNotMatch(s,/data-|metadata|<desc|<title|<text|onload|script|foreignObject|<image|href|url\(|NaN|Infinity|undefined/i);
 cuts.add(m.records.filter(t=>t.phase==='learn').length);
 floors.add(m.floor);for(const w of m.records){w.levels.forEach(n=>levels.add(n));scores.add(w.later)}
 count++;return out
}
function generate(n,f,cut,b,wide=false){
 const id=(a,i)=>wide?(a+i).padEnd(24,'W'):a+i;
 return {features:Array.from({length:f},(_,i)=>id('F',i)),target:id('Target',0),floor:b,
   records:Array.from({length:n},(_,i)=>({id:id('Record',i),phase:i<cut?'learn':'check',
     levels:Array.from({length:f},(_,j)=>(b+i+j*11)%101),later:(b+17*i)%101}))}
}
for(let n=0;n<=100;n++)trial(generate(1+n%48,1+n%5,1+n%48,n,n%2===0));
for(let n=1;n<=48;n++)trial(generate(48,5,n,n,true));
for(const n of [0,1,2,3,5,6,10,11,20,21,50,51,100]){
 const q=generate(1,1,1,n);q.records[0].levels=[0];q.records[0].later=0;trial(q)
}
const scene={features:['Reserve','Cargo','Crew'],target:'Riders',floor:4,
 records:[[0,1,1,0],[1,3,2,5],[0,2,2,0],[2,4,4,6],[1,1,2,5],[0,1,1,0],[2,4,4,6],[1,3,3,5]]
 .map(([a,b,c,later],i)=>({id:i<4?'L'+(i+1):'K'+(i-3),phase:i<4?'learn':'check',levels:[a,b,c],later}))};
const m=scene,k=S.key(m),raw=trial(m),s=strip(raw.svg);
trial({features:['constructor','toString','learn','check','floor'],target:'learn',floor:100,records:[{id:'target',phase:'learn',levels:[0,20,45,80,100],later:98}]});
a.equal(units.size,7);a.equal(levels.size,101);a.equal(scores.size,101);a.equal(floors.size,101);a.equal(cuts.size,48);
a.deepEqual(S.readText(raw.text.replaceAll('\n','\r\n')+'\n'),m);
a.deepEqual(S.readSVG(' '+raw.svg+' '),m);
a.deepEqual(S.readGeometry(raw.svg.replace('>L1<','>Changed<'),k),m);
a.deepEqual(S.readGeometry(s,{...k,features:['A','B','C']}),{...m,features:['A','B','C']});
for(const q of [undefined,null,false,true,0,{},[],Object.create(m),{...m,extra:1},{...m,records:[]},{...m,records:new Array(3)},{...m,features:new Array(2)},
 {...m,features:[]},{...m,features:['A','A','B']},{...m,records:[m.records[0],m.records[0]]},generate(1,6,1,0),generate(49,2,1,0)]){
   deny(()=>S.write(q));deny(()=>S.key(q))
}
const first=props=>({...m,records:[{...m.records[0],...props},...m.records.slice(1)]});
for(const v of [-1,0.1,101,'0','4',NaN,Infinity,null,undefined,[],{},true,false]){
 deny(()=>S.write({...m,floor:v}));deny(()=>S.write(first({later:v})));deny(()=>S.write(first({levels:[1,v,3]})))
}
for(const v of ['','1','ä','<img>','A'.repeat(25),'A b','A&B',null,123,{},[],undefined]){
 deny(()=>S.write({...m,target:v}));deny(()=>S.write({...m,features:['X','Y',v]}));deny(()=>S.write(first({id:v})))
}
for(const v of [{levels:new Array(3)},{levels:[]},{levels:[1,2]},{levels:[1,2,3,4]},{levels:null},{phase:'Learn'},{phase:'check'},{phase:'test'},{extra:true}])deny(()=>S.write(first(v)));
deny(()=>S.write({...m,records:[m.records[0],m.records[4],m.records[2]]}));
for(const x of [null,{},[],{...k,target:''},{...k,features:['D','D','E']},{...k,records:['Q']},{...k,records:k.records.concat('L2')},{...k,features:['A','B','C','D']}])deny(()=>S.readGeometry(s,x));
for(const v of [raw.text+'!',raw.text.replace('L1','K1'),raw.text.replace('learn','check'),raw.text.replace(' 1 ',' +1 '),raw.text.replace(' -> ','  -> '),raw.text.replace('floor 4','floor 04'),raw.text.replace('target','Target'),raw.text.replace('check K4','learn K4'),raw.text.replace('features','measures'),raw.text+'\nlearn J 1 1 1 -> 3'])deny(()=>S.readText(v));
for(const f of [S.readText,S.readGeometry,S.readSVG])for(const v of [null,undefined,0,'',{},[],true,'A'.repeat(500001)])deny(()=>f(v));
for(const t of ['r="8"','h9"','l9 9 -9 9 -9 -9Z','height="26"','r="5"','viewBox','stroke-width="10"','width="3"']){
 a(s.includes(t));deny(()=>S.readGeometry(s.replace(t,''),k));deny(()=>S.readSVG(raw.svg.replace(t,'')))
}
for(const v of [s,raw.svg+'<script/>',raw.svg.replace('>1<','>0<'),raw.svg.replace('FLOOR 4','FLOOR 5'),raw.svg.replace('L1','"><img>'),raw.svg.replace('Riders','<script>'),raw.svg.replace('EVIDENCE LEDGER','TEST'),raw.svg.replace('Learn','Check')])deny(()=>S.readSVG(v));
console.log('Sign22 passed. '+count+' reversible evidence ledgers, '+gauges+' bars, '+phases+' phase markers and '+markers+' floor ticks independently decoded. All values, phase boundaries, seven scales, '+rejected+' refusals, largest drawing '+largest+' characters.');
