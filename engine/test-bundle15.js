'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {Cases15:C,Frame15:F,Grammar15:G,Stream15:T,Contrast15:X}=require(process.argv[2]||'./pari.js');
const root=path.resolve(__dirname,process.argv[3]||'../frameworks'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const full=read('decisions.csv').trim().split('\n').slice(1);a.equal(full.length,15);
const cases={};
for(const line of full){
 const id=line.split(',')[0],d=F.replay(read(id+'.framework.json')),c=d.winning,m=c.frame.model,v=d.translations.validity;
 a.equal(read(id+'.csv'),d.csv);a.equal(read(id+'.frame.txt'),d.forms.text);a.deepEqual(G.read(d.forms.text),c.frame);
 for(const k of ['matrix','tree']){
   const f=read(id+'.'+k+'.svg');
   a.equal(d.forms[k].svg,f);a.deepEqual(G.fromSVG(f).frame,c.frame);a(F.compare(d,f).report.exact)
 }
 a.equal([id,d.manifest.generation,d.rows.length,d.discovery.candidates.length,c.id,m.kind,m.axes.map(z=>z.name).join(' '),d.verdict.state,...d.verdict.panels.map(z=>z.after.loss),v.same,v.decisionSame,v.total].join(','),line);
 cases[id]=d;
}
let x=F.replay(read('beacon-study.framework.json'));
for(const k of ['choose','check','repeat'])x=F.append(x,read(k+'.rows.csv'));
a.deepEqual(x,cases.beacon);a.deepEqual(C.run('beacon'),x);a.deepEqual(JSON.parse(read('beacon-translation.json')),x.translations);
a.deepEqual(F.fromReview(read('earlier.review.json')),C.run('prior',0));
a.equal(x.forms.text.length,80);a.deepEqual(x.translations.validity.rows.map(z=>z.same),[true,false,false,true]);
a.equal(x.translations.projection.averagingMse,'5/64');a.equal(x.translations.projection.roundingMse,'5/64');
a.equal(x.translations.roundtrip.mse,'5/32');a.equal(x.verdict.mean,'3/8');
a.equal(cases.inverted.verdict.state,'quarantine');a.equal(cases.inverted.verdict.panels[3].constant.loss,'1/16');
a.deepEqual(cases.inverted.choice,cases.dimmer.choice);a.equal(cases.recovery.manifest.generation,2);
a.throws(()=>G.compare(cases.dimmer.winning.frame,cases.chance.winning.frame));
const repaired=G.inspect(x.forms.tree.svg.replace('space East near 1','space East near 2'));
a(!X.compare(repaired.frame,x.winning.frame).exact);
a.throws(()=>G.fromSVG(x.forms.matrix.svg.replace('space East near 1','space East near -1')));
a.throws(()=>G.fromSVG(x.forms.tree.svg.replace('base Lamp','base Light')));
a.throws(()=>G.read(x.forms.text.replace('1/4','2/8')));
a.equal(cases.joint.forms.matrix.tried,24);a.equal(cases.joint.forms.tree.tried,24);
const js=fs.readFileSync(path.resolve(__dirname,process.argv[2]||'./pari.js'),'utf8').split('module.exports=Object.freeze(')[0];
if(!process.argv[2])a(fs.readFileSync(path.join(__dirname,'..','Pari-0.22.html'),'utf8').includes(js));
console.log('All 15 saved reviews, 30 exported drawings, 15 declarations, history, exact loss, generation change, late failure and recomputed measurement keys passed.');
