// Keeps the app on the phone so it opens without a signal.
// Workout history is stored separately and is never touched here.
//
// Run ./update-offline.ps1 before every release. It rewrites this list.
// A new set is used at the next launch, and only if every file matches.
const files={
 'index.html':'fc06b91ad518bd18',
 'demo.html':'26c383d5d087386c',
 'app.webmanifest':'4a54e4ad018405e9',
 'styles.css':'b139b53d5347c367',
 'grouped.css':'6846f04ab6567112',
 'photos.js':'eb8e6483ab53d8b3',
 'voice.js':'c5813801047441ee',
 'sound.js':'2cf2d414d2c8477c',
 'app.js':'f65f8cfbcd16bd5f',
 'icon-32.png':'f50041397f9f96b9',
 'icon-180.png':'a715b785bbc72b4e',
 'icon-192.png':'da7a411e284be1bf',
 'icon-512.png':'882554d422e0696f'
}
const version='107de1cc1a4d363b'
const prefix='circuit-gym-log-',cacheName=prefix+version
const address=name=>new URL(name,self.registration.scope).href

// Git may change line endings, so carriage returns don't count.
async function fingerprint(buffer){
 const bytes=new Uint8Array(buffer).filter(b=>b!==13)
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(hash,0,8),b=>b.toString(16).padStart(2,'0')).join('')
}
async function download(name){
 const response=await fetch(address(name),{cache:'no-cache'})
 if(!response.ok)throw Error(name+' returned '+response.status)
 const body=await response.arrayBuffer()
 if(await fingerprint(body)!==files[name])throw Error(name+' does not match this release. Run update-offline.ps1.')
 return [name,new Response(body,{headers:{'Content-Type':response.headers.get('Content-Type')??''}})]
}
async function install(){
 // Check the whole set before storing any of it.
 const ready=await Promise.all(Object.keys(files).map(download))
 const cache=await caches.open(cacheName)
 await Promise.all(ready.map(([name,response])=>cache.put(address(name),response)))
}
async function removeOld(){
 for(const name of await caches.keys()){
  if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
 }
}
self.addEventListener('install',e=>e.waitUntil(install()))
self.addEventListener('activate',e=>e.waitUntil(removeOld()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url),scope=self.registration.scope
 if(e.request.method!=='GET'||!(url.origin+url.pathname).startsWith(scope))return
 const name=(url.origin+url.pathname).slice(scope.length)||'index.html'
 if(!Object.hasOwn(files,name))return
 e.respondWith(caches.open(cacheName).then(cache=>cache.match(address(name))).then(saved=>saved??fetch(e.request)))
})
