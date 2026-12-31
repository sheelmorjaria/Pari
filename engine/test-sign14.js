// Independent inverse and tamper checks for the four-dot geometric operators.
'use strict';
const a=require('node:assert/strict'),{Sign14:C,Logic14:L}=require(process.argv[2]||'./pari.js');
const same=(x,y)=>a.deepEqual(x,y);
let rejected=0,drawings=0,assignments=0;
function reject(f){a.throws(f);rejected++}
const table='0110',name='Xor',fields=['Pump','Heat','Drain','Vent'],body=['op','Pump',['op','Heat','Drain']];
const basic={fields,name,table,body};
same(C.readText('fields Pump Heat Drain Vent\noperator Xor 00=0 01=1 10=1 11=0\nrule Xor(Pump, Xor(Heat, Drain))'),basic);
function evaluate(t,k,v){
 if(typeof t==='string')return v[t];
 const l=evaluate(t[1],k,v);
 if(t[0]==='not')return l===1?0:1;
 const r=evaluate(t[2],k,v);
 if(t[0]==='and')return l*r;
 if(t[0]==='or')return Math.max(l,r);
 const bit=l? (r?1:2):(r?4:8);
 return Number(!!(k&bit))
}
const trials=n=>Array.from({length:n},(_,i)=>i);
for(const k of trials(16)){
 const t=k.toString(2).padStart(4,'0'),gloss=L.name(t);
 for(const mask of trials(16)){
  const [b,c,d,e]=fields.map((f,i)=>mask>>i&1?['not',f]:f);
  const structures=[
   ['op',['op',['op',b,c],d],e],
   ['and',['op',b,['or',c,d]],e],
   ['op',['or',b,c],['and',d,e]],
   ['or',b,['and',['op',c,d],e]],
   ['op',b,['op',c,['op',d,e]]]
  ];
  for(const expr of structures){
   const rec={name:gloss,table:t,fields,body:expr},z=C.write(fields,rec);
   same(C.readText(z.text),rec);same(C.readSVG(z.svg),rec);
   a.doesNotMatch(z.svg,/data-|metadata|foreignObject|<script|href=|id=|NaN|undefined/);
   const grid=Array.from(z.svg.matchAll(/<circle cx="(141|213)" cy="(185|253)" r="\d+" fill="([^"]+)"/g));
   a.equal(grid.length,4);
   for(const [,x,y,col] of grid)a.equal(col==='none'?0:1,Number(t[(x==='141'?0:1)+(y==='185'?0:2)]));
   drawings++;
   if(L.tables.includes(t)){
    a.equal(z.text.split('rule ')[1],L.print(expr,t));
    same(L.read(z.text.split('rule ')[1],t),expr);
    for(const r of trials(16)){
     const v=Object.fromEntries(fields.map((f,i)=>[f,r>>i&1]));
     a.equal(L.predict(expr,t,v),evaluate(expr,k,v));assignments++
    }
   }
  }
 }
}
const {svg,text}=C.write(fields,basic);
same(C.readText('  '+text.replace(/\n/g,'\r\n')+' \t'),basic);same(C.readSVG('\n'+svg+' '),basic);
function alter(source,x,y){
 const changed=source.replace(x,y);a.notEqual(source,changed);return changed
}
for(const [x,y] of [
 ['r="13" fill="none"','r="16" fill="#bdedcd"'],
 ['cx="-9" cy="-9"','cx="9" cy="9"'],
 ['r="5.5" fill="#bdedcd"','r="5" fill="none"'],
 ['y1="99"','y1="299"'],
 ['width="988"','width="987"'],
 ['Pump<','River<'],
 ['Vent<','Pump<'],
 ['<line','<metadata>hidden</metadata><line'],
 ['<svg ','<svg onload="alert(1)" '],
 ['</svg>','<script/></svg>'],
 ['</svg>','</svg><svg/>'],
 ['</svg>',''],
 [/<g transform="translate\(\d+ \d+\)">/,'<g transform="translate(0 0)">'],
 [/<g .*?<\/g>/,''],
 [/<text [^>]+>Xor<\/text>/,''],
 [/<line [^>]+\/>/,'']
])reject(()=>C.readSVG(alter(svg,x,y)));
for(const [x,y] of [
 ['01=1','10=1'],['11=0','11=2'],['rule','apply'],['Pump,','!Foo,'],
 ['Pump,','Pump '],['Heat, Drain','Heat, !!Drain'],['Xor(','Xnor('],
 ['fields','fields Vent'],['rule Xor(Pump, Xor(Heat, Drain))','rule Xor(Xor(Xor(Pump,Pump),Heat),Xor(Heat,Drain))'],
 ['operator Xor','operator <svg>']
])reject(()=>C.readText(alter(text,x,y)));
for(const x of [svg+'x',null,'',svg.repeat(20),{},[]])reject(()=>C.readSVG(x));
for(const x of [text+'x',null,'',text.repeat(50),{},[]])reject(()=>C.readText(x));
for(const f of [[],Array(1),[1,2],['1A'],['A','A'],['A','B','C','D','E','F'],['x<y'],['ab'.repeat(15)],null])reject(()=>C.write(f,{name,table,body:'A'}));
const cycle=['op','Pump'];cycle.push(cycle);
for(const b of [cycle,'Missing',['bad','Pump','Heat'],['not',['not','Heat']],['not','Pump','Drain'],['op','Pump'],['op','Pump','Heat','Drain'],['and'],[1,2,3],['not',null],null,{},new Set(),true])reject(()=>C.write(fields,{name,table,body:b}));
for(const t of ['011','0120',1001,null,{},'01100',new String('0011')])reject(()=>C.write(fields,{name,table:t,body}));
for(const word of ['3','-bad','a\nscript','A'.repeat(29),undefined,{}])reject(()=>C.write(fields,{name:word,table,body}));
for(const f of [['Xor'],['constructor','valueOf','toString','op','not'],trials(5).map(i=>'Name_'+i+'a'.repeat(22))]){
 const point=['not',f[0]],u=f.length===5?f[4]:f[0],p={fields:f,name:u,table,body:['op',['or',point,u],['op',point,u]]};
 for(const b of ['Xor'===f[0]?'Xor':u,point,p.body]){
  const rec={...p,body:b},z=C.write(f,rec);same(C.readSVG(z.svg),rec);same(C.readText(z.text),rec)
 }
}
// A visible substitution with the same geometry denotes the new field; the
// vocabulary in the bottom strip remains complete and ordered.
same(C.readSVG(alter(svg,'>Pump<','>Vent<')),{...basic,body:['op','Vent',body[2]]});
same(C.readSVG(alter(svg,'>Xor<','>Toggle<')),{...basic,name:'Toggle'});
same(C.readText(alter(text,'10=1','10=0')),{...basic,table:'0100'});
// Changing the grid and every matching application really changes the rule.
let swapped=svg.replace(/r="16" fill="#bdedcd" stroke="#bdedcd"/g,'r="13" fill="none" stroke="#cfdfda"')
  .replace(/r="5.5" fill="#bdedcd" stroke="#bdedcd"/g,'r="5" fill="none" stroke="#cfdfda"');
same(C.readSVG(swapped),{...basic,table:'0000'});
console.log(drawings+' geometric and text round trips across all 16 truth tables, '+assignments+' signed rule evaluations and '+rejected+' malformed or altered inputs checked. Visible changes recovered without source metadata.');
