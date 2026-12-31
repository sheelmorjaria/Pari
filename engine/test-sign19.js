// Independent reconstruction from token centres and ruler marks. Neither
// the visible letters nor the original sign reader enter this reconstruction.
'use strict';
const a=require('node:assert/strict'),{Sign19:S,Proof19:P}=require(process.argv[2]||'./pari.js');
const strip=s=>s.replace(/<text [^>]*>[^<]*<\/text>/g,'');
const deny=f=>{a.throws(f);rejected++};
let systems=0,tokens=0,rejected=0,maxSize=0;
function inspect(s){
 const rows=new Map(),keys=[],rules=[];
 for(const m of s.matchAll(/<rect x="(\d+)" y="(\d+)" width="52" height="42" rx="9" [^>]+>([\s\S]*?)<path d="M (\d+) (\d+) v -4"/g)){
   const x=+m[1],y=+m[2],tick=+m[4],k=+m[5];
   const symbol=[9,14,19,24,29,34,39,44].indexOf(tick-x);
   a(symbol>=0);a.equal(k-y,33);
   const positive=m[3].includes('<circle cx="'+(x+15)+'" cy="'+(y+16)+'" r="9"');
   const negative=m[3].includes('<rect x="'+(x+6)+'" y="'+(y+7)+'" width="18" height="18"');
   a.notEqual(positive,negative);
   const lit=(negative?'!':'')+'ABCDEFGH'[symbol];
   if(!rows.has(y))rows.set(y,[]);
   const r=rows.get(y);
   if(x!==779)a.equal(x,167+r.length*68);
   r.push(lit);tokens++
 }
 for(const n of rows.keys())keys.push(n);
 a.deepEqual(keys,keys.slice().sort((x,y)=>x-y));
 const first=rows.get(keys.shift()),atoms=first.map(x=>x.slice(-1)),actual=first.map(x=>x.length===1?1:0).join('');
 const q=rows.get(keys.pop());a.equal(q.length,1);
 const facts=[];
 for(const n of keys){
   const r=rows.get(n);
   if(n===134||n===184)facts.push(...r);
   else{
     a(r.length>=2);a(s.includes('M 723 '+(n+21)+' H 765 m -9 -8 l 9 8 -9 8'));
     rules.push({id:'R'+(rules.length+1),if:r.slice(0,-1),then:r.at(-1)})
   }
 }
 return {atoms,actual,facts,rules,query:q[0]}
}
function check(d){
 const f=S.write(d),svg=f.svg,raw=strip(svg);
 maxSize=Math.max(maxSize,svg.length);
 a.deepEqual(Object.keys(f),['text','svg']);a.deepEqual(inspect(raw),d);
 a.doesNotMatch(raw,/data-|metadata|<desc|<text|<title|onload|script|foreignObject|image|href|NaN|Infinity|undefined|url\(/i);
 a.deepEqual(S.readGeometry(raw),d);a.deepEqual(S.readSVG(' '+svg+'\r\n'),d);
 a.deepEqual(S.readText(' '+f.text.replaceAll('\n','\r\n')+'\n'),d);
 a.deepEqual(S.write(S.readSVG(svg)),f);a.deepEqual(S.write(S.readText(f.text)),f);
 const x=P.run(d);a(x.checked);
 a.deepEqual(P.run(S.readGeometry(raw)).closure,x.closure);
 const changed=svg.replace('>WORLD<','>FACTS<');
 a.deepEqual(S.readGeometry(changed),d);
 for(const z of [changed,raw,svg+'<script/>'])deny(()=>S.readSVG(z));
 for(const z of [raw.replace('M 134 ','M 137 '),raw.replace('v -4"','v -3"'),raw.replace('</svg>','<foreignObject/></svg>')]){
    a.notEqual(z,raw);deny(()=>S.readGeometry(z))
 }
 for(const line of [f.text.replace('ask ','fact '),f.text.replace('world ','actual '),f.text+'\nextra'])deny(()=>S.readText(line));
 systems++;return raw
}
for(const id of Object.keys(P.modes))check(P.example(id));
const texts=new Set();
for(let i=0;i<256;i++){
 const xs=Array.from('HCAFDEGB'),actual=i.toString(2).padStart(8,'0');
 const d={atoms:xs,actual,facts:[],rules:[],query:(i%2?'!':'')+xs[i%8]};
 texts.add(check(d))
}
a.equal(texts.size,256);
for(let count=1;count<=8;count++){
 const atoms=Array.from('EFAHCGDB').slice(0,count);
 const literals=atoms.flatMap(s=>['!'+s,s]);
 const d={atoms,actual:'1'.repeat(count),facts:literals,rules:Array.from({length:count*4},(_,j)=>({id:'R'+(j+1),if:literals.slice().reverse().slice(0,1+j%count),then:literals[(j*3)%literals.length]})),query:atoms[0]};
 check(d);
 if(count===8)check({...d,rules:d.rules.map((r,i)=>({...r,if:literals.slice(i%8,i%8+8)}))})
}
const x=P.example(),t=S.write(x);
a.equal(t.text,'atoms A B\nworld A B\nfacts none\nR1 A -> B\nR2 !A -> B\nask B');
a.match(t.svg,/width="860" height="422"/);
for(const d of [null,0,undefined,{},Object.create(x),{...x,extra:'bad'},{...x,atoms:['A','A']},{...x,atoms:['A','Z']},{...x,actual:'01!'},{...x,facts:['A','A']},{...x,facts:['!!A']},{...x,query:'<script>'},{...x,rules:[x.rules[1]]},{...x,rules:[{id:'R1',if:['A'],then:'!G'}]},{...x,rules:[{id:'R1',if:[],then:'B'}]}])deny(()=>S.write(d));
for(const f of [S.readGeometry,S.readText,S.readSVG])for(const v of [null,0,undefined,{},[],'','<svg>','x'.repeat(350001)])deny(()=>f(v));
for(const y of ['M 723 255','M 723 310','M 232 255']){a(t.svg.includes(y));deny(()=>S.readSVG(t.svg.replace(y,'M 200 200')))}
for(const y of [t.text.replace('world A B','world B A'),t.text.replace('R1','R2'),t.text.replace('->','<-'),t.text.replace('!A','C')])deny(()=>S.readText(y));
console.log('Proof signs passed. '+systems+' systems, '+tokens+' independently read geometry tokens, '+rejected+' rejections. Largest test drawing '+maxSize+' characters.');
