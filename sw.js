const prefix = `reading-${self.registration.scope}-`
const version = `${prefix}8`
const files = ['./','index.html','style.css','game.js','lessons.js','manifest.webmanifest',
  'star-192.png','star-512.png','rewards.js','nunito-latin-wght-normal.woff2','nunito-latin-ext-wght-normal.woff2',
  'merriweather-latin-400-normal.woff2','merriweather-latin-ext-400-normal.woff2']
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(
    files.map(file => new Request(new URL(file,self.registration.scope),{cache:'reload'}))
  )).then(() => self.skipWaiting()))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key))
  )).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  event.respondWith(caches.open(version).then(async cache => {
    const cached = await cache.match(event.request,{ignoreSearch:true})
    return cached || fetch(event.request)
  }))
})
