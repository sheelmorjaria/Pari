'use strict';
const a=require('node:assert/strict');
const library=require(process.argv[2]||'./pari.js');
const Numeric=library.Numeric||library;
const solve=(...texts)=>Numeric.solve(texts.map((text,i)=>({line:i+1,text})));
const get=(m,name)=>m.entries.find(x=>x.name===name);
const text=(m,name)=>get(m,name).display;
const reject=(pattern,...lines)=>a.throws(()=>solve(...lines),pattern);
const inputLines=[
 'calc Exact add Ten Twenty',
 'value Ten number 0.10',
 'value Twenty number +.20',
 'value Three number 3',
 'value One number 1',
 'value Negative number -3',
 'value Large number 9007199254740993',
 'value Zero number -0.0',
 'value Goal number +000.3000',
 'calc Less subtract Twenty Ten',
 'calc Product multiply Ten Twenty',
 'calc Third divide One Three',
 'calc Back multiply Third Three',
 'calc Minus divide One Negative',
 'calc Abs divide Negative Negative',
 'calc Previous subtract Large One',
 'calc MinusOne multiply Minus Three',
 'calc BigSum add Large One'
];
const m=solve(...inputLines);
a.equal(text(m,'Exact'),'0.3');
a.equal(text(m,'Goal'),'0.3');
a.equal(text(m,'Less'),'0.1');
a.equal(text(m,'Product'),'0.02');
a.equal(text(m,'Third'),'1/3');
a.equal(text(m,'Back'),'1');
a.equal(text(m,'Minus'),'-1/3');
a.equal(text(m,'Abs'),'1');
a.equal(text(m,'MinusOne'),'-1');
a.equal(text(m,'Previous'),'9007199254740992');
a.equal(text(m,'BigSum'),'9007199254740994');
a.equal(text(m,'Zero'),'0');
a.deepEqual(m.entries.map(e=>e.text),inputLines);
a.deepEqual(JSON.parse(JSON.stringify(m)),{entries:m.entries});
a.deepEqual(get(m,'Exact').args,['Ten','Twenty']);
a.equal(get(m,'Exact').op,'add');
a.equal(get(m,'Ten').literal,'0.10');
a.equal(get(m,'Ten').op,null);
a.deepEqual(get(m,'Ten').args,[]);
for(const [left,right,delta] of [['Exact','Goal',0],['Third','Exact',1],['One','Large',-1],['Negative','Zero',-1],['Large','Previous',1]]){
 const expected={lt:delta<0,le:delta<=0,eq:delta===0,ne:delta!==0,ge:delta>=0,gt:delta>0};
 for(const [op,b] of Object.entries(expected))a.equal(m.compare(left,op,right),b);
}
a.throws(()=>m.compare('One','ls','Ten'),/lt, le, eq/);
a.throws(()=>m.compare('One','eq','Undefined'),/Unknown/);
a.deepEqual(solve().entries,[]);
const t=solve(
 'value Start instant 2024-02-28T23:59Z',
 'value End instant 2024-03-01T00:00Z',
 'value Minute duration 1',
 'value Backward duration -1',
 'value Small duration .5',
 'value Two number 2',
 'calc Middle shift Start Minute',
 'calc Prior shift End Backward',
 'calc Long elapsed Start End',
 'calc Negative elapsed End Start',
 'calc Offset subtract Long Minute',
 'calc Day divide Offset Minute',
 'calc Doubled multiply Two Minute',
 'calc OtherOrder multiply Small Two',
 'calc Half divide Long Two',
 'calc Full add Small Small',
 'calc Last shift Start Long',
 'value First instant 0001-01-01T00:00Z',
 'value Final instant 9999-12-31T23:59Z',
 'calc Span elapsed First Final',
 'calc FinalByShift shift First Span'
);
for(const [k,v] of Object.entries({Middle:'2024-02-29T00:00Z',Prior:'2024-02-29T23:59Z',Long:'1441',Negative:'-1441',Offset:'1440',Day:'1440',Doubled:'2',OtherOrder:'1',Half:'720.5',Full:'1',Last:'2024-03-01T00:00Z',FinalByShift:'9999-12-31T23:59Z'}))a.equal(text(t,k),v);
a.equal(get(t,'Full').kind,'duration');
a.equal(get(t,'Day').kind,'number');
a.equal(get(t,'Long').unit,'min');
a(t.compare('End','gt','Start'));
a(t.compare('Full','eq','Minute'));
a.throws(()=>t.compare('Day','eq','Offset'),/Cannot compare/);
for(const ok of ['0001-02-28T00:00Z','0004-02-29T01:01Z','0099-01-01T00:00Z','1600-02-29T00:00Z','2000-02-29T00:00Z','2024-12-31T23:59Z']){
 a.equal(text(solve('value Date instant '+ok),'Date'),ok);
}
for(const bad of ['0000-01-01T00:00Z','1900-02-29T00:00Z','2100-02-29T00:00Z','2025-02-29T00:00Z','2024-02-30T00:00Z','2024-04-31T00:00Z','2024-13-01T00:00Z','2024-01-00T00:00Z','2024-01-01T24:00Z','2024-01-01T00:60Z','2024-01-01T00:00:00Z','2024-01-01T00:00+14:01','2024-01-01T00:00','2024-1-01T01:01Z'])reject(/UTC/,'value Date instant '+bad);
reject(/whole-minute/,'value Start instant 2024-01-01T00:00Z','value Wait duration .25','calc End shift Start Wait');
reject(/outside UTC/,'value Start instant 0001-01-01T00:00Z','value Wait duration -1','calc End shift Start Wait');
reject(/outside UTC/,'value Start instant 9999-12-31T23:59Z','value Wait duration 1','calc End shift Start Wait');
reject(/two UTC/,'value A duration 10','calc X elapsed A A');
const prob=solve(
 'value P probability 0.1',
 'value Q probability .2',
 'value QgivenP probability .35',
 'value Always probability 1',
 'value Never probability -0',
 'calc Left complement P',
 'calc Both independentBoth P Q',
 'calc Either independentEither P Q',
 'calc Joint joint P QgivenP',
 'calc Recover conditional Joint P',
 'calc Separate disjointEither P Q',
 'calc Unit disjointEither P Left',
 'calc Certain conditional Q Q',
 'calc Zero conditional Never Always',
 'calc None independentEither Never Never',
 'calc All independentEither Always Q',
 'calc Inverse conditional Joint Q',
 'calc Reverse joint Q Inverse',
 'calc OnBoundary complement Never'
);
for(const [k,v] of Object.entries({Left:'0.9',Both:'0.02',Either:'0.28',Joint:'0.035',Recover:'0.35',Separate:'0.3',Unit:'1',Certain:'1',Zero:'0',None:'0',All:'1',Inverse:'0.175',OnBoundary:'1'})){
 a.equal(text(prob,k),v);a.equal(get(prob,k).kind,'probability');
}
a(prob.compare('Reverse','eq','Joint'));
a(prob.compare('Recover','eq','QgivenP'));
reject(/between 0 and 1/,'value P probability -0.00001');
reject(/between 0 and 1/,'value P probability 1.000000000000000000000000000001');
reject(/nonzero/,'value Z probability 0','calc C conditional Z Z');
reject(/cannot exceed/,'value P probability .6','value Q probability .5','calc C conditional P Q');
reject(/sum above/,'value P probability .6','value Q probability .5','calc C disjointEither P Q');
reject(/requires probability/,'value P number .6','value Q probability .5','calc C joint P Q');
reject(/requires probability/,'value P duration .6','calc C complement P');
reject(/cannot combine/,'value P probability .6','value Q probability .1','calc C add P Q');
reject(/cannot combine/,'value X duration 1','value Y number 1','calc Z add X Y');
reject(/Division by zero/,'value Z number 0','calc C divide Z Z');
reject(/Division by zero/,'value Z duration 0','calc C divide Z Z');
reject(/Unknown numeric/,'calc Q complement Missing');
reject(/cycle/,'calc Q complement Q');
reject(/cycle/,'calc P complement Q','calc Q complement R','calc R complement P');
reject(/Duplicate/,'value P number 1','calc P add P P');
reject(/named operands/,'value P number 1','calc C add P');
reject(/named operand/,'value P probability 1','calc C complement P P');
reject(/declared name/,'value P number 1','calc C add P 1');
reject(/Unknown calculation/,'calc C f A B');
reject(/Invalid numeric/,'value 2Bad number 1');
reject(/Use value or calc/,'assert X number 1');
reject(/kind literal/,'value A binary 1');
reject(/kind literal/,'value A number 0 1');
for(const bad of ['+','-','-.','.','--1','0.0.0','1e5','1//10','NaN','Infinity','0x10','12min','1_2'])reject(/signed decimal/,'value A number '+bad);
a.equal(text(solve('value A number '+'1'.repeat(96)),'A').length,96);
reject(/96 digits/,'value A number '+'1'.repeat(97));
reject(/256 digits/,'value A number '+'9'.repeat(96),'calc B multiply A A','calc C multiply B B');
const long=Array.from({length:255},(_,i)=>'calc P'+i+' complement P'+(i+1));
long.push('value P255 probability .25');
a.equal(text(solve(...long),'P0'),'0.75');
reject(/256 numeric/,...long,'value Overflow number 1');
a.throws(()=>Numeric.solve([{line:42,text:'calc A add A A'}]),e=>e.line===42 && /^Line 42/.test(e.message));
a.throws(()=>Numeric.solve([{line:1,text:'value X number 1\nvalue Y number 2'}]),/numbered line/);
a.equal(text(solve('value constructor number +3','calc toString add constructor constructor'),'toString'),'6');
console.log('Exact decimals and fractions, typed arithmetic, all comparisons, UTC/leap boundaries, probabilities, dependency validation, bounds and JSON round trips passed.');
