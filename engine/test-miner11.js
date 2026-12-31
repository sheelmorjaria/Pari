'use strict';
// Independent counts and use-by-use substitution for the abstraction layer.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Mine11:M,Syntax10:S,Demo11:D,Verify:V,Ensemble:E}=require(process.argv[2]||'./pari.js');
const copy=s=>JSON.parse(JSON.stringify(s));
const read=(t,p)=>p.reduce((u,i)=>u[i],t);
const nodes=t=>Array.isArray(t)?t.reduce((s,c)=>s+nodes(c),0):1;
const def=c=>({name:c.name,params:c.params,body:c.body});
const noOverlap=(p,q)=>!p.every((x,i)=>q[i]===x)&&!q.every((x,i)=>p[i]===x);
let trials=0,individual=0,useCount=0;
function check(t,cs){
 const before=copy(t),f=M.fold(t,cs),defs=cs.map(def);
 a.deepEqual(t,before);
 a.deepEqual(M.expand(f,copy(defs)),t);
 const spent=defs.reduce((n,c)=>n+nodes(['define',c.name,...c.params,c.body]),0);
 const saving=nodes(t)-nodes(f)-spent;
 a.equal(saving,cs.reduce((s,c)=>s+c.gain,0));
 const guard=t.findIndex(q=>q[0]==='validate');
 if(guard>=0)a.deepEqual(f.slice(guard),t.slice(guard));
 const paths=[];
 for(const c of cs){
   a.equal(c.definitionCost,2+c.params.length+nodes(c.body));
   a.equal(c.callCost,c.params.length?2+c.params.length:1);
   a.equal(c.before,nodes(t));
   a.equal(c.after,nodes(t)-c.gain);
   a.equal(c.size,nodes(c.body));
   a.equal(c.support,c.uses.length);
   a.equal(c.clauses,new Set(c.uses.map(u=>u.path[0])).size);
   a.equal(c.distinct,new Set(c.uses.map(u=>JSON.stringify(u.args))).size);
   a.deepEqual(M.match(t,def(c)),c);
   for(const {path:p,args} of c.uses){
     a(guard<0||p[0]<guard);
     a(paths.every(q=>noOverlap(p,q)));paths.push(p);
     const map=new Map(c.params.map((v,i)=>[v,args[i]]));
     const sub=x=>Array.isArray(x)?[x[0],...x.slice(1).map(sub)]:map.get(x)??x;
     a.deepEqual(read(t,p),sub(c.body));
     a.deepEqual(read(f,p),args.length?['use',c.name,...args]:c.name);
     useCount++
   }
 }
 trials++
}
function inspect(t){
 const cs=M.discover(t),selected=M.select(cs);
 a.deepEqual(cs,M.analyze(t).candidates);
 a.deepEqual(selected,M.select([...cs].reverse()));
 a(selected.every(c=>c.gain>0));
 a.equal(new Set(cs.map(c=>c.name)).size,cs.length);
 a.equal(new Set(cs.map(c=>JSON.stringify(c.body))).size,cs.length);
 for(const [i,c] of cs.entries()){
   a(c.support>=2&&c.params.length<=4);
   a(c.kind==='exact'?c.params.length===0&&c.distinct===1:c.kind==='template'&&c.distinct>1);
   a(!i||c.gain<=cs[i-1].gain);a.match(c.name,/^[A-Za-z][A-Za-z0-9_]{0,9}$/);
   check(t,[c]);individual++
 }
 check(t,selected);
 return cs
}
const access=S.parse(D.access),routes=S.parse(D.routes),transfer=S.parse(D.transfer),tiny=S.parse(D.short);
for(const [k,text] of Object.entries(D)){
 const t=S.parse(text),cs=inspect(t),chosen=M.select(cs);
 if(k==='short'){a.equal(cs.length,1);a.equal(cs[0].gain,-1);a.equal(chosen.length,0)}
 if(k==='none')a.equal(cs.length,0);
 if(k==='access'){a.deepEqual(chosen.map(c=>[c.name,c.support,c.gain]),[['BadTraNoSu',6,22]])}
 if(k==='pair'){a.equal(chosen.length,2);a.equal(chosen.reduce((s,c)=>s+c.gain,0),24)}
 if(k==='fail')a.equal(S.resolve(M.expand(M.fold(t,chosen),chosen)).status,'fail');
 if(k==='routes')a.deepEqual(chosen.map(c=>[c.name,c.support,c.gain,c.params]),[['XPeOrOvNoS',5,14,['Arg1']]])
}
const c=M.discover(routes)[0],reuse=M.match(transfer,def(c));
a.equal(reuse.support,3);a.equal(reuse.gain,4);check(transfer,[reuse]);
a.deepEqual(reuse.uses.map(x=>x.args),[['Reef'],['Headland'],['Cove']]);
const one=transfer.filter(x=>x[0]!=='cause'||x[1]==='Near'),single=M.match(one,c);
a.equal(single.support,1);a.equal(single.gain,-6);check(one,[single]);
a.equal(M.match(access,c),null);
a.equal(M.match(S.parse(D.transfer.replaceAll('Storm','Ice')),c),null);
a.equal(M.match(S.parse(D.transfer.replaceAll('Permit | Override','Override | Permit')),c),null);
console.log('Seven built-in training models, definitions with net costs, disjoint pair, single-use transfer and held-out vocabulary changes passed.');
const patterns=(...terms)=>terms.map((s,i)=>['ask','Q'+i,S.expression(s)]);
const links=patterns('(X & !Alert) | X','(Y & !Alert) | Y','(Z & !Alert) | Z','(W & !Alert) | Y');
const tied=inspect(links).find(x=>S.formula(x.body)==='Arg1 & !Alert | Arg1');
a(tied);a.equal(tied.support,3);a.equal(tied.params.length,1);
a.equal(M.match([links[3]],tied),null);
const locked=S.parse(D.none);
a.equal(M.discover(locked).length,0);
const multi=[['context','A'],...patterns('P & Q','P & Q'),['ensemble','B','C'],
 ['report','Old','2',['and','P','Q']],['sense','Sense',['and','P','Q'],'1/2','1/2'],
 ['query','T',['given',['and','P','Q'],['and','P','Q']]],['validate','Check'],['possible','Z',['and','P','Q']]];
const q=inspect(multi)[0];
a.deepEqual(q.uses.map(o=>o.path),[[4,3],[5,2],[6,2,1],[6,2,2]]);
a.equal(q.clauses,3);
const local=[['lab','Work'],['for','Aya',['cause','Entry',['and','P','Q']]],['for','Kim',['observe','Open',['and','P','Q']]],['validate','Review']];
a.deepEqual(inspect(local)[0].uses.map(v=>v.path),[[1,2,2],[2,2,2]]);
const collision=copy(routes);collision.splice(1,0,['agent',c.name],['agent','Arg1']);
const fresh=M.discover(collision)[0];a.notEqual(fresh.name,c.name);a.notEqual(fresh.params[0],'Arg1');
a.throws(()=>M.match(collision,c));
const twice=patterns('(P & Q) | (P & Q)');a.equal(inspect(twice)[0].support,2);
const randomOp=['and','or','implies'];
for(const p of randomOp)for(const q of randomOp)for(const r of randomOp)for(const rank of [1,2,3,4]){
 const source=['A','B','C','D','E'].map((v,i)=>{
   const at=k=>k<=rank?v+k:'Stable'+k;
   return ['ask','V'+i,[p,[q,at(1),['not',at(2)]],[r,at(3),at(4)]]]
 });
 const options=inspect(source);
 a(options.some(x=>x.size===8&&x.params.length===rank&&x.distinct===5));
}
console.log('108 generated template families, tied variables, named constants, lexical collisions, pre-check isolation, observation and scope boundaries passed.');
let caught=0;
const bad=fn=>{a.throws(fn);caught++};
const atom=(s,b='X & Y',params=[])=>({name:s,params,body:S.expression(b)});
const f=M.fold(routes,c);
const stale=copy(c);stale.uses[0].args[0]='Wrong';bad(()=>M.fold(routes,stale));
const partial=copy(c);partial.uses.pop();bad(()=>M.fold(routes,partial));
bad(()=>M.fold(transfer,c));
bad(()=>M.fold(routes,M.discover(routes).slice(0,2)));
bad(()=>M.fold(routes,[c,c]));
bad(()=>M.fold(routes,{...c,name:'Permit'}));
bad(()=>M.expand(f,[]));
bad(()=>M.expand(f,[c,c]));
bad(()=>M.expand(f,[{...c,name:'Arg1'}]));
bad(()=>M.expand(f,[{...c,params:[]}]));
bad(()=>M.expand(f,[{...c,params:['Arg1','Arg1']}]));
bad(()=>M.expand(f,[{...c,params:['Arg1','Extra']}]));
bad(()=>M.expand(f,[{...c,params:['A','B','C','D','E']}]));
bad(()=>M.expand(f,[{...c,body:'Unused'}]));
bad(()=>M.expand(f,[{...c,body:['use','Another','Arg1']}]));
bad(()=>M.expand(f,[c,atom('Loop','Loop | Signal')]));
bad(()=>M.expand(f,[c,atom('One','Two | X'),atom('Two','Three & X'),atom('Three','One | X')]));
bad(()=>M.expand(f,[c,atom('Half','X & Y'),atom('More','Half & Y')]));
for(const invalid of ['Bad term','given','use','query','and','1','?','R'.repeat(29)])bad(()=>M.expand(f,[c,atom(invalid)]));
bad(()=>M.expand(f.concat([['validate','New'],['invariant','Check',['use',c.name,'North']]]),[c]));
bad(()=>M.expand(f.concat([['validate','New'],['invariant','Check',c.name]]),[c]));
for(const call of [['use',c.name],['use',c.name,'X','Y'],['use',c.name,['not','P']],['use',c.name,c.name],['use','Unknown','X'],['use',c.name,'Broken name']]){
 const test=copy(f),p=c.uses[0].path;read(test,p.slice(0,-1))[p.at(-1)]=call;
 bad(()=>M.expand(test,[c]))
}
const cycle=[];cycle.push(cycle);bad(()=>M.discover(cycle));
const huge=Array.from({length:40},(_,i)=>['ask','Q'+i,['and','V'+i,'B'+i]]);
const meta=M.analyze(huge);a(meta.diagnostics.truncated);a.equal(meta.diagnostics.pairs,M.limits.perShape);
const libraries=(folder,ending)=>{
 const root=[path.resolve(__dirname,'..',folder),path.resolve(__dirname,'tmp10/kit',folder)].find(fs.existsSync);a(root);
 return fs.readdirSync(root).filter(f=>f.endsWith(ending)).map(f=>fs.readFileSync(path.join(root,f),'utf8'))
};
const labs=libraries('validation','.pari.txt'),ensembles=libraries('ensembles','.ensemble.txt');
for(const text of labs.concat(ensembles.map(s=>V.from(E.parse(s)).text)))inspect(S.parse(text));
console.log(individual+' candidates, '+trials+' reversible candidate/selection trials and '+useCount+' independently checked uses across synthetic and supplied models.');
console.log(caught+' malformed definitions, cycles, overlaps, stale uses, invalid scope edits and collisions rejected. Bounded search disclosed truncation.');
