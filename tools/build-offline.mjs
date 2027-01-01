import {readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const directory=resolve(process.argv[2]??join(root,'dist'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function walk(prefix=''){
 const files=[];
 for(const entry of await readdir(join(directory,prefix),{withFileTypes:true})){
  const path=prefix+entry.name;
  if(entry.isDirectory())files.push(...await walk(path+'/'));
  else if(entry.isFile()&&path!=='sw.js'&&!path.endsWith('.map'))files.push(path);
 }
 return files.sort();
}
const paths=await walk();
for(const required of ['index.html','manifest.webmanifest','berry.svg','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png'])if(!paths.includes(required))throw Error('Missing install asset: '+required);
const files=await Promise.all(paths.map(async path=>({path,sha256:hash(await readFile(join(directory,path)))})));
const template=(await readFile(join(root,'tools/offline-worker.js'),'utf8')).replaceAll('\r\n','\n');
const release=hash(template+'\n'+JSON.stringify(files));
const worker=template.replace('__RELEASE__',JSON.stringify(release)).replace('__FILES__',JSON.stringify(files));
await writeFile(join(directory,'sw.js'),worker);
console.log('Offline release '+release.slice(0,12)+': '+files.length+' verified files');
