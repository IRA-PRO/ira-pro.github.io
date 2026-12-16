'use strict';
const CACHE='ira-portal-shell-1.1.0-rc.1';
const PREFIX='ira-portal-shell-';
const scope=new URL(self.registration.scope);
const files=['index.html','style.css','app.js','favicon.svg','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable.png'].map(x=>new URL(x,scope).href);
const shell=files[0];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(files.map(url=>new Request(url,{cache:'reload',credentials:'omit'})));})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{const req=event.request;const url=new URL(req.url);if(req.method!=='GET'||url.origin!==scope.origin)return;
  // Never cache status, API traffic, credentials or external CRM pages.
  if(req.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL(shell).pathname)){
    event.respondWith((async()=>{try{return await fetch(req);}catch{const r=await (await caches.open(CACHE)).match(shell);return r||Response.error();}})());return;
  }
  if(files.includes(url.href)&&req.mode!=='navigate')event.respondWith((async()=>{const c=await caches.open(CACHE);try{return await fetch(req);}catch{return await c.match(url.href)||Response.error();}})());
});
self.addEventListener('message',event=>{if(event.data?.type!=='VERIFY_SHELL'||!event.ports[0])return;event.waitUntil((async()=>{const c=await caches.open(CACHE);const ready=(await Promise.all(files.map(u=>c.match(u)))).every(Boolean);event.ports[0].postMessage({ready});})());});
