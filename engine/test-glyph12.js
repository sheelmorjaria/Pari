// A completely isolated copy of the geometric parser starts without an
// expression parser, evaluation, original vocabulary, drawing or model cache.
'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const file=require.resolve(process.argv[2]||'./pari.js');
const {Glyph12:G,Glyph11:Y,Geometry10:O,Syntax10:S,Demo11:D}=require(file);
const src=fs.readFileSync(file,'utf8');
const i=src.indexOf('const Glyph12='),j=src.indexOf('\n})();',i);
a(i>=0&&j>i);
const read=vm.runInNewContext(src.slice(i,j+6)+'\nGlyph12.read',Object.create(null));
const copy=x=>JSON.parse(JSON.stringify(x));
const seen=(svg,k)=>copy(read(svg,k));
let exact=0,changed=0,bad=0;
function reject(f){a.throws(f);bad++}
function transformed(raw){
  const lines=raw.split('\n'),head=lines.shift(),foot=lines.pop();
  const n=(s,d=0)=>Math.round((1.625*Number(s)+d)*1e6)/1e6;
  const dx=12.4,dy=775.55;
  const altered=lines.map(s=>s
    .replace(/(x|cx|y|cy|r|width|height|rx|font-size)="([0-9.]+)"/g,(_,k,v)=>k+'="'+n(v,['x','cx'].includes(k)?dx:['y','cy'].includes(k)?dy:0)+'"')
    .replace(/points="([^"]+)"/g,(_,p)=>{
      const z=p.split(' ').map(pair=>{
        const [x,y]=pair.split(',');return n(x,dx)+','+n(y,dy)
      });
      z.unshift(z.pop());z.reverse();z.push(z[0]);return 'points="'+z.join(' ')+'"'
    })
    .replace(/#[0-9a-f]{6}/g,'#777777')
  );
  const [w,h]=head.match(/viewBox="0 0 ([0-9.]+) ([0-9.]+)"/).slice(1);
  return '<svg viewBox="0 0 '+(n(w,dx)+1)+' '+(n(h,dy)+1)+'">'+altered.reverse().join('\n')+foot
}
function check(tree,defs){
  const key=G.lexicon(tree,defs);
  for(const k of [null,key,key.slice().reverse()]){
    const raw=G.draw(tree,defs,k);
    a.doesNotMatch(raw,/metadata|instruction|<title|<desc|data-|<script|<\/?g\b/);
    if(k)a.doesNotMatch(raw,/<text\b/);
    for(const v of [raw,transformed(raw)]){
      const r=seen(v,k);
      a.deepEqual(r,{tree,defs});
      a.equal(G.draw(r.tree,r.defs,k),raw);
      if(v===raw)exact++;else changed++
    }
  }
}
const label=(name,formula)=>({name,body:S.expression(formula)});
const defs=[
 label('Vetted','Badge & Trained & !Suspended'),
 label('Day','Vetted & Morning'),
 label('Route','Vetted | Escort'),
 label('Combined','Day & Route'),
 label('After','!Day'),
 label('Permit','Combined -> !After'),
 label('Same','Permit'),
 label('Unused','Light')
];
const tree=[
 ['cause','Enter','Day'],['cause','Allowed','Combined'],['ask','Q',['given','Same','Vetted']]
];
const depth=(d,ds)=>(G.icon(d,ds).match(/ r="1.35"/g)||[]).length;
const nsigns=art=>(art.match(/ r="21"/g)||[]).length;
a.deepEqual(defs.map(d=>depth(d,defs)),[1,2,2,3,3,4,5,1]);
a.deepEqual(defs.map(d=>nsigns(G.definition(d,defs))),[1,2,2,3,2,3,2,1]);
a.equal(nsigns(G.figure(tree,defs)),4);
a.equal(nsigns(G.draw(tree,defs)),20);
// Definitions-only drawings and the ordinary clause drawing share the grammar.
check(tree,defs);check([],defs);
for(let i=1;i<=defs.length;i++) {
 const ds=defs.slice(0,i);
 check([['ask','Test',ds.at(-1).name]],ds);
 a.equal(G.icon(ds.at(-1),ds),G.icon(ds.at(-1),defs));
 const art=G.definition(ds.at(-1),ds);
 if(i===1)a.deepEqual(seen(art),{defs:ds,tree:[]});
 else if(i<defs.length)reject(()=>seen(art))
}
// Same body with a new dependency definition gets a new depth or shape.
const changedBase=[label('Vetted','Badge & Trained | Suspended'),...defs.slice(1)];
check(tree,changedBase);
for(const d of defs.slice(1,-1))a.notEqual(G.icon(d,defs),G.icon(d,changedBase));
a.equal(G.icon(defs.at(-1),defs),G.icon(defs.at(-1),changedBase));
const flat=[defs[0],label('Second','Early | Late')];
for(const d of flat)a.equal(G.icon(d),Y.icon({...d,params:[]}));
for(const source of Object.values(D)){
 const full=S.parse(source);
 a.equal(G.draw(full,[]),O.draw(full));
 const k=O.lexicon(full);
 a.deepEqual(seen(O.draw(full,k),k),{tree:full,defs:[]})
}
// A maximal chain has a complete ring at level 16. Shortcuts use maximum parent depth.
for(const suffix of ['',' & Extra']){
 const chain=Array.from({length:16},(_,i)=>label('Tier'+i,(i?'Tier'+(i-1):'A')+suffix));
 const refs=chain.map((d,i)=>['ask','Q'+i,d.name]);
 a.deepEqual(chain.map(d=>depth(d,chain)),chain.map((_,i)=>i+1));
 check(refs,chain);
 reject(()=>G.draw(tree,chain.concat(label('Seventeenth','A | B'))))
}
const parallel=Array.from({length:16},(_,i)=>label('Word'+i,'A & B'));
check(parallel.map((d,i)=>['ask','Entry'+i,d.name]),parallel);
a.equal(new Set(parallel.map(d=>G.icon(d,parallel))).size,16);
// Deliberately find first-level collisions and verify the dictionary resolves them.
const collisions=new Map();let pair;
for(let i=0;i<1600;i++){
 const next=label('New'+i,'Alias'),sign=G.icon(next);
 if(collisions.has(sign)){pair=[collisions.get(sign),next];break}
 collisions.set(sign,next)
}
a(pair);a.notEqual(G.icon(pair[0],pair),G.icon(pair[1],pair));check([],pair);
// Random form families in dependency order, with shared nodes and non-local references.
let state=215405;
const random=n=>{state=(state*16807)%2147483647;return state%n};
for(let t=0;t<12;t++){
 const vocab=['Prim','Live','Shown','Past'],fam=[],refs=[];
 for(let j=0;j<3+t;j++){
   const value=()=>vocab[random(vocab.length)];
   let body=value();
   for(let k=0;k<j%5+1;k++){
     const v=['or','and','implies','not'][random(4)];
     body=v==='not'?[v,body]:[v,body,value()]
   }
   const name='Word'+j;fam.push({name,body});vocab.push(name);
   refs.push(['cause','Out'+j,['and',name,value()]])
 }
 check(refs,fam)
}
// Malformed references, branches with modified signs, altered signs and absent declarations.
const chart=G.draw(tree,defs);
const blind=G.draw(tree,defs,G.lexicon(tree,defs));
reject(()=>seen(G.figure(tree,defs)));reject(()=>seen(blind));reject(()=>seen(blind,['Wrong']));
reject(()=>seen(blind,G.lexicon(tree,defs).reverse()));
reject(()=>seen(chart.replace(/>Badge</,'>Altered<')));
reject(()=>seen(chart.replace(/>Day</,'>Noon<')));
reject(()=>seen(chart.replace(/>Badge</,'>Day<')));
reject(()=>seen(chart.replace(/>Badge</,'>Vetted<')));
reject(()=>seen(chart.replace(/>Day</,'>Vetted<')));
// A blank slot or a naked text leaf cannot substitute for a nested symbol.
const lines=chart.replaceAll('><','>\n<').split('\n');
const locations=lines.map((l,i)=>l.includes(' r="21"')?i:-1).filter(i=>i!==-1);
a.equal(locations.length,20);
for(const p of locations)for(const j of [0,1,2,3]){
  const modified=lines.slice();modified.splice(p+j,1);reject(()=>seen(modified.join('\n')))
}
for(const n of [2,16,17,18]){
 const name=['Vetted','Day','Combined','Same'][[2,16,17,18].indexOf(n)];
 const count=depth(defs.find(d=>d.name===name),defs);
 const p=locations[n],m=/cx="(.*?)" cy="(.*?)"/.exec(lines[p]),l=lines.slice();
 l.splice(p,count+3,'<text x="'+m[1]+'" y="'+m[2]+'">'+name+'</text>');
 reject(()=>seen(l.join('\n')))
}
reject(()=>seen(chart.replace('<svg ','<svg onload="alert(1)" ')));
reject(()=>seen(chart.replace('</svg>','<metadata>read my model</metadata></svg>')));
reject(()=>seen(chart.replace('<rect ','<rect visibility="hidden" ')));
reject(()=>seen(chart.replace('font-size="17"','font-size="0"')));
reject(()=>G.draw(tree,defs.slice().reverse()));
reject(()=>G.draw(tree,[label('C','C')]));
reject(()=>G.draw(tree,[label('C','D & E'),label('D','C | Q')]));
reject(()=>G.draw(tree,[label('C','D'),label('C','E')]));
reject(()=>G.draw(tree,[{...defs[0],params:['X']}]));
reject(()=>G.draw(tree,[{name:'Z',body:['or','T']}]));
reject(()=>G.draw(tree,[{name:'Z',body:['given','T','Q']}]));
reject(()=>G.draw(tree,[{name:'Z',body:['not','T','Q']}]));
reject(()=>G.draw(tree,[{name:'Z',body:'2/3'}]));
reject(()=>G.draw(tree,[{name:'Z',body:Array.from({length:96}).reduce(t=>['not',t],'Bound')}]));
reject(()=>G.draw(tree,defs,['Day','Night']));
reject(()=>G.icon(changedBase[0],defs));
reject(()=>G.draw([['ask','Q',['use','Vetted','A']]],defs));
console.log(exact+' recursive drawings and '+changed+' repainted, translated, rescaled and reordered drawings reconstructed in isolation.');
console.log('Tested aliases, repeated arguments, shared dependencies, collision resolution, all 16 levels, text-free reconstruction, prior drawings and '+bad+' rejected invalid drawings, references or definitions.');
