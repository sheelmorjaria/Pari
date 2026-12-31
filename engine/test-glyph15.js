// Verify the two framework grammars using an independent spatial lookup.
'use strict';
const a=require('node:assert/strict'),{Glyph15:G}=require(process.argv[2]||'./pari.js');
const styles=['tree','matrix'],roles=['base','space','time','context'];
const axes=['Light','North','After','Indoor','Bay'].map((name,i)=>({name,role:roles[i%4]}));
const reject=fn=>{a.throws(fn);failures++};
let count=0,entries=0,failures=0;
const copy=m=>JSON.parse(JSON.stringify(m));
function inspect(svg,model,style){
 const dims=svg.match(/viewBox="0 0 (\d+) (\d+)"/);a(dims);
 const [w,h]=dims.slice(1).map(Number);
 const group=Array.from(svg.matchAll(/<g transform="translate\(([0-9.]+) ([0-9.]+)\)">(.+?)<\/g>/g),r=>{
   let x=+r[1],y=+r[2],s=r[3];a(x>0&&x<w&&y>0&&y<h);
   const label=Array.from(s.matchAll(/<text [^>]*>([^<]+)<\/text>/g),t=>t[1]);
   return {x,y,s,label}
 });
 const inputs=group.filter(g=>g.label.length===2);
 const cells=group.filter(g=>g.label.length===1);
 a.equal(cells.length,model.values.length);
 a.equal(inputs.length,model.axes.length);
 const ordered=inputs.sort(style==='tree'?(a,b)=>a.x-b.x:(a,b)=>a.y-b.y);
 a.deepEqual(ordered.map(x=>x.label),model.axes.map(x=>[x.name,x.role.toUpperCase()]));
 const rows=[...new Set(cells.map(g=>g.y))].sort((x,y)=>x-y);
 const cols=[...new Set(cells.map(g=>g.x))].sort((x,y)=>x-y);
 if(style==='tree'){
   a.equal(rows.length,cells.length);a.equal(cols.length,1);
   a.equal((svg.match(/<path d="M \d+ \d+ C /g)||[]).length,2*(cells.length-1))
 }else{
   a.equal(rows.length,2**Math.ceil(inputs.length/2));a.equal(cols.length,2**Math.floor(inputs.length/2))
 }
 const found=new Set();
 for(const c of cells){
   const j=rows.indexOf(c.y)*cols.length+cols.indexOf(c.x);
   a.equal(c.label[0],model.values[j]);a(!found.has(j));found.add(j);
   const [n,d=1]=model.values[j].split('/').map(Number);
   const bounds=c.s.match(/^<rect x="([-.0-9]+)" y="([-.0-9]+)" width="(\d+)" height="(\d+)"/);
   a(bounds);a(c.x+Number(bounds[1])>=0&&c.y+Number(bounds[2])>=0);
   a(c.x+Number(bounds[3])/2<=w&&c.y+Number(bounds[4])/2<=h);
   if(style==='matrix')a(Number(bounds[3])<=(cols[1]-cols[0]||w));
   a(Number(bounds[4])<=rows[1]-rows[0]);
   if(model.kind==='chance'){
     const amount=Number(c.s.match(/stroke-dasharray="([0-9.]+) 82"/)[1]);
     a(Math.abs(amount/(2*Math.PI*13)-n/d)<1e-7)
   }else if(model.kind==='grade'){
     const amount=Number(c.s.match(/width="([0-9.]+)" height="14" rx="1"/)[1]);
     a(Math.abs(amount/52-n/d)<1e-7)
   }else{
     const color=c.s.match(/r="11" fill="([^"]+)"/)[1];a.equal(color==='#ffffff',n===0)
   }
   entries++;
 }
}
function check(model){
 const before=copy(model);
 for(const style of styles){
   const svg=G.write(model,style);a.doesNotMatch(svg,/metadata|data-|<script|foreignObject|<image|<title|<desc|<!--|href|\bNaN\b|\bundefined\b/);
   const result=G.read(' \n'+svg+'\n');a.deepEqual(result,{model,style});
   a.equal(G.write(result.model,result.style),svg);a.deepEqual(model,before);
   inspect(svg,model,style);
   count++
 }
}
for(let n=1;n<=3;n++)for(let i=0;i<2**(2**n);i++){
 const values=Array.from({length:1<<n},(_,j)=>String((i>>j)&1));
 for(const task of ['event','degree'])check({task,kind:'binary',axes:axes.slice(0,n),values})
}
const fractions=['0','1/3','9/10','1','1/1000000','999999/1000000','857141/999991','2/5'];
for(let n=1;n<=5;n++)for(let i=0;i<8;i++){
 const values=Array.from({length:1<<n},(_,j)=>fractions[(i+j)%8]);
 const inputs=axes.slice(0,n).map((t,j)=>({name:i===7?'Ax'+String(j).repeat(18):t.name,role:roles[(i+j)%4]}));
 for(const kind of ['chance','grade'])check({task:kind==='chance'?'event':'degree',kind,axes:inputs,values})
}
const m={task:'event',kind:'chance',axes:axes.slice(0,2),values:['0','1/4','3/4','1']};
for(const style of styles){
 const s=G.write(m,style),g=G.write({...m,kind:'grade',task:'degree'},style);
 for(const [t,find,to] of [[s,'1/4','3/4'],[s,'20.420352','20.420353'],[s,'0,-11 11,0','0,-10 11,0'],[s,'SPACE','TIME'],[s,'#d0e0d7','#000000'],[s,'width="','id="M" width="'],[s,'</svg>','<script/></svg>'],[s,'</svg>',''],[s,'Light','bad name'],[s,'North','Light'],[s,'>0<','>1<'],[g,'width="13.000000"','width="24.000000"'],[g,'3/4','3/7'],[g,'Measured degree','Event probability']]){
   const bad=t.replace(find,to);a.notEqual(bad,t);reject(()=>G.read(bad))
 }
 const changed=s.replace('>Light<','>Power<');
 const read=G.read(changed);a.equal(read.model.axes[0].name,'Power');a.deepEqual(read.model.values,m.values);
 const revision=s.replace('>1/4<','>3/4<').replace('20.420352 82','61.261057 82');
 a.deepEqual(G.read(revision).model.values,['0','3/4','3/4','1']);
}
const tree=G.write(m,'tree');
reject(()=>G.read(tree.replace(/(<path d="M )\d+( \d+ C )/,'$10$2')));
reject(()=>G.read(tree.replace(/<path d="M \d+ \d+ C [^>]+>/,'')));
for(const style of ['diagram',null,0,undefined])reject(()=>G.write(m,style));
for(const x of [null,'','<svg/>',{},'x'.repeat(151000)])reject(()=>G.read(x));
for(const values of [[],new Array(4),['1','0'],...['3/0','2/4','-1','0/1','1/1','1/1000001','2e-2','0.4','1/3/4','01',' 1','0\n',-1,2,true,1,null,{},[]].map(y=>['1','0','0',y])])
 reject(()=>G.write({...m,values},'tree'));
for(const kind of ['binary','grade','number',null])reject(()=>G.write({...m,kind},'matrix'));
for(const bad of [{meta:'not visible'},{task:'outcome'},{axes:[]},{axes:new Array(2)},{axes:[axes[0],axes[0]]},{axes:[{name:'Field',role:'Time'},axes[0]]},{axes:[{name:'Field',role:'time',hint:2},axes[0]]}])reject(()=>G.write({...m,...bad},'tree'));
for(const name of ['foo-bar','<script>','1abc','A'.repeat(21),null,'','\n','a"b'])reject(()=>G.write({...m,axes:[{name,role:'base'},axes[0]]},'matrix'));
console.log('Two framework grammars passed '+count+' reversible SVG checks, '+entries+' independent spatial value checks and '+failures+' malformed or inconsistent inputs.');
