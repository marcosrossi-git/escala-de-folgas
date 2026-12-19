// Escala de Folgas — service worker: deixa o programa funcionar sem internet.
// Ao mudar qualquer arquivo do programa, aumente a VERSAO para os aparelhos baixarem a nova.
// A mesma versão vai no package.json e no "?v=" do index.html (um teste confere).
const VERSAO = "v3.2.1";
const PROGRAMA = ["estilo.css", "motor.js", "exemplos.js", "equipe.js", "regras.js", "visoes.js", "painel.js", "compacta.js", "consulta.js", "app.js"].map(a => a + "?v=" + VERSAO.slice(1));
const ARQUIVOS = ["./", "index.html", ...PROGRAMA, "manifest.webmanifest", "icones/icone.svg", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // feriados (BrasilAPI) vão direto para a internet
  // rede primeiro (pega a versão mais nova); sem internet, usa a cópia guardada
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then(r => {
    if (!r.ok) return r;
    const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
