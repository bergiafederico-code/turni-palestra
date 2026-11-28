/* Turni & Attività · Palestra — fa partire l'app anche senza rete.
   Va messo accanto a index.html, nella stessa cartella. Non si tocca più:
   non contiene niente dell'app, tiene solo da parte l'ultima copia scaricata.

   Come funziona: prima prova la rete, e solo se la rete non c'è usa la copia.
   Così gli aggiornamenti arrivano sempre quando c'è connessione, e quando non
   c'è l'app si apre comunque con l'ultima versione vista. I dati non passano
   da qui: stanno nel browser e su Supabase. */

const COPIA = 'turni-palestra-v3';

/* appena installato mette da parte la pagina, così funziona già dal primo giorno */
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try {
      const c = await caches.open(COPIA);
      const casa = self.registration.scope;
      for (const u of [casa, casa + 'index.html']) {
        try {
          const r = await fetch(u, { cache: 'reload' });
          if (r && r.ok) await c.put(u, r);
        } catch (err) {}
      }
    } catch (err) {}
    await self.skipWaiting();
  })());
});

/* la versione nuova prende il posto della vecchia senza aspettare */
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const nomi = await caches.keys();
      await Promise.all(nomi.filter(n => n !== COPIA && n.indexOf('turni-palestra') === 0).map(n => caches.delete(n)));
    } catch (err) {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  let u;
  try {
    u = new URL(r.url);
  } catch (err) {
    return;
  }
  /* Le librerie che l'app carica da internet (Excel, PDF, cloud) le tengo da
     parte anch'io: così senza rete funzionano anche la stampa e l'esportazione.
     Il resto di fuori (il cloud, le immagini del sito) passa diretto. */
  const esterno = u.origin !== self.location.origin;
  const libreria = esterno && u.hostname === 'cdn.jsdelivr.net';
  if (esterno && !libreria) return;
  e.respondWith((async () => {
    try {
      const dalla_rete = await fetch(r);
      if (dalla_rete && (dalla_rete.ok || libreria && dalla_rete.type === 'opaque')) {
        try {
          const c = await caches.open(COPIA);
          await c.put(r, dalla_rete.clone());
        } catch (err) {}
      }
      return dalla_rete;
    } catch (err) {
      const copia = await caches.match(r, { ignoreSearch: true });
      if (copia) return copia;
      if (r.mode === 'navigate') {
        const casa = self.registration.scope;
        const pagina = await caches.match(casa, { ignoreSearch: true }) || await caches.match(casa + 'index.html', { ignoreSearch: true });
        if (pagina) return pagina;
      }
      throw err;
    }
  })());
});
