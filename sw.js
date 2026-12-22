// ESKHORA — o programa mudou para https://eskhora.com.br/escala/ (#138). Este service worker toma o lugar do que guardava o programa
// neste aparelho, no endereço antigo: apaga a cópia do programa velho e guarda só a página de passagem, para ela abrir sem internet
// e dizer o que fazer. Não apaga os dados do aparelho (localStorage): só a cópia dos arquivos.
const CAIXA = "passagem-1";
const ARQUIVOS = ["./", "index.html", "passagem.js", "manifest.webmanifest", "icones/favicon.svg", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CAIXA).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: "reload" })))).then(() => self.skipWaiting())); });
// as caixas do programa velho ("v" e a versão) e as passagens anteriores
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CAIXA && /^(v\d|passagem-)/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(new URL("./", self.registration.scope).pathname)) return;
  // da internet primeiro; sem ela, a cópia guardada, e qualquer página daqui é a passagem
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CAIXA).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === "navigate" ? caches.match("./") : undefined)).then(r => r || Response.error())));
});
