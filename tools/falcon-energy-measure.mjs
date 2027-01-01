import {createServer} from 'vite';
import {writeFile} from 'node:fs/promises';
const out=process.argv[process.argv.indexOf('--out')+1];
if(!process.argv.includes('--out')||!out||out.startsWith('--'))throw Error('Supply a new --out report.json path; existing reports are never overwritten.');
const server=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{const {measure,playEnergySamples}=await server.ssrLoadModule('/tools/falcon-energy-measure.ts');const result=process.argv.includes('--actual')?playEnergySamples():measure(process.argv.includes('--check'));await writeFile(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});}finally{await server.close();}
