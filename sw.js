// Escala de Folgas — service worker: deixa o programa funcionar sem internet.
// Ao mudar qualquer arquivo do programa, aumente a VERSAO para os aparelhos baixarem a nova.
const VERSAO = "v3.2.0";
const ARQUIVOS = ["./", "index.html", "estilo.css", "motor.js", "exemplos.js", "equipe.js", "regras.js", "visoes.js", "painel.js", "consulta.js", "app.js", "manifest.webmanifest",
  "icones/icone.svg", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // feriados (BrasilAPI) vão direto para a internet
  // rede primeiro (pega a versão mais nova); sem internet, usa a cópia guardada
  e.respondWith(fetch(e.request).then(r => {
    const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
