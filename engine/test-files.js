'use strict';
const fs=require('node:fs'), path=require('node:path'), a=require('node:assert/strict');
const {Pari:P,Packs:K,catalogue:C,Bridges:B,ScaleDemo:S,measurement5,Conflict6,dependence6,pumpStudy6,Greenhouse,stockStory6,Stories,Iconic,Signs}=require('./pari.js');
const print=(f,s)=>{const file=path.join(__dirname,'..',f);if(process.argv.includes('--create'))fs.writeFileSync(file,s.trimEnd()+'\n');else a.equal(fs.readFileSync(file,'utf8').trim(),s.trim(),f)};
for(const p of C){
 a.equal(fs.readFileSync(path.join(__dirname,'..','models',p.id+'.txt'),'utf8').trim(),p.source.trim(),p.id);
 const schema=K.extract(P.solve(p.source),'schema');P.solve(schema);print('schemas/'+p.id+'.txt',schema);
}
for(const x of [measurement5,Conflict6,dependence6,pumpStudy6]){P.solve(x.source);print('scenarios/'+x.id+'.txt',x.source)}
print('scenarios/freight-corridor.txt',S.source);
print('scenarios/greenhouse-0.2.txt',Greenhouse.initial());
print('scenarios/workshop.story.txt',stockStory6);
for(const x of B){print('mapping/'+x.id+'.txt',x.source);print('mapping/'+x.id+'-map.txt',x.map)}
const h=Iconic.parse(Iconic.sample);
print('scenarios/Harbour.context.txt',Iconic.sample);
for(const [name,mode] of [['study/Harbour-icons.svg','icons'],['scenarios/Harbour.svg','fused']]){
 const svg=Signs.sheet(h.packet,mode);a.equal(Signs.read(svg).text,h.text);print(name,svg);
}
if(!process.argv.includes('--create')){
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 for(const svg of ['scenarios/Harbour.svg','study/Harbour-icons.svg'])a.equal(Signs.read(read(svg).trim()).text,h.text);
 const summary=JSON.parse(read('audit/summary.json'));
 a.equal(P.solve(read('scenarios/combined.txt')).facts.length,summary.combinedFacts);
 P.solve(read('exercises/reading-room.txt'));
}
console.log('Kit models, schemas and scenario files agree with the engine.');
