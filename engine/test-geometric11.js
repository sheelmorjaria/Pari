// A completely isolated copy of the geometric parser starts without an
// expression parser, evaluation, original vocabulary, drawing or model cache.
'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const file=require.resolve(process.argv[2]||'./pari.js');
const {Glyph11:G,Geometry10:O,Syntax10:S,Demo11:D,Mine11:M,Book11:B}=require(file);
const src=fs.readFileSync(file,'utf8');
const i=src.indexOf('const Glyph11='),j=src.indexOf('\n})();',i);
a(i>=0&&j>i);
const read=vm.runInNewContext(src.slice(i,j+6)+'\nGlyph11.read',Object.create(null));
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
const ex=(name,params,body)=>({name,params,body:S.expression(body)});
const single=ex('Eligible',[],'Badge & Trained & !Suspended');
const parameter=ex('Ready',['Arg1'],'Arg1 & (Permit | Override) & !Storm');
const two=ex('Signal',['A','B'],'A -> !B');
const three=ex('Alternative',['A','B','C'],'A | B | C');
const four=ex('Missing',['A','B','C','D'],'!(A & B | C & D)');
const defs=[single,parameter,two,three,four];
const tree=[['cause','Entry','Eligible'],['cause','Other',['use','Ready','East']],['cause','Next',['use','Signal','Open','Lock']],['cause','Alert',['use','Alternative','Door','Latch','Car']],['ask','Q',['given',['use','Missing','One','Two','One','Four'],'Eligible']]];
check(tree,defs);
for(const d of defs){
  a.equal(G.icon(d,defs),G.icon(d,defs.slice().reverse()));
  a.equal(G.icon(d,defs),G.icon(d));
  a.doesNotMatch(G.icon(d,defs),/<text|<title|metadata|data-/);
  const [row]=tree.filter(r=>JSON.stringify(r).includes('"'+d.name+'"'));
  a.match(G.figure(row,defs),/^<svg\b/);
  const decl=G.definition(d,defs);
  a.deepEqual(seen(decl),{defs:[d],tree:[]})
}
const multi=Array.from({length:8},(_,j)=>ex('Alias'+j,[],'A & B'));
a.equal(new Set(multi.map(d=>G.icon(d,multi))).size,8);
check(multi.map((d,j)=>['ask','Choice'+j,d.name]),multi);
for(const source of Object.values(D)){
  const full=S.parse(source);
  a.deepEqual(G.draw(full,[]),O.draw(full));
  const k=O.lexicon(full);
  a.deepEqual(seen(O.draw(full,k),k),{tree:full,defs:[]});
  if(source===D.access){
    const folded=full.map(r=>copy(r));
    let count=0;
    function fold(n){
      if(typeof n==='string')return n;
      if(JSON.stringify(n)===JSON.stringify(single.body)){count++;return single.name}
      return [n[0],...n.slice(1).map(fold)]
    }
    const compact=folded.map(fold);
    a(count>=5);
    check(compact,[single])
  }
}
const heads=['and','or','implies'];
const branches=Array.from({length:48},(_,j)=>{
 let expr='First';
 for(let k=0;k<1+(j%16);k++){
   expr=(k+j)%5===0?['not',expr]:[heads[(k*7+j)%3],expr,'Term'+(k+j)]
 }
 return {name:'TermSet'+j,params:[],body:expr}
});
for(let i=0;i<branches.length;i+=8){
  const group=branches.slice(i,i+8);
  check(group.map((d,j)=>['ask','C'+j,d.name]),group)
}
const t=[['cause','Gate','Eligible']],singleArt=G.draw(t,[single]),k=G.lexicon(t,[single]);
const noheader=G.figure(t,[single]),named=G.draw(t,[]);
reject(()=>seen(noheader));
reject(()=>seen(G.draw(t,[single],k)));
const mixed=G.draw(tree,defs);
const removeId=singleArt.replace('>Eligible<','>Unknown<');
a.notEqual(removeId,singleArt);reject(()=>seen(removeId));
const removeBody=singleArt.replace('>Badge<','>Something<');
a.notEqual(removeBody,singleArt);reject(()=>seen(removeBody));
const lines=singleArt.replaceAll('><','>\n<').split('\n');
const medallions=lines.map((l,i)=>l.includes(' r="21"')?i:-1).filter(x=>x>=0);
a.equal(medallions.length,2);
for(const p of medallions){
  for(const j of [1,2,3]){
    const l=lines.slice();l.splice(p+j,1);reject(()=>seen(l.join('\n')))
  }
  const replaceCore=lines.slice();
  replaceCore[p+2]=replaceCore[p+2].replace(/points="([^"]+)"/,(_,s)=>{
    const pairs=s.split(' ').map(p=>p.split(',').map(Number)),xs=pairs.map(v=>v[0]),ys=pairs.map(v=>v[1]),low=Math.min(...ys),high=Math.max(...ys);
    return 'points="'+pairs.map(([x,y])=>x+','+(low+high-y)).join(' ')+'"'
  });
  reject(()=>seen(replaceCore.join('\n')))
}
const q=G.draw([['ask','Q',['use','Ready','West']]],[parameter]);
reject(()=>seen(q.replace(/<text [^>]*>West<\/text>/,'')));
reject(()=>seen(mixed.replace('<svg ','<svg onload="alert(1)" ')));
reject(()=>seen(named.replace('</svg>','<metadata>foo</metadata></svg>')));
for(const ds of [[single,single],multi.concat(single),[ex('Named',[],'Named & Door')],[ex('Named',['X'],'Y & Z')],[ex('Named',['Y','Y'],'Y & Z')],[ex('Bad name',[],'Y & Z')],[{name:'Missing',params:[],body:['use','Q','Missing']}]]){
  reject(()=>G.draw(t,ds))
}
for(const n of [['use','Ready'],['use','Ready','A','B'],['use','Unknown','A'],['use','Eligible','Door'],['use','Ready',['not','A']],'Ready']){
  reject(()=>G.draw([['cause','Y',n]],defs))
}
let learned=0;
for(const source of Object.values(D)){
  const original=S.parse(source),mined=M.discover(original),chosen=M.select(mined);
  const folded=M.fold(original,chosen),defs=chosen.map(B.plain);
  check(folded,defs);
  for(const item of mined){
    const one=M.fold(original,item),defs=[B.plain(item)],K=G.lexicon(one,defs);
    const viaPicture=seen(G.draw(one,defs,K),K),viaText=B.read(B.write(one,defs));
    a.deepEqual(viaPicture,viaText);
    a.deepEqual(M.expand(viaPicture.tree,viaPicture.defs),original);
    learned++
  }
}
const routes=S.parse(D.routes),islands=S.parse(D.transfer);
const original=M.discover(routes).find(c=>c.params.length&&c.gain>0);
a(original);
const reuse=M.match(islands,B.plain(original));a(reuse);
a.equal(G.icon(original),G.icon(reuse));
const chart=M.fold(islands,reuse),shared=[B.plain(original)];
check(chart,shared);
a.deepEqual(M.expand(chart,shared),islands);
console.log(learned+' learned definitions agree across text-free pictures and concept source. Transfer preserves the symbol and the expanded model.');
console.log(exact+' original and '+changed+' reordered, translated, rescaled and repainted concept drawings decoded without model access.');
console.log('Zero to four arguments, eight simultaneous definitions, all four connective families and '+bad+' rejected malformed or changed definitions, signs and uses.');
