// Decode with an independent reader. Inspect glyph order and lengths instead
// of using the Sign21 layout or its mapping from coordinates to fields.
'use strict';
const a=require('node:assert/strict'),{Sign21:S}=require(process.argv[2]||'./pari.js');
const strip=s=>s.replace(/<text\b[^>]*>[^<]*<\/text>/g,'');
const weights=new Set(),fees=new Set(),payoffs=new Set(),depths=new Set(),powers=new Set();
let systems=0,signs=0,bars=0,rejected=0,largest=0;
const deny=fn=>{a.throws(fn);rejected++};
function inspect(s,k){
 const parts=[...s.matchAll(/<(circle|path|rect) ([^>]+)\/>/g)].map(z=>{
   const p={element:z[1]};
   for(const m of z[2].matchAll(/([a-z-]+)="([^"]+)"/g))p[m[1]]=m[2];
   return p
 });
 const scales=parts.filter(q=>q.element==='circle'&&[1.7,2.5,5].includes(+q.r));
 a.equal(scales.length,26);
 const [mass,pt]=[0,13].map(n=>{
   const a1=scales.slice(n,n+13),i=a1.findIndex(c=>+c.r===5);
   a.equal(a1.filter(c=>+c.r===5).length,1);a.equal(+a1[i].cx- +a1[0].cx,8*i);
   const v=[1,2,5][i%3]*10**Math.floor(i/3);powers.add(v);return v
 });
 const depth=parts.filter(q=>q.element==='circle'&&+q.r===6).length;
 const marks=parts.filter(q=>q.element==='circle'&&+q.r===16||q.element==='rect'&&q.width==='30'&&q.height==='30');
 a.equal(marks.length,k.worlds.length*k.features.length);
 const values=parts.filter(q=>q.element==='path'&&q['stroke-width']==='7').map(q=>+q.d.split('h')[1]);
 a.equal(values.length,k.features.length+k.worlds.length*(k.actions.length+1));
 let i=0,j=0;
 const pop=(base,width)=>{const v=values[i++]*base/width;bars++;a(Math.abs(v-Math.round(v))<1e-8);return Math.round(v)};
 const features=k.features.map(id=>({id,cost:pop(pt,60)}));
 const worlds=k.worlds.map(id=>{
   const weight=pop(mass,60),bits=k.features.map(()=>marks[j++].element==='circle'?'1':'0').join('');
   signs+=bits.length;return {id,weight,bits,pay:k.actions.map(()=>pop(pt,50))}
 });
 return {worlds,features,actions:k.actions,depth}
}
function trial(m){
 const k={worlds:m.worlds.map(t=>t.id),features:m.features.map(t=>t.id),actions:m.actions},raw=S.write(m),s=strip(raw.svg);
 a.deepEqual(S.key(m),k);a.deepEqual(inspect(s,k),m);
 a.deepEqual(S.readGeometry(s,k),m);a.deepEqual(S.readText(raw.text),m);a.deepEqual(S.readSVG(raw.svg),m);
 a.deepEqual(S.write(S.readSVG(raw.svg)),raw);
 a.doesNotMatch(s,/data-|metadata|<desc|<text|<title|onload|script|foreignObject|<image|href|NaN|Infinity|undefined|url\(/i);
 const {width,height}=S.size(m);a(raw.svg.includes('viewBox="0 0 '+width+' '+height+'"'));
 a(raw.svg.length<=500000);a(raw.text.length<=8192);
 largest=Math.max(raw.svg.length,largest);systems++;depths.add(m.depth);
 m.features.forEach(t=>fees.add(t.cost));
 m.worlds.forEach(t=>{weights.add(t.weight);t.pay.forEach(v=>payoffs.add(v))});
 return raw
}
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const frame=(n,q,r,d,f,large=false)=>{
 const label=(k,i)=>large?(k+i).padEnd(24,'W'):k+i;
 return {
   worlds:list(n,i=>({id:label('World',i),weight:1+(n*f+i)%1000,bits:((f+i)%256).toString(2).padStart(8,'0').slice(-q),
     pay:list(r,j=>(n*r*f+i*r+j)%20001-10000)})),
   features:list(q,i=>({id:label('Flag',i),cost:(q*f+i)%1001})),
   actions:list(r,i=>label('Act',i)),depth:d}
};
for(let i=0;i<126;i++)trial(frame(32,8,6,i%5,i,true));
for(let i=0;i<40;i++)trial(frame(i%32+1,i%8+1,i%5+2,i%5,i));
for(let i=0;i<5;i++)for(const u of [1,2,5]){
 const n=Math.min(10000,u*10**i);
 trial({worlds:[{id:'A',weight:Math.min(1000,n),bits:'1',pay:[n,-n]}],features:[{id:'A',cost:0}],actions:['A','B'],depth:i})
}
a.equal(fees.size,1001);a.equal(weights.size,1000);a.equal(payoffs.size,20001);a.equal(powers.size,13);a.equal(depths.size,5);
const m={worlds:[{id:'W00',weight:1,bits:'000',pay:[0,12]},{id:'W01',weight:1,bits:'011',pay:[0,12]},{id:'W10',weight:1,bits:'101',pay:[12,0]},{id:'W11',weight:1,bits:'110',pay:[12,0]}],features:[{id:'EastFast',cost:1},{id:'EastDry',cost:2},{id:'Split',cost:1}],actions:['East','West'],depth:1};
const raw=trial(m),k=S.key(m),s=strip(raw.svg);
a.deepEqual(S.readText(raw.text.replaceAll('\n','\r\n')+'\n'),m);
a.deepEqual(S.readSVG(' '+raw.svg+' '),m);
a.deepEqual(S.readGeometry(raw.svg.replace('>+12<','>11<'),k),m);
a.deepEqual(S.readGeometry(s,{...k,actions:['West','East']}),{...m,actions:['West','East']});
a.deepEqual(S.readGeometry(raw.svg),m);
for(const x of [null,undefined,false,0,{},[],Object.create(m),{...m,extra:true},{...m,features:[]},{...m,features:new Array(3)},{...m,worlds:[]},{...m,worlds:[...m.worlds,m.worlds[0]]},{...m,worlds:new Array(12)},{...m,actions:[...m.actions,'East']},frame(33,1,2,1,0),frame(1,9,2,1,0),frame(1,1,7,1,0)])deny(()=>S.write(x));
for(const id of ['','1','<b>','A!','A B','A'.repeat(25),7,'A\n',null]){
 deny(()=>S.write({...m,actions:['East',id]}));deny(()=>S.write({...m,worlds:[{...m.worlds[0],id}]}));
 deny(()=>S.write({...m,features:[...m.features.slice(1),{id,cost:1}]}))
}
for(const depth of [-1,5,'4',true,null,NaN,1.5])deny(()=>S.write({...m,depth}));
for(const cost of [-1,1001,NaN,1.5,'4',null,true])deny(()=>S.write({...m,features:[...m.features.slice(1),{id:'Rain',cost}]}));
for(const weight of [0,1001,NaN,1.5,'4',null,true])deny(()=>S.write({...m,worlds:[{...m.worlds[0],weight}]}));
for(const bits of ['','0010','1','-1','010\n',1,true])deny(()=>S.write({...m,worlds:[{...m.worlds[0],bits}]}));
for(const pay of [[],[0],[0,0,0],[0,true],[1.5,0],[0,NaN],[-10001,0],[0,10001],[0,'1'],new Array(2)])deny(()=>S.write({...m,worlds:[{...m.worlds[0],pay}]}));
for(const k2 of [null,{},[],{...k,extra:1},{...k,actions:['A','A']},{...k,actions:['A','B','C']},{...k,features:k.features.slice(1)},{...k,worlds:k.worlds.slice(1)}])deny(()=>S.readGeometry(s,k2));
for(const t of [raw.text+'!',raw.text.replace('depth','DEPTH'),raw.text.replace('ask ','ask  '),raw.text.replace('world','worlds'),raw.text.replace(' 12',' +12'),raw.text.replace('acts','action'),raw.text.replace('EastDry 2','EastDry 2.0'),raw.text.replace(' 1 ',' 01 '),raw.text+'\nacts One Two'])deny(()=>S.readText(t));
for(const f of [S.readText,S.readSVG,S.readGeometry])for(const x of [undefined,{},[],1,null,'','A'.repeat(500001)])deny(()=>f(x));
for(const pat of ['r="16"','height="30"','h30"','h3"','r="5"','r="6"','height="52"','stroke-width="7"','viewBox','h60"']){
 a(s.includes(pat));deny(()=>S.readGeometry(s.replace(pat,''),k));deny(()=>S.readSVG(raw.svg.replace(pat,'')))
}
for(const t of [raw.svg+'<script/>',raw.svg.replace('>+12<','>11<'),raw.svg.replace('Decision frame','changed'),raw.svg.replace('>1<','>0<'),raw.svg.replace('DECISION FRAME','NAME'),raw.svg.replace('>East<','>West<'),raw.svg.replace('East','<img>'),s])deny(()=>S.readSVG(t));
console.log('Sign21 passed. '+systems+' paired frames, '+signs+' answer glyphs and '+bars+' bars independently decoded. All payoffs, weights, costs, limits, 13 scales, '+rejected+' refusals, max drawing '+largest+' characters.');
