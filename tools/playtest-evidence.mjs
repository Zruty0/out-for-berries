import { createServer } from 'vite';
import { mkdir,writeFile } from 'node:fs/promises';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'error'});
try{
 const {generatePlaytestTrip}=await server.ssrLoadModule('/src/game/playtest-generator.ts');
 const {certifyPlaytestApex}=await server.ssrLoadModule('/src/game/playtest-certificate.ts');
 const {settlement}=await server.ssrLoadModule('/src/game/scoring.ts');
 const {hungerProfile,hungerLabel,NUTRITION}=await server.ssrLoadModule('/src/game/hunger.ts');
 const results=[],label=process.argv[2];
 if(!label||!/^[a-z0-9][a-z0-9-]*$/.test(label))throw Error('Provide a new evidence label');
 const output='calibration/playtest-v14/'+label+'.json';
 const report=()=>JSON.stringify({version:'woodland-playtest-v1',scope:'All fixed actual-engine routes, including failures. Finite initial tuning evidence, not human calibration or full-clear proof.',results},null,2)+'\n';
 await mkdir('calibration/playtest-v14',{recursive:true});
 await writeFile(output,report(),{flag:'wx'}); // Never overwrite an earlier candidate or completed witness.
 for(const species of ['wolf','bear'])for(const difficulty of [1,25,98]){
  const trip={version:14,difficulty,seeds:[835111,835222,835333]},start=performance.now();
  try{
   const proof=certifyPlaytestApex(generatePlaytestTrip(species,difficulty,trip.seeds),trip),s=proof.state;
   const row={species,trip,status:proof.status,ending:s.status,hunger:hungerLabel(s),reserve:s.hunger.reserve,profile:hungerProfile(s),nutrition:NUTRITION[species],turns:proof.turns,hungryTurns:proof.hungryTurns,refills:proof.refills,minReserve:proof.minReserve,starvation:s.deathCause==='starvation',score:settlement(s),milliseconds:Math.round(performance.now()-start),actions:proof.actions};
   results.push(row);console.log(JSON.stringify({...row,actions:row.actions.length}));
  }catch(error){const row={species,trip,status:'error',error:String(error)};results.push(row);console.log(JSON.stringify(row));}
  await writeFile(output,report());
 }
}finally{await server.close();}
