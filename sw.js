/* ΚΑΝΟΝΑΣ GlenApps (10/11/2026): η εφαρμογή ανοίγει αμέσως από τη συσκευή· δίκτυο το πολύ 3″ — ΜΗΝ αφαιρεθεί.
   gaNet(δίκτυο, αποθήκη, συμβάν): αν το δίκτυο δεν απαντήσει σε 3″ και υπάρχει αποθηκευμένο αντίγραφο, δίνεται αυτό
   (το δίκτυο συνεχίζει στο παρασκήνιο και ενημερώνει την αποθήκη)· μετά από καθυστέρηση, για 30″ όλα κατευθείαν από τη συσκευή.
   Σφάλμα διακομιστή (5xx) δεν αντικαθιστά το αποθηκευμένο. Οι αναβαθμίσεις έρχονται όπως πριν (νέο όνομα αποθήκης σε κάθε έκδοση). */
var GA_MS=3000,gaSlow=0;
function gaNet(net,fromCache,ev){var p=Promise.resolve(net);try{ev&&ev.waitUntil&&ev.waitUntil(p.catch(function(){}))}catch(x){}
  function fc(){try{return Promise.resolve(fromCache()).catch(function(){})}catch(x){return Promise.resolve()}}
  if(Date.now()<gaSlow)return fc().then(function(c){return c||p});
  return new Promise(function(ok){var done=false,t;function fin(r){if(!done){done=true;clearTimeout(t);ok(r)}}
    t=setTimeout(function(){fc().then(function(c){if(c){gaSlow=Date.now()+30000;fin(c)}})},GA_MS);
    p.then(function(r){if(r&&r.status>=500)fc().then(function(c){fin(c||r)});else fin(r)},function(){fc().then(function(c){fin(c||Response.error())})});});}
const CACHE='glenread-2.73';
const CORE=['./','index.html','plaisio.js','manifest.json','icon-192.png','icon-512.png','icon-512-maskable.png','apple-touch-icon.png','privacy.html','G-glenapps.png','antigrafa.js','metafora-rythmisi.js','metafora-lipsi.js','efarmoges-mas.js','lang-en.js','exagogi.js','parousiasi.js','pdfjs/pdf.mjs','pdfjs/pdf.worker.mjs','lib/jspdf.umd.min.js','lib/jszip.min.js','fonts/OpenDyslexic-Regular.woff2','fonts/OpenDyslexic-Bold.woff2'];
// το κοινό αρχείο της σελίδας GlenApps: αν λείπει για λίγο, η εγκατάσταση δεν πρέπει να αποτύχει
const SHARED=['/efarmoges-mas.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'}))).then(()=>Promise.all(SHARED.map(u=>c.add(u).catch(()=>{})))))));
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>(k.startsWith('diavaseto-')||k.startsWith('gdoc-')||k.startsWith('glenread-'))&&k!==CACHE&&k!=='glenread-lib'&&k!=='glenread-share').map(k=>caches.delete(k)))).then(()=>caches.open('glenread-lib')).then(c=>c.keys().then(ks=>Promise.all(ks.filter(r=>!/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|tessdata\.projectnaptha\.com)\//.test(r.url)).map(r=>c.delete(r))))).catch(()=>{}).then(()=>self.clients.claim())));
const timeout=(p,ms)=>Promise.race([p,new Promise((_,j)=>setTimeout(()=>j(new Error('timeout')),ms))]);
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  // αρχεία (ή κείμενο) που ήρθαν με «Κοινοποίηση → GlenRead»
  if(e.request.method==='POST'&&u.pathname.endsWith('/share-target')){
    e.respondWith((async()=>{
      try{
        const fd=await e.request.formData();const files=fd.getAll('file').filter(f=>f&&f.size);
        if(!files.length){const t=[fd.get('title'),fd.get('text'),fd.get('url')].filter(x=>typeof x==='string'&&x.trim()).join('\n\n');
          if(t)files.push(new File([t],'Κείμενο.txt',{type:'text/plain'}))}
        const c=await caches.open('glenread-share');for(const k of await c.keys())await c.delete(k);
        for(let i=0;i<files.length;i++){const f=files[i];await c.put('shared/'+i,new Response(f,{headers:{'content-type':f.type||'application/octet-stream','x-name':encodeURIComponent(f.name||('arxeio-'+i))}}))}
        return Response.redirect('./?shared='+files.length,303);
      }catch(err){return Response.redirect('./?shared=0',303)}
    })());
    return;
  }
  if(e.request.method!=='GET')return;
  // σελίδα λήψης της εφαρμογής Android: κατευθείαν από το δίκτυο, ποτέ στην αποθήκη (το .apk είναι μεγάλο)
  if(u.origin===location.origin&&u.pathname.startsWith('/android/'))return;
  // δική μας σελίδα: πρώτα δίκτυο (για αναβαθμίσεις), αλλιώς αποθηκευμένη· με όριο χρόνου για αδύναμο σήμα
  if(u.origin===location.origin){
    const nav=e.request.mode==='navigate';
    const key=u.origin+(u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname);
    const ms=nav?5000:u.pathname==='/efarmoges-mas.js'?4000:10000;
    // ΑΜΕΣΟ ΑΝΟΙΓΜΑ: η εφαρμογή και οι βιβλιοθήκες της από την αποθήκη της συσκευής, χωρίς να περιμένουμε το δίκτυο.
    // Οι νέες εκδόσεις έρχονται με το νέο sw.js (νέο όνομα αποθήκης → όλα κατεβαίνουν ξανά) και ισχύουν στο επόμενο άνοιγμα.
    // Εξαίρεση το κοινό αρχείο της λίστας «Οι εφαρμογές μας» (θέλουμε την τελευταία λίστα).
    if(u.pathname!=='/efarmoges-mas.js'&&!/\.json$/.test(u.pathname)){
      e.respondWith(caches.open(CACHE).then(c=>c.match(key,{ignoreSearch:true})).then(hit=>hit||gaNet(timeout(fetch(e.request),ms).then(r=>{
        if(r.ok&&r.type==='basic'){const c2=r.clone();caches.open(CACHE).then(x=>x.put(key,c2)).catch(()=>{})}return r}),
        ()=>caches.match(key,{ignoreSearch:true}).then(r=>r||(nav?caches.match('index.html'):null)).then(r=>r||Response.error()),e)));
      return;
    }
    e.respondWith(gaNet(timeout(fetch(e.request),ms).then(r=>{
      // κρατάμε μόνο σωστές απαντήσεις (όχι 404/500 την ώρα που ανεβαίνει νέα έκδοση)
      if(r.ok&&r.type==='basic'){const c=r.clone();caches.open(CACHE).then(x=>x.put(key,c)).catch(()=>{});return r}
      // σφάλμα του διακομιστή (π.χ. την ώρα που ανεβαίνει νέα έκδοση): η αποθηκευμένη, αν υπάρχει
      return caches.match(key,{ignoreSearch:true}).then(c=>c||r);
    }),()=>caches.match(key,{ignoreSearch:true}).then(r=>r||(nav?caches.match('index.html'):null)).then(r=>r||Response.error()),e));
    return;
  }
  // Google Drive, σύνδεση κ.λπ.: πάντα από το δίκτυο, ποτέ στην αποθήκευση (προσωπικά δεδομένα, πάντα φρέσκα)
  if(e.request.headers.has('authorization')||!/^(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|tessdata\.projectnaptha\.com)$/.test(u.hostname))return;
  // βιβλιοθήκες και λεξικά γλώσσας: από την αποθήκευση (για χρήση χωρίς ίντερνετ),
  // και για τα σενάρια ανανέωση στο παρασκήνιο, ώστε μια κακή απάντηση (π.χ. Wi-Fi ξενοδοχείου) να διορθώνεται μόνη της
  e.respondWith(caches.open('glenread-lib').then(c=>c.match(e.request).then(r=>{
    const net=()=>fetch(e.request).then(n=>{if(n.ok||n.type==='opaque')c.put(e.request,n.clone()).catch(()=>{});return n});
    if(r){if(/\.js(\?|$)/.test(u.pathname))e.waitUntil(net().catch(()=>{}));return r}
    return net();
  })));
});
