// Additional synthetic environments with distinct mappings. The planner
// receives only previous observations. Revealing the remaining settings
// after selection checks whether the grammar can express the true relation.
'use strict';
const fs=require('node:fs'),path=require('node:path')
const home=path.resolve(__dirname,process.argv[3]||'../grounding')
const {Stream13:T,Ground13:G,Induction13:I}=require(process.argv[2]||'./pari.js'),a=require('node:assert/strict')
let trial=0,tally=0,extra=0,failures=0;
const m={controls:['Pump','Heat','Drain','Vent'],left:['L1','L2','L3','L4'],right:['R1','R2','R3','R4']};
for(const f of [(p,h,d,v)=>p&h|d&v,(p,h,d,v)=>h^v,(p,h,d,v)=>(1-p|h)&(d|1-v),(p,h,d,v)=>p&h|1-d|v,(p,h,d,v)=>p^h^d]){
 for(let i=0;i<12;i++){
  let rows=[],u=T.all(m.controls);
  const observe=(controls,kind)=>{
   const c=m.controls.map(key=>controls[key]),r={id:'T'+(1+rows.length),batch:1,kind,intervention:kind==='probe',controls,y:f(...c)}
   for(const [key,columns,k] of [['l',m.left,i],['r',m.right,i+1]]){
    r[key]=Object.fromEntries(columns.map((name,j)=>[name,c[(j*(k%2?1:3)+k)%4]^((k>>j)&1)]))
   }
   rows.push(r)
  }
  observe(u[0],'see');observe(u[15],'see')
  for(let j=0;j<14;j++){
   let plan=G.predict(m,rows).plan
   if(!plan)break
   observe(plan.controls,'probe')
  }
  for(const v of u)if(!rows.some(r=>T.word(m.controls,r.controls)===T.word(m.controls,v)))observe(v,'test')
  let d=G.run(T.write(m,rows))
  if(trial<48){
   a(d.current.certified)
   for(const v of u){
    a.equal(I.predict(d.book[0].body,v),f(...m.controls.map(k=>v[k])));tally++
   }
   extra+=d.current.novel;
  }else{
   a.equal(d.current.certified,false);a.equal(d.current.action,'quarantine')
   a.equal(d.current.left.status,'unique');a.equal(d.current.right.status,'unique')
   a(d.current.failure);failures++
   if(trial===48){
    const save=(f,v)=>{
     if(process.argv[4]==='generate')fs.writeFileSync(path.join(home,f),v)
     else a.equal(fs.readFileSync(path.join(home,f),'utf8'),v)
    }
    save('three-way.csv',d.csv)
    save('three-way.grounding.json',JSON.stringify(d.snapshot,null,2))
    const rows16=rows.map(r=>({...r,kind:'probe'}))
    a.equal(G.run(T.write(m,rows16)).current.left.status,'unexplained')
    const prefix=G.run(T.write(m,rows.filter(r=>r.kind!=='test')))
    a.equal(prefix.current.action,'provisional');a.equal(prefix.book.length,0)
    a.equal(prefix.current.missing.length,9);a.equal(prefix.dialogue.traffic,0)
    a.equal(d.current.novel,9)
   }
  }
  trial++
 }
}
a.deepEqual([trial,tally,extra,failures],[60,768,265,12])
console.log('48 expressible synthetic cases, 768 exhaustive assignment checks and 265 reserved settings passed. Three-way parity produced false uniqueness in 12 different wirings. All 12 were quarantined.')
