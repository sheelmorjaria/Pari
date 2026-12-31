// Check the exact positions of all three grids without relying on
// Sign20's decoder or on labels in any of the twelve cells.
'use strict';
const a=require('node:assert/strict'),{Sign20:S}=require(process.argv[2]||'./pari.js');
const strip=s=>s.replace(/<text [^>]*>[^<]*<\/text>/g,'');
let systems=0,tokens=0,rejected=0,maxSize=0;
const deny=f=>{a.throws(f);rejected++};
const word=['Switch','Power','Relay','Lamp'],letters=['Fibre','Glass','Pulse','Light'];
function inspect(raw,names){
 const locations=new Map();
 for(const match of raw.matchAll(/<rect x="(\d+)" y="(\d+)" width="80" height="68" [^>]+>(<[^>]*>)/g)){
   const x=+match[1]+40,y=+match[2]+34,s=match[3];
   const col=[121,207,442,528,703,789].indexOf(x),row=[227,302].indexOf(y);a(col>=0&&row>=0);
   const on=s.startsWith('<circle cx="'+x+'" cy="'+y+'" r="18"'),off=s.startsWith('<rect x="'+(x-17)+'" y="'+(y-17)+'" width="34" height="34"');
   a.notEqual(on,off);locations.set([col,row].join('-'),Number(on));tokens++
 }
 a.equal(locations.size,12);
 let mid='',out='';
 for(const i of [0,1])for(const j of [0,1]){
   mid+=locations.get(j+'-'+i);
   for(const m of [0,1])out+=locations.get((2+j+2*m)+'-'+i)
 }
 return {names,mid,out}
}
for(let i=0;i<4096;i++){
 const bits=i.toString(2).padStart(12,'0');
 const model={names:i%2?word:letters,mid:bits.slice(0,4),out:bits.slice(4)},f=S.write(model),s=f.svg,raw=strip(s);
 maxSize=Math.max(maxSize,s.length);systems++;
 a.deepEqual(inspect(raw,model.names),model);
 a.deepEqual(S.readSVG(s),model);
 a.deepEqual(S.readGeometry(raw,model.names),model);
 a.deepEqual(S.readText(f.text),model);
 a.doesNotMatch(raw,/data-|metadata|<desc|<text|<title|onload|script|foreignObject|image|href|NaN|Infinity|undefined|url\(/i);
 a.equal(strip(S.write({...model,names:i%2?letters:word}).svg),raw);
 // Independent table reader uses A B M Y0 Y1 line order.
 const rows=f.text.split('\n').slice(2).map(t=>t.trim().split(/ +/).join(''));
 for(let r=0;r<4;r++)a.equal(rows[r],r.toString(2).padStart(2,'0')+model.mid[r]+model.out.slice(2*r,2*r+2))
}
const m={names:word,mid:'0001',out:'01010101'},f=S.write(m);
a.deepEqual(S.readText(f.text.replaceAll('\n','\r\n')+'\n'),m);
a.deepEqual(S.readSVG(' '+f.svg+' '),m);
const altered=f.svg.replace('Find M','Find Y');
a.deepEqual(S.readGeometry(altered),m);
for(const src of [altered,f.svg.replace('y="227"','y="228"'),f.svg.replace('>0<','>1<'),f.svg+'<script/>',strip(f.svg),f.svg.replace('Relay','Switch')])deny(()=>S.readSVG(src));
for(const p of [f.text.replace('A Switch','A  Switch'),f.text.replace('0 1','1 0'),f.text.replace('Y if M=0','Y if M=1'),f.text+'!'])deny(()=>S.readText(p));
for(const k of [null,undefined,0,1,'x',{},[],Object.create(m),{...m,extra:0},{...m,names:[...word,word[0]]},{...m,names:['S','P','R','R']},{...m,names:['S','P','R','<script>']},{...m,names:['S','P','R','LettersLonger']},{...m,mid:'0123'},{...m,mid:'001'},{...m,mid:1000},{...m,out:'0101010X'},{...m,out:'00100'}])deny(()=>S.write(k));
for(const f of [S.readText,S.readSVG,S.readGeometry])for(const v of [null,0,undefined,{},[],'','x'.repeat(40001)])deny(()=>f(v));
for(const bits of ['000000000000','111111111111']){
 const raw=strip(S.write({...m,mid:bits.slice(0,4),out:bits.slice(4)}).svg);
 for(const pat of bits[0]==='0'?['x="104"','y="210"','width="34"']:['cx="121"','cy="227"','r="18"']){
   a(raw.includes(pat));deny(()=>S.readGeometry(raw.replace(pat,''),word))
 }
}
const long={...m,names:['a','Ab','CCCCCC','WWWWWWWWWWWW']};
a.deepEqual(S.readSVG(S.write(long).svg),long);
console.log('Circuit signs passed. '+systems+' mechanisms, '+tokens+' cells read from geometry, '+rejected+' rejections, largest sample sign '+maxSize+' characters.');
