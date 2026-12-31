// Offline verification. Expected masses come from integer counts of a
// finite population. Never use the workbench to compute expected values.
'use strict';
const a=require('node:assert/strict');
function exact(actual,n,d=1,why='mass'){
  n=BigInt(n);d=BigInt(d);
  a(d>0n,'Reference probability needs a positive denominator.');
  const x=String(actual),m=/^(\d+)(?:\.(\d+)|\/(\d+))?$/.exec(x);
  a(m,why+' should be an exact number, found '+x);
  const numerator=BigInt(m[1]+(m[2]||'')),denominator=m[3]?BigInt(m[3]):10n**BigInt((m[2]||'').length);
  a(denominator>0n,why+' denominator is zero.');
  a.equal(numerator*d,n*denominator,why+' expected '+n+'/'+d+', found '+x);
}
const {Ensemble:E,Scopes:S}=require(process.argv[2]||'./pari.js');
const clone=x=>JSON.parse(JSON.stringify(x));
function round(text){
 const d=E.parse(text), p=clone(d.packet), b=E.decode(p);
 a.deepEqual(p,d.packet,'The decoder mutated the packet.');
 a.equal(b.text,d.text,'Ensemble text changed on decoding.');
 for(const k of ['packet','priorCount','rows','best','beliefs','queries'])a.deepEqual(b[k],d[k],k+' changed on decoding.');
 a.deepEqual(E.parse(d.text).packet,d.packet);
 return d;
}
const header=`context Terminal
roles Person Event Site Record
type Person circle
type Event capsule
type Sailing diamond extends Event
type Site hexagon
type Record box
object Ari Person
object Bea Person
object Cal Person
object Signal Event
object Rise Event
object Sail Sailing
object Pier Site
object Log Record
allow occurs
allow belief
allow possible
allow report
allow if
frame Ari Pier Log 2027-01-02T07:00Z 2027-01-02T09:00Z`;
const lines=(...ss)=>ss.filter(Boolean).join('\n');
function model(section,options={}){
 const {record='',view='',nested='',others='',vary='Signal Sail',target='View',guard='',prior='uniform',queries='query Q Sail'}=options;
 return lines(header,record,'scope View belief Bea'+guard,view,nested,'end',others,'ensemble Fleet in '+target,'vary '+vary,prior,section,queries);
}
const bits=d=>d.rows.map(r=>r.bits).sort();
const q=(d,key='Q')=>{const found=d.queries.filter(t=>t.id===key);a.equal(found.length,1);return found[0]};
const row=(d,b)=>{const found=d.rows.filter(r=>r.bits===b);a.equal(found.length,1);return found[0]};
const winners=(d,best)=>{a.deepEqual([...d.best].sort(),best);a.deepEqual(d.rows.filter(r=>r.best).map(r=>r.bits).sort(),best)};
const measure=(m,num,den,note)=>{if(!den)a.equal(m,null,note+' is undefined');else exact(m,num,den,note)};
const pk=round(E.sample);
a.deepEqual(bits(pk),['00','10','11']);a.equal(pk.priorCount,3);
for(const [b,n] of [['00',2],['10',3],['11',5]]){
 exact(row(pk,b).prior,n,10); exact(row(pk,b).posterior,n,10);
}
winners(pk,['11']);
a.equal(pk.beliefs.Open,'yes');a.equal(pk.beliefs.Leave,'yes');
const uniform=round(model(''));
a.equal(uniform.priorCount,4);a.deepEqual(bits(uniform),['00','01','10','11']);
winners(uniform,['00','01','10','11']);a.equal(uniform.beliefs.Signal,'unknown');a.equal(uniform.beliefs.Sail,'unknown');
for(const r of uniform.rows){exact(r.prior,1,4);exact(r.posterior,1,4)}
console.log('Harbour and an independent uniform two-event model agree with their exact expected populations.');

// Compare finite populations directly. The four rows represent 2, 3, 0
// and 7 equally weighted members. Listening for a signal or sailing
// retains 2 out of 5 members when either holds, or 4 out of 5 otherwise.
// The zero-mass row still exists for logic. Explore all truth tables
// for the admissibility filter and the hard observation independently.
const all=['00','01','10','11'];
const population=[2,3,0,7];
const table=population.map((n,i)=>'mass '+all[i]+' '+n).join('\n');
const select=(xs,mask)=>xs.filter(i=>mask&(1<<i));
const sum=(xs,f)=>xs.reduce((n,i)=>n+f(i),0);
function truth(mask){
 const terms=[];
 for(let i=0;i<4;i++)if(mask&1<<i)terms.push('('+(i&2?'':'!')+'Signal & '+(i&1?'':'!')+'Sail)');
 return terms.length?'('+terms.join(' | ')+')':'(Sail & !Sail)';
}
const questions='query Q Sail\nquery C Sail given Signal\nquery D (Signal | Sail) given !Sail\nquery U !Sail\nquery H (Sail | !Sail)';
let cases=0;
for(let keep=0;keep<16;keep++)for(let see=0;see<16;see++){
 const initial=select([0,1,2,3],keep),survive=select(initial,see),source=model(lines(
   'require Allowed '+truth(keep),
   'observe Viewpoint '+truth(see),
   'sense Mic (Signal | Sail) 2/5 4/5',
   'report Scout 4 Sail',
   'report Clerk 4 !Sail',
   'report Crew 1 Signal'),{prior:table,queries:questions});
 const d=cases%31?E.parse(source):round(source);
 a.equal(d.priorCount,initial.length);
 a.deepEqual(bits(d),survive.map(i=>all[i]));
 const p=i=>population[i],post=i=>p(i)*(i?2:4),total=sum(initial,p),newTotal=sum(survive,post);
 for(const i of survive){
   const r=row(d,all[i]);
   measure(r.prior,p(i),total,'prior row '+r.bits);
   measure(r.posterior,post(i),newTotal,'posterior row '+r.bits);
 }
 // Higher priority evidence always ties here. The lower tier decides.
 const good=survive.some(i=>i>=2)?survive.filter(i=>i>=2):survive;
 winners(d,good.map(i=>all[i]));
 for(const [event,bit] of [['Signal',2],['Sail',1]]){
   const n=good.filter(i=>i&bit).length;
   a.equal(d.beliefs[event],!good.length?'empty':!n?'no':n===good.length?'yes':'unknown');
 }
 for(const [id,target,given] of [['Q',10,15],['C',10,12],['D',14,5],['U',5,15],['H',15,15]]){
   const prior=select(initial,given),current=select(survive,given),matches=select(current,target);
   const ans=q(d,id);
   measure(ans.prior,sum(select(prior,target),p),sum(prior,p),id+' prior');
   measure(ans.posterior,sum(matches,post),sum(current,post),id+' posterior');
   a.equal(ans.possible,current.length?matches.length>0:null,id+' possible');
   a.equal(ans.necessary,current.length?matches.length===current.length:null,id+' necessary');
 }
 cases++;
}
console.log(cases+' independent pairs of Boolean filters and observations passed, including impossible and zero-mass conditions.');

// The same three independent draws are specified in a different order
// from vary. Integer populations have denominator 3*4*5.
const three='Signal Rise Sail',ind='independent Sail 2/5\nindependent Signal 1/3\nindependent Rise 3/4';
const independent=round(model('',{vary:three,prior:ind,queries:'query Q (Signal & Rise & Sail)\nquery T Sail given (Signal & !Rise)'}));
a.equal(independent.rows.length,8);
const counts=[];
for(let i=0;i<8;i++){
 const name=i.toString(2).padStart(3,'0'),n=(i&4?1:2)*(i&2?3:1)*(i&1?2:3);
 counts.push('mass '+name+' '+n);
 for(const k of ['prior','posterior'])exact(row(independent,name)[k],n,60);
}
exact(q(independent).prior,1,10);exact(q(independent,'T').posterior,2,5);
const reduce='require Trip Sail -> (Rise & Signal)\nobserve AtPier (Signal | !Rise)\nsense Lamp (Signal & !Sail) 0.25 0.75\nsense Watch !Sail 2/7 4/7';
const A=round(model(reduce,{vary:three,prior:ind,queries:questions}));
const B=round(model(reduce.split('\n').reverse().join('\n'),{vary:three,prior:counts.join('\n'),queries:questions}));
a.deepEqual(A.queries,B.queries);
a.deepEqual(bits(A),['000','100','110','111']);
for(const b of bits(A))for(const key of ['prior','posterior'])a.equal(row(A,b)[key],row(B,b)[key]);
a.equal(A.priorCount,5);
// Four remaining posterior weights are 6*3*2, 3*1*2, 9*1*2, 6*3*4.
exact(q(A).posterior,72,132);exact(q(A,'C').posterior,72,96);
const big=round(model(Array.from({length:9},(_,i)=>'sense Reading'+i+' Sail 101/103 97/103').join('\n'),{vary:'Sail'}));
exact(q(big).posterior,101n**9n,101n**9n+97n**9n);
console.log('Independent, joint and constrained populations agree, with multi-reading updates beyond floating-point precision.');

// A categorical report ranks explanations without changing probability.
// Weak reports are counted within each priority, with no trade between
// tiers. Direct local signs act like the lowest-priority soft reports.
const direct='happens Old Sail';
const raw=model('',{view:direct,record:'absent R Signal\nabsent D Sail',
 nested:'scope Deep belief Ari when Sail\nhappens A Signal\nend',
 others:'scope Else belief Cal\nhappens E Sail\nend'});
const base=round(raw),snapshot=base.text;
const put=(d,line)=>E.change(d,{op:'put',line}),drop=(d,id)=>E.change(d,{op:'drop',id});
winners(base,['01','11']);
const override=put(base,'report Harbour 9 !Sail');
winners(override,['00','10']);exact(q(override).posterior,1,2);
const tie=put(override,'report Officer 9 Sail');
winners(tie,['01','11']); // The two reports tie. The old direct sign decides.
const low=put(tie,'report Reader 1 !Sail');
winners(low,['00','10']);
const replaced=put(low,'report Reader 1 Signal');
winners(replaced,['11']);
const removed=drop(drop(drop(replaced,'Reader'),'Officer'),'Harbour');
a.deepEqual(removed.packet,base.packet);a.equal(base.text,snapshot);
const oneHigh='report Top 9 !Sail',manyLow=Array.from({length:7},(_,i)=>'report Low'+i+' 8 Sail');
for(const pack of [[...manyLow,oneHigh],[oneHigh,...manyLow]]){
 const d=round(model(pack.join('\n'),{view:direct}));
 winners(d,['00','10']);a.equal(d.beliefs.Sail,'no');a.equal(d.beliefs.Signal,'unknown');
}
const vote=round(model('report A 5 Sail\nreport B 5 !Sail\nreport C 5 Sail'));
winners(vote,['01','11']);
const exactTie=round(model('report A 5 Sail\nreport B 5 !Sail'));
winners(exactTie,all);a.equal(exactTie.beliefs.Sail,'unknown');
const prevailing=put(override,'observe Confirm Sail');
winners(prevailing,['01','11']);exact(q(prevailing).posterior,1);
const noise=put(override,'sense Mic Sail 1 0');
winners(noise,['00','10']);exact(q(noise).posterior,1);
a.equal(q(noise).necessary,false);a.equal(q(noise).possible,true);
const restored=drop(noise,'Mic');a.deepEqual(restored.packet,override.packet);
// New sign assignment, changed nested guard, original record and sibling retained.
const undoable=clone(override.packet);
const revised=E.revise(override);
a.equal(S.status(revised,'Terminal','Signal'),'no');a.equal(S.status(revised,'Terminal','Sail'),'no');
a.equal(S.status(revised,'View','Signal'),'unknown');a.equal(S.status(revised,'View','Sail'),'no');
a.equal(S.status(revised,'Deep','Signal'),'inactive');a.equal(S.status(revised,'Else','Sail'),'yes');
const win=E.revise(put(override,'observe Uphold Sail'));
a.equal(S.status(win,'View','Sail'),'yes');a.equal(S.status(win,'Deep','Signal'),'yes');
a.equal(S.status(win,'Terminal','Sail'),'no');
const preview=E.preview(override,'01');
const previewNodes=preview.nodes.filter(n=>n.kind==='possible');
a.equal(previewNodes.length,1);
a.equal(S.status(preview,previewNodes[0].id,'Signal'),'no');
a.equal(S.status(preview,previewNodes[0].id,'Sail'),'yes');
a.equal(S.status(preview,'View','Sail'),'yes');a.equal(S.status(preview,'Terminal','Sail'),'no');
a.deepEqual(override.packet,undoable);
const inconsistent=put(prevailing,'observe Opposite !Sail');
a.equal(inconsistent.rows.length,0);a.equal(inconsistent.beliefs.Sail,'empty');
a.throws(()=>E.revise(inconsistent));a.throws(()=>E.preview(inconsistent,'01'));
a.deepEqual(drop(inconsistent,'Opposite').packet,prevailing.packet);
console.log('Priority ties, majority within tiers, categorical overrides, retractions, previews, revision and inactive descendants passed.');

// Independent receiver coordinates. Only an explicit take reaches the
// parent. If the parent denies Sail and says it, no classical completion
// can respect the import. A disagreement elsewhere must not prune worlds.
const hostile='happens R Sail\nabsent D Sail';
const conflict=round(model('',{record:hostile,view:'take Sail'}));
a.equal(conflict.priorCount,0);a.deepEqual(bits(conflict),[]);a.equal(q(conflict).prior,null);
const undecided=round(model('',{view:hostile}));
winners(undecided,all);a.equal(undecided.beliefs.Sail,'unknown');
a.equal(S.status(E.revise(undecided),'View','Sail'),'unknown');
const scoped=round(model('',{record:hostile,view:'if Permit Sail -> Signal'}));
a.deepEqual(bits(scoped),['00','10','11']);
const take=round(model('',{record:'absent R Signal',view:'take Signal\nif Permit Sail -> Signal\nhappens S Sail'}));
a.deepEqual(bits(take),['00']);winners(take,['00']);
const signed=round(model('',{view:'if Permission !Signal -> !Sail\nif Travel !Sail -> Signal'}));
a.deepEqual(bits(signed),['10','11']);
const inside=round(model('',{record:'happens H Rise',guard:' when Rise',view:'happens H Sail'}));
winners(inside,['01','11']);
a.throws(()=>E.parse(model('',{record:'absent H Rise',guard:' when Rise'})));
console.log('Ranked direct conflict versus hard imported conflict, signed rules, guard activity and reference isolation passed.');

// Malformed programs should fail during validation, even if observations
// would produce an empty set.
const invalid=[
 ...['Signal Signal','Signal Missing','Signal Pier','Bea',''].map(vary=>model('',{vary})),
 ...['','uniform\nuniform','independent Signal 0.5',ind,
    'independent Signal 2\nindependent Sail 1/2',
    'independent Signal -1/3\nindependent Sail 1/2',
    'independent Signal 1/0\nindependent Sail 1/2',
    'uniform\n'+table,table+'\nmass 11 1',table.replace('mass 11 7',''),
    table.replace('mass 11 7','mass 11 -1'),table.replace('mass 11 7','mass 12 7'),
    table.replace('mass 11 7','mass 1 7'),all.map(x=>'mass '+x+' 0').join('\n')].map(prior=>model('',{prior})),
 ...['report Bad 10 Sail','report Bad 0 Sail','report Bad -1 Sail','report Bad 2.3 Sail',
 'observe Bad Rise','report Bad 1 (Sail | Unknown)','require Broken !','sense Bad Sail 1/2',
 'sense Bad Sail 7/6 1/5','sense Bad !Signal 1 -0.01','sense Bad Signal 1/0 1','sense Bad Signal 1/2 1/2 1/2',
 'observe Again Sail\nreport Again 2 !Sail','report Q 1 Signal','require Q Signal','observe Q Signal','sense Q Sail 1 0',
 'observe Never (Sail & !Sail)\nreport Dormant 1 Unknown'].map(l=>model(l)),
 ...['','query Q','query Q Rise','query X Sail given','query X Sail given Sail given Signal',
 'query Q Sail Signal','query Q & Sail','query Q (Signal | Sail','query Q Signal ->',
 'query Q (Signal || Sail)','query Q Signal <-> Sail','query Q Signal)'].map(queries=>model('',{queries})),
 model('',{target:'Terminal'}),model('',{target:'Absent'}),model('',{target:'Else',others:'scope Else possible\nend'})
];
for(const bad of invalid)a.throws(()=>E.parse(bad),'Unexpected acceptance of '+bad.slice(header.length));
const read=round(model('sense Probe Sail 1/2 1/2'));
for(const v of [null,{},[],0,true])a.throws(()=>E.decode(v));
a.throws(()=>E.preview(read,'10x'));a.throws(()=>E.preview(read,'2'));
console.log(invalid.length+' invalid ensemble programs rejected.');

// Endpoint check on the advertised binary choice space. Independently
// count all worlds except both endpoints true under the restriction.
const scale=n=>{
 const events=Array.from({length:n},(_,i)=>'Event'+i);
 return model('',{vary:events.join(' '),queries:'query Ends (Event0 & Event'+(n-1)+')\nquery Last Event'+(n-1)+' given Event0'})
   .replace('allow occurs',events.map(e=>'object '+e+' Event').join('\n')+'\nallow occurs');
};
const large=E.parse(scale(10));
a.equal(large.priorCount,1024);a.equal(large.rows.length,1024);
a.equal(new Set(bits(large)).size,1024);a.equal(large.best.length,1024);
a.equal(bits(large)[0],'0000000000');a.equal(bits(large).at(-1),'1111111111');
for(const r of large.rows)exact(r.posterior,1,1024);
exact(q(large,'Ends').posterior,1,4);exact(q(large,'Last').posterior,1,2);
const limited=E.parse(scale(10).replace('query Ends','require Stop !(Event0 & Event9)\nquery Ends'));
a.equal(limited.priorCount,768);exact(q(limited,'Ends').posterior,0);exact(q(limited,'Last').posterior,0);
a.throws(()=>E.parse(scale(11)));
console.log('All 1,024 assignments at ten choices generated, 768 satisfy the test constraint and eleven choices are rejected.');

// Regression checks on the shipped Garden and Relay examples. In Garden
// two causes generate the same effect. In Relay the two best alternatives
// disagree on the route but agree that one route was used.
const rain=round(E.rain),relay=round(E.relay);
a.equal(rain.priorCount,4);a.deepEqual(bits(rain),['011','101','111']);
winners(rain,['011']);a.equal(rain.beliefs.Rain,'no');
for(const [id,before,after] of [['Rainfall',3,6],['Watering',4,8],['Both',1,2],['Alone',3,12]]){
 exact(q(rain,id).prior,before,12);exact(q(rain,id).posterior,after,12);
}
a.equal(q(rain,'Alone').belief,'empty');
a.deepEqual(bits(relay),['101','110']);winners(relay,['101','110']);
a.equal(relay.beliefs.East,'unknown');a.equal(relay.beliefs.West,'unknown');
a.equal(q(relay,'Either').belief,'yes');a.equal(q(relay,'Either').necessary,true);
exact(q(relay,'Outbound').prior,1,2);exact(q(relay,'Outbound').posterior,4,5);

// Right-associative implication, unary negation and mixed expressions
// must retain the same meaning in their normalized parenthesization.
const precedence=round(model('',{vary:three,queries:lines(
 'query First Signal -> Rise -> Sail',
 'query Second (Signal -> Rise) -> Sail',
 'query Third Signal | Rise & !Sail',
 'query Fourth (Signal | Rise) & !Sail',
 'query Fifth !(Signal | Rise) & Sail'
)}));
for(const [id,count] of [['First',7],['Second',5],['Third',5],['Fourth',3],['Fifth',1]])exact(q(precedence,id).posterior,count,8);
for(const line of ['require Stop !Sail','query Again Sail','sense Q Sail 1 0','report Q 5 Sail','observe Q Sail','observe X Sail\nobserve Y Signal'])a.throws(()=>put(base,line));
a.throws(()=>drop(base,'Q'));
a.throws(()=>drop(base,'Missing'));
a.throws(()=>E.parse(model('',{view:'if Missing Rise -> Sail'})));
a.throws(()=>E.parse(model('',{queries:Array.from({length:17},(_,i)=>'query Ahead'+i+' Sail').join('\n')})));
a.throws(()=>E.parse(model(Array.from({length:13},(_,i)=>'sense Scanner'+i+' Sail 1/3 2/3').join('\n'))));
for(const mutate of [
 p=>p.version=9,p=>p.target='Harbour',p=>p.axes.push(p.axes[0]),
 p=>p.axes[0]=999,p=>p.prior.push('5'),p=>p.marks[0][0]='unsupported',
 p=>p.marks[0][2]=['or',1,2,3],p=>p.extra=true
]){
 const p=clone(pk.packet);mutate(p);a.throws(()=>E.decode(p));
}
console.log('Garden, Relay, operator precedence, evidence editing and malformed packets passed.');

// Normalization may expand a long decimal to a longer exact fraction.
// Each kind of prior and reading must survive a second parse.
const dec='0.1234567890123456789',num=1234567890123456789n,den=10n**19n;
const sensor=round(model('sense Remote Sail '+dec+' 1/2',{vary:'Sail'}));
exact(q(sensor).posterior,2n*num,2n*num+den);
const product=round(model('',{vary:'Sail',prior:'independent Sail '+dec}));
exact(q(product).posterior,num,den);
const table2=round(model('',{vary:'Sail',prior:'mass 0 1/2\nmass 1 '+dec}));
exact(q(table2).posterior,2n*num,2n*num+den);
const names=Array.from({length:23},(_,i)=>'scope Case00'+'X'.repeat(i)+' possible\nend').join('\n');
const crowded=round(model('',{others:names}));
const extension=E.preview(crowded,'00');
a.equal(extension.nodes.length,crowded.base.nodes.length+1);
a.equal(new Set(extension.nodes.map(n=>n.id)).size,extension.nodes.length);
console.log('Long exact prior and likelihood round trips and collision-free preview naming passed.');
