// Exact arithmetic tests use analytic areas, first moments and integer counts.
// No simulation, downloaded library or human response is needed.
'use strict';
const a=require('node:assert/strict');
const {Hybrid:H}=require(process.argv[2]||'./pari.js');
const check=(s,n,d=1)=>{
  if(!d){a.equal(s,null);return}
  a.match(s,/^-?\d+(?:\/[1-9]\d*)?$/);
  const [top,bottom='1']=s.split('/');
  a.equal(BigInt(top)*BigInt(d),BigInt(n)*BigInt(bottom),s+' should equal '+n+'/'+d)
};
const lab=(k=6)=>[
 'cause Leave Open & Ready','cause Open High | Ready','coin Ready $Rate',
 'threshold High Tide ge '+k,'uniform Tide 0 10 m'
];
function model(...extra){return H.run([...lab(),...extra],{Rate:'3/5'})}
const base=model(),observed=model('observe Saw Open'),forced=model('do Open 1');
a.deepEqual(base.events,['Leave','Open','Ready','High']);
for(const [x,y] of [['Tide','High'],['High','Open'],['Ready','Open'],['Open','Leave']])a(base.order.indexOf(x)<base.order.indexOf(y));
a.deepEqual(base.axes[0].cells.map(c=>c.range),['{0}','(0,6)','{6}','(6,10)','{10}']);
a.deepEqual(base.axes[0].cells.map(c=>c.weight),['0','3/5','0','2/5','0']);
a.equal(base.total,10);a.equal(base.mean.Tide,'5');
a.equal(base.all.filter(r=>r.raw==='0').length,6);
a.equal(H.query(base,'Leave','Open').p,'15/19');
a.equal(H.query(observed,'Leave').p,'15/19');
a.equal(observed.evidenceMass,'19/25');a.equal(observed.mean.Tide,'107/19');
a.equal(H.query(forced,'Leave').p,'3/5');a.equal(forced.mean.Tide,'5');
a.equal(forced.evidenceMass,'1');a.equal(forced.total,base.total);
a.deepEqual(forced.graph.find(v=>v.name==='Open').parents,['High','Ready']);
a.deepEqual(forced.graph.find(v=>v.name==='Open').inputs,[]);
a.equal(H.query(model('do Open 0'),'Leave').p,'0');
a.equal(H.query(model('do High 0'),'High').yes,0);
a.equal(H.query(model('do Tide 6'),'High').p,'1');
a.equal(H.query(model('do Tide 0'),'High').p,'0');
a.equal(model('do Tide 10').mean.Tide,'10');
a.equal(H.query(model('do Ready 1'),'Leave').p,'1');
a.equal(H.query(model('do Leave 0','do Ready 1'),'Leave').yes,0);
const impossible=model('observe Seen Open','do Open 0');
a.deepEqual(H.query(impossible,'Leave'),{p:null,count:0,yes:0});
a.equal(impossible.evidenceMass,'0');a.equal(impossible.mean.Tide,null);
a(impossible.warnings.length);a(impossible.all.every(r=>!r.passed&&r.failed.includes('Seen')));
const restored=JSON.parse(JSON.stringify(base));
a.deepEqual(H.query(restored,'!Ready | Open','High'),H.query(base,'!Ready | Open','High'));
console.log('Hybrid observation and intervention, mechanism replacement, multiple settings, closed endpoints and JSON replay passed.');

// For Tide uniform on [0,10] the observation Open has likelihood
// r = m/10 on [0,k) and likelihood one on [k,10]. The area under that
// likelihood is kr + (10-k), with first moment (k²r + 100 - k²)/2.
let trials=0;
for(let k=0;k<=10;k++)for(let m=0;m<=10;m++){
 const source=lab(k),par={Rate:m+'/10'};
 const obs=H.run(['observe Saw Open',...source],par);
 const fixed=H.run(['do Open 1',...source],par);
 const d=k*m+10*(10-k);
 check(obs.evidenceMass,d,100);
 check(obs.mean.Tide,1000-(10-m)*k*k,2*d);
 check(H.query(obs,'Leave').p,10*m,d);
 check(H.query(fixed,'Leave').p,m,10);
 check(fixed.mean.Tide,5);check(fixed.evidenceMass,1);
 for(const r of obs.all){
   a.equal(r.passed,r.values.Open);
   if(!r.passed||!d)a.equal(r.mass,null);
   else if(r.ranges.Tide.startsWith('{'))a.equal(r.mass,'0');
   else{
     const length=r.values.High?10-k:k;
     const rate=r.values.Ready?m:10-m;
     check(r.mass,length*rate,d)
   }
 }
 trials++
}
console.log(trials+' probability/threshold pairs agree with independent area and first-moment integrals.');

// Strict comparisons differ on individual points even though their integrals agree.
const continuous=['uniform X -5/2 11/2 m'];
for(const [op,e] of Object.entries({lt:5,le:5,gt:3,ge:3,eq:0,ne:8})){
 const d=H.run([...continuous,'threshold C X '+op+' 2.5']);
 check(H.query(d,'C').p,e,8);check(d.mean.X,3,2);
 const point=d.rows.find(r=>r.ranges.X==='{5/2}');
 a.equal(point.mass,'0');a.equal(point.values.C,['eq','ge','le'].includes(op))
}
const z=H.run([...continuous,'threshold Exact X eq 0','observe Here Exact']);
a.equal(z.evidenceMass,'0');a.equal(z.rows.length,1);
a.deepEqual(H.query(z,'Exact'),{p:null,count:1,yes:1});a.equal(z.mean.X,null);
a.equal(z.rows[0].mass,null);a.equal(z.rows[0].raw,'0');a(z.warnings.length);
const pinned=H.run([...continuous,'threshold Exact X eq 0','do X 0','observe Here Exact']);
a.equal(pinned.evidenceMass,'1');a.equal(pinned.mean.X,'0');
a.deepEqual(H.query(pinned,'Exact'),{p:'1',count:1,yes:1});
const small=H.run(['uniform X 0 1 cm','threshold Tiny X le 1/99999999999999999999999999999']);
a.equal(H.query(small,'Tiny').p,'1/99999999999999999999999999999');
const none=H.run(['coin A 0','coin B 1']);
a.deepEqual(H.query(none,'A'),{p:'0',count:4,yes:2});
a.deepEqual(H.query(none,'A','!B'),{p:null,count:2,yes:1});
a.deepEqual(H.query(none,'A','B & !B'),{p:null,count:0,yes:0});
const several=['uniform X -1 2 hr','uniform Y 2 7 kg','threshold A X gt 0','threshold B Y le 3','cause Both A & B'];
const product=H.run(several);a.equal(product.total,25);
check(H.query(product,'Both').p,2,15);check(H.query(product,'Both','A').p,1,5);
const joint=H.run([...several,'observe Pair Both']);
check(joint.mean.X,1);check(joint.mean.Y,5,2);
const mixed=H.run([...several,'observe Shape A | B']);
check(mixed.evidenceMass,11,15);check(mixed.mean.X,19,22);check(mixed.mean.Y,95,22);
const repeat=H.run([...several,'threshold Same X ge 0','threshold Never X lt -12','threshold Always Y gt -100']);
a.equal(repeat.total,25);a.equal(H.query(repeat,'Never').yes,0);a.equal(H.query(repeat,'Always').yes,25);
a.equal(H.test('A | B & !C -> !B | C',{A:true,B:true,C:false}),false);
a.equal(H.test('A -> B -> C',{A:false,B:true,C:false}),true);
a.equal(H.test('(A -> B) -> C',{A:false,B:true,C:false}),false);
a.throws(()=>H.test('A | Unknown',{A:true}));
a.throws(()=>H.test('A -> Unknown',{A:false}));
a.throws(()=>H.query(impossible,'Ghost'));
a.throws(()=>H.query(base,'Leave','Missing'));
a.throws(()=>H.test('A',{A:1}));
console.log('Multiple continuous variables, all six boundary tests, point witnesses, zero mass, tiny fractions and formula checks passed.');

const malformed=[
 [],['coin A 2'],['coin A 1/0'],['coin A -1/7'],['coin A 3/2'],['coin A NaN'],
 ['coin A 0x01'],['coin A 1e-12'],['coin A $Missing'],['coin A $constructor'],
 ['coin X 0','uniform X 0 4 m'],['uniform X 0 0 m'],['uniform X 1 0 m'],['uniform X 1 2'],
 ['uniform X 0 1 m','do X 2'],['uniform X 0 1 m','do X -0.1'],['coin X 1','do X 1/2'],
 ['coin X 1','do X 2'],['do A 0','coin B 0'],['coin A 0','do A 0','do A 1'],
 ['cause A B','cause B A','do A 1'],['cause A !A'],['cause A Ghost','do A 1'],
 ['threshold A Ghost ge 1'],['threshold A X ge 1','coin X 0'],['uniform X 0 1 m','threshold A X bad 1'],
 ['uniform X 0 1 m','cause Z X'],['coin A 1','observe T Missing'],['coin A 1','observe T A','observe T A'],
 ['coin A 1','cause B A A'],['coin A 1','cause B A || A'],['coin A 1','cause B A && A'],
 ['coin A 1','cause B A ->'],['coin A 1','cause B (A'],['coin A 1','cause B A)'],
 ['coin A 1','cause B '+('!'.repeat(96))+'A'],['coin A 1','observe T A\ndo A 1'],
 ['coin A 1',...Array.from({length:17},(_,i)=>'observe T'+i+' A')],
 ['coin A 1',...Array.from({length:32},(_,i)=>'cause C'+i+' A')]
];
for(const bad of malformed)a.throws(()=>H.run(bad),bad.join(' / '));
const boundary=Array.from({length:12},(_,i)=>'coin X'+i+' 1/2');
const large=H.run(boundary);a.equal(large.total,4096);a.equal(large.evidenceMass,'1');
a.deepEqual(H.query(large,'X0 & X11'),{p:'1/4',count:4096,yes:1024});
a.throws(()=>H.run([...boundary,'coin X12 1/2']));
console.log(malformed.length+' malformed models rejected. The 4,096-cell limit and overflow rejection passed.');
