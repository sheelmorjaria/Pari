// Geometrical recognition tests. The reader runs in a fresh JavaScript realm
// without Syntax10, Verify, a source document, or a previous call to draw.
'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),P=require('node:path'),vm=require('node:vm');
const file=require.resolve(process.argv[2]||'./pari.js');
const {Verify:V,Syntax10:S,Geometry10:G,Ensemble:E,Scopes:W}=require(file);
const code=fs.readFileSync(file,'utf8'),begin=code.indexOf('const Geometry10='),end=code.indexOf('\n})();',begin);
a(begin>=0&&end>begin,'Missing standalone Geometry10 closure.');
const independent=vm.runInNewContext(code.slice(begin,end+6)+'\nGeometry10.read',Object.create(null));
const read=(s,key)=>JSON.parse(JSON.stringify(independent(s,key)));
const items=(name,ext)=>{
 const home=[P.join(__dirname,'..',name),P.join(__dirname,'tmp9','kit',name)].find(fs.existsSync);a(home);
 return fs.readdirSync(home).filter(f=>f.endsWith(ext)).map(f=>fs.readFileSync(P.join(home,f),'utf8'))
};
const rect=(x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="none" stroke="black"/>';
const label=(x,y,s)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle">'+s+'</text>';
const doc=(...marks)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 220">'+marks.join('')+'</svg>';
// Hand-built arrows. Same polygon from a different starting vertex and size.
// No generated examples have previously been given to this copy of the reader.
const right='<polygon points="224,70 206,90 206,76 184,76 184,64 206,64 206,50" fill="black"/>';
const left='<polygon points="184,70 202,90 202,76 224,76 224,64 202,64 202,50" fill="black"/>';
const frame=rect(20,20,360,100),A=label(95,70,'A'),B=label(295,70,'B');
a.deepEqual(read(doc(B,frame,right,A)),[['implies','A','B']]);
a.deepEqual(read(doc(B,left,A,frame)),[['implies','B','A']]);
a.deepEqual(read(doc(frame,right,label(95,70,'B'),label(295,70,'A'))),[['implies','B','A']]);
const key=['Red','Blue'];
const ring=(x,core)=>'<circle cx="'+x+'" cy="70" r="20" stroke="black" fill="none"/><polygon fill="black" points="'+core+'"/>';
const red=ring(95,'88,63 102,63 102,77 88,77'),blue=ring(295,'295,63 288,70 295,77 302,70');
const silent=doc(frame,blue,right,red);
a.deepEqual(read(silent,key),[['implies','Red','Blue']]);
a.deepEqual(read(silent,[...key].reverse()),[['implies','Blue','Red']]);
a.throws(()=>read(silent));
console.log('Blind reading of hand-placed directional arrows and two wordless terms succeeded before any drawing was generated.');

// Translate and uniformly rescale actual coordinates, strip the paint scheme,
// reverse primitive order within layers and cyclically shift polygon vertices.
// Keep frames behind text to avoid changing the legibility of the drawing.
function transform(svg){
 const [start,...lines]=svg.split('\n');a.equal(lines.pop(),'</svg>');
 const size=start.match(/viewBox="0 0 ([.0-9]+) ([.0-9]+)"/);a(size);
 const z=1.75,dx=33.5,dy=15.25,m=(v,d=0)=>Math.round((+v*z+d)*1e5)/1e5;
 const parts=lines.map(line=>line
  .replace(/(x|cx|y|cy|r|rx|ry|width|height|font-size)="([0-9.]+)"/g,(_,k,value)=>k+'="'+m(value,['x','cx'].includes(k)?dx:['y','cy'].includes(k)?dy:0)+'"')
  .replace(/points="([^"]+)"/,(_,v)=>{
   const pts=v.split(' ').map(pair=>{const [u,w]=pair.split(',');return m(u,dx)+','+m(w,dy)}).reverse();
   pts.push(pts.shift());pts.push(pts[0]);return 'points="'+pts.join(' ')+'"'
  })
  .replaceAll(/#[a-f0-9]{6}/g,x=>x[1]==='f'?'#f7f7f7':'#242424'));
 const layer=k=>parts.filter(s=>s.startsWith('<'+k+' ')).reverse();
 const frames=layer('rect').map(s=>s.replace(/fill="#[0-9a-f]+"/,'fill="none"'));
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(m(size[1],dx)+30)+' '+(m(size[2],dy)+30)+'">\n'+[...frames,...layer('circle'),...layer('text'),...layer('polygon')].join('\n')+'\n</svg>'
}
const ops=new Set();
function collect(node){
 if(Array.isArray(node)){ops.add(node[0]);for(const x of node.slice(1))collect(x)}
}
let checks=0,models=0;
function roundtrip(text){
 const tree=S.parse(text),gold=V.report(S.resolve(tree));models++;
 tree.forEach(collect);
 const dictionary=G.lexicon(tree),offset=Array.from({length:31},(_,i)=>'AuxiliaryMark'+i);
 const bounds=JSON.stringify(tree);
 for(const symbols of [null,dictionary,[...offset,...dictionary.slice().reverse()]]){
   const svg=G.draw(tree,symbols);
   a.doesNotMatch(svg,/<(?:title|metadata|desc|script|image|foreignObject)\b|data-|\bid=/i);
   if(symbols)a.doesNotMatch(svg,/<text\b/);
   const alt=transform(svg);a.notEqual(alt,svg);
   for(const src of [svg,alt]){
     const parsed=read(src,symbols);
     a.deepEqual(parsed,tree);checks++;
     if(src===alt&&symbols===dictionary)a.deepEqual(V.report(S.resolve(parsed)),gold);
   }
   a.equal(JSON.stringify(tree),bounds)
 }
}
const validations=items('validation','.pari.txt'),ensembles=items('ensembles','.ensemble.txt');
a(validations.length>=13);a(ensembles.length>=7);
for(const text of validations)roundtrip(text);
for(const text of ensembles)roundtrip(V.from(E.parse(text)).text);
roundtrip(W.third.replace('happens Cue Bell','deny Test Mei intends Bell\nif Trigger Bell triggers Curtain -> Curtain triggers Applause\nhappens Cue Bell')+
 '\nensemble Test in Miss\nvary Bell Curtain\nuniform\nquery Q Bell\nvalidate Checks\njustify Reason Q');
roundtrip(V.edge+'\nmean Positive Height gt 0\nexpect Below First le 1\nexpect Nonzero First ne 0');
a.deepEqual([...ops].sort(),[...S.ops].sort());
for(const op of S.ops)a(G.ops.includes(op),op);
console.log(models+' complete models, '+ops.size+' operations and '+checks+' independent geometric readings passed, including shuffled, rescaled, relabelled-key and moved drawings.');
const fullKey=Array.from({length:2048},(_,i)=>'Name'+i),signs=fullKey.map(k=>['agent',k]);
const all=G.draw(signs,fullKey);
a.doesNotMatch(all,/<text\b|Name\d/);
a.deepEqual(read(all,fullKey),signs);
a.deepEqual(read(transform(all),fullKey),signs);
console.log('All 2,048 distinct signs survived independent decoding twice, including changes of coordinates and polygon winding.');

// Malformed drawings must not be recovered by guessing. A changed but
// well-formed drawing, on the other hand, is a new expression.
let errors=0;
function bad(svg,key){a.throws(()=>read(svg,key));errors++}
const extra=label(115,90,'C');
for(const svg of [
 '',null,doc(),doc(A),doc(frame),doc(frame,A,B),doc(frame,A,right),
 doc(frame,right,A,B,right),doc(frame,A,B,left,right),doc(frame,A,right,B,extra),
 doc(frame,A,left,label(95,88,'B')),doc(frame,label(350,77,'A'),right,B),
 doc(frame,A,left,label(184,70,'B')),doc(frame,A,left,label(224,70,'B')),
 doc(frame,A,left,label(384,70,'B')),doc(frame,A,left,label(380,70,'B')),
 doc(frame,A,left,label(295,120,'B')),doc(frame,A,left,label(295,20,'B')),
 doc(frame,A,left,label(295,20,'B'),rect(0,0,80,30)),
 doc(frame,A,right,B,rect(5,50,50,100)),doc(frame,A,right,B,frame),
 doc(frame,A,right,B,rect(30,120,260,50)),
 doc(rect(10,20,150,80),rect(165,20,210,90),A,B,right),
 doc(frame,A,B,'<polygon points="190,40 200,70 190,100"/>'),
 doc(frame,A,B,'<polygon points="170,60 190,60 170,60"/>'),
 doc(frame,A,B,right.replace('224,70','210,62')),doc(frame,A,B,right.replace('224,70','NaN,70')),
 doc(frame,A,B,right.replace('224,70','5000001,70')),doc(frame,A,B,right.replace('224,70','224,70,34')),
 doc(frame,A,B,right.replace('224,70','410,225')),doc(frame,A,B,right.replace('points=','points="0" points=')),
 doc(frame,A,right,B,'<metadata>Red</metadata>'),doc(frame,A,right,B,'<g/>'),
 doc(frame,A,right,B,'<desc>New</desc>'),doc(frame,A,right,B,'<!-- explanation -->'),
 doc(frame,A,right,B,'<image href="part.svg"/>'),doc(frame,A,right,label(320,68,'two words')),
 doc(frame,A,right,label(320,68,'A &amp; B')),doc(frame,A,right,B).replace('width="360"','width="-10"'),
 doc(frame,A,right,B).replace('width="360"','width="0"'),doc(frame,A,right,B).replace('x="95"','x="95" x="98"'),
 doc(frame,A,right,B).replace('viewBox="0 0 420 220"','viewBox="0 0 0 220"'),
 doc(frame,A,right,B).replace('<rect ','<rect transform="translate(1)" '),
 doc(frame,A,right,B).replace('<polygon ','<polygon data-name="or" '),
 doc(frame,A,right,B).replace('http://www.w3.org/2000/svg','urn:local')
])bad(svg);
for(const entries of [[],['One'],['One','One'],['A','B B'],['','B'],['<','B'],['A',4],fullKey.concat('Overflow')])bad(silent,entries);
for(const q of [
 red.replace('95"','83"'),red.replace('r="20"','r="0"'),red.replace('88,63','92,69'),
 red.replace('<polygon','<circle cx="95" cy="60" r="2"/><polygon'),
 red.replace('<polygon','<circle cx="95" cy="55" r="4.5"/><polygon'),
 red.replace('<polygon','<circle cx="95" cy="55" r="2"/><circle cx="95" cy="55" r="2"/><polygon'),
 red.replace('<polygon','<rect x="81" y="58" width="8" height="16"/><polygon'),
 red.replace('<polygon','<text x="92" y="68">A</text><polygon'),
 red.replace('<polygon','<circle cx="95" cy="55" r="2"/><polygon')
])bad(doc(frame,blue,right,q),key);
const neg=G.draw([['not','A']]);
bad(neg.replace('</svg>',label(56,36,'C')+'</svg>'));
a.throws(()=>G.turn(neg,[0]));a.throws(()=>G.turn(doc(frame,A,right,B),[0,1]));
const fresh=G.reshape(transform(G.draw([['and','A','B']])),[0],'or');
a.deepEqual(read(fresh),[['or','A','B']]);
a.deepEqual(read(G.turn(doc(B,left,A,frame),[0])),[['implies','A','B']]);
a.deepEqual(read(G.turn(transform(G.draw([['implies','Red','Blue']],key)),[0],key),key),[['implies','Blue','Red']]);
console.log(errors+' malformed, ambiguous and out-of-profile drawings or keys rejected. Reshaping and reversal produced the expected new readings.');
