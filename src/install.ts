/** Optional installation/offline support. Never reload a game or touch its storage. */
async function registerOffline():Promise<void>{
 if(!import.meta.env.PROD||!window.isSecureContext||!('serviceWorker' in navigator)||!navigator.onLine)return;
 try{
  const registration=await navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js',{scope:import.meta.env.BASE_URL,updateViaCache:'none'});
  // Fetch updates in the background. Normal waiting/activation keeps open games on their release.
  if(registration.active)await registration.update();
 }catch{ /* Unsupported/private/offline/low-storage browsers still play normally online. */ }
}
if(import.meta.env.PROD){
 if(document.readyState==='complete')void registerOffline();
 else window.addEventListener('load',()=>void registerOffline(),{once:true});
 window.addEventListener('online',()=>void registerOffline());
}
