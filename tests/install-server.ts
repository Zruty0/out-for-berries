import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
/** Two real HTTP releases for lifecycle tests; no browser routing or production-server changes. */
export async function installServer(){
 const template=readFileSync('tools/offline-worker.js','utf8'),built=readFileSync('dist/sw.js','utf8');
 const inventory=JSON.parse(built.match(/const FILES = (.+);/)![1]) as {path:string;sha256:string}[];
 const files=new Map(inventory.map(({path})=>[path,readFileSync('dist/'+path)]));
 const hash=(body:Buffer|string)=>createHash('sha256').update(body).digest('hex');
 const releases=['one','two'].map(label=>{
  const entries=new Map(files);entries.set('index.html',Buffer.from(entries.get('index.html')!.toString().replace('<body>','<body data-release="'+label+'">')));
  const list=[...entries].map(([path,body])=>({path,sha256:hash(body)})),revision=hash(template+JSON.stringify(list));
  return {entries,worker:template.replace('__RELEASE__',JSON.stringify(revision)).replace('__FILES__',JSON.stringify(list)),revision};
 });
 let current=0;
 const server=createServer((request,response)=>{
  const path=new URL(request.url!,'http://test').pathname;
  response.setHeader('Cache-Control','no-store');
  if(path==='/outside.html'){response.setHeader('Content-Type','text/html');response.end('<!doctype html><title>Outside worker scope</title><link rel="icon" href="data:,">');return;}
  if(!path.startsWith('/out-for-berries/')){response.statusCode=404;response.end();return;}
  const file=path.slice('/out-for-berries/'.length)||'index.html',release=releases[current];
  if(file==='sw.js'){response.setHeader('Content-Type','text/javascript');response.end(release.worker);return;}
  const body=release.entries.get(file);if(!body){response.statusCode=404;response.end();return;}
  const ext=file.split('.').at(-1)!,types:Record<string,string>={html:'text/html',js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',wav:'audio/wav'};
  response.setHeader('Content-Type',types[ext]??'application/octet-stream');response.end(body);
 });
 await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const address=server.address();if(!address||typeof address==='string')throw Error('No test server address');
 return {origin:'http://127.0.0.1:'+address.port,update:()=>{current=1;},releases,close:()=>new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))};
}
