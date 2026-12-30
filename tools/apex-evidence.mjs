import { createServer } from 'vite';
import { mkdir,writeFile } from 'node:fs/promises';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'error'});
try{
 const {generateApexTrip}=await server.ssrLoadModule('/src/game/apex-generator.ts');
 const {certifyApex}=await server.ssrLoadModule('/src/game/apex-certificate.ts');
 const {settlement}=await server.ssrLoadModule('/src/game/scoring.ts');
 const {completionStar,maximumScore}=await server.ssrLoadModule('/src/game/awards.ts');
 const {hungerLabel}=await server.ssrLoadModule('/src/game/hunger.ts');
 const results=[];
 // Fixed representative samples, all outcomes retained. Not an audit, calibration or seed search.
 for(const [species,difficulty,fraction] of [['wolf',1,.3],['wolf',25,.3],['bear',25,.95],['bear',50,.95],['bear',98,.95]]){
  const trip={version:13,difficulty,seeds:[835111,835222,835333]},start=performance.now();
  const proof=certifyApex(generateApexTrip(species,difficulty,trip.seeds),trip,fraction),s=proof.state;
  const item={species,trip,requestedGrossFraction:fraction,status:proof.status,ending:s.status,hunger:hungerLabel(s),reserve:s.hunger.reserve,turns:proof.turns,score:settlement(s),maximum:maximumScore(s),star:completionStar(s),milliseconds:Math.round(performance.now()-start),actions:proof.actions};
  results.push(item);console.log(JSON.stringify({...item,actions:item.actions.length}));
 }
 await mkdir('calibration/apex',{recursive:true});
 await writeFile('calibration/apex/representative-routes.json',JSON.stringify({version:'woodland-apex-v1',date:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date()),scope:'Offline deterministic food-seeking route evidence. Every fixed sample retained; not difficulty screening or full-clear guarantees.',results},null,2)+'\n');
}finally{await server.close();}
