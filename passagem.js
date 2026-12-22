/*
 * ESKHORA — o programa mudou para https://eskhora.com.br/escala/ (#138). Esta é a única página que ficou no endereço antigo.
 * © 2026 marcosrossi-git, todos os direitos reservados.
 * Leva para o endereço novo o que este aparelho guardou aqui (as chaves "escala-…"), pelo "#", em partes, cada uma confirmada
 * de volta por eskhora.com.br/escala/receber.html. Só depois de tudo confirmado abre lá o mesmo link, com o mesmo "?" e "#".
 * Nada é apagado aqui. Se a entrega falhar, a pessoa fica aqui, com os dados, e vê um aviso.
 */
"use strict";
const AQUI = new URL(".", document.currentScript.src).href;                 // a pasta do endereço antigo, também quando esta página aparece no lugar de outra (404.html)
const NOVO = "https://eskhora.com.br", RECEBER = NOVO + "/escala/receber.html", PARTE = 300000, MARCA = "escala-mudou", ENVIO = "escala-envio";
// o mesmo resumo de mudanca.js, do outro lado (um teste confere)
function digital(t) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const ir = u => location.replace(u);
const lerJ = t => { try { return JSON.parse(t); } catch (e) { return null; } };
// o que o programa guardou neste aparelho. null: o navegador não deixa ler
function guardados() {
  try { const r = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^escala-/.test(k) && k !== MARCA) r[k] = localStorage.getItem(k); } return r; } catch (e) { return null; }
}
const b64 = b => { let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
// compactado quando o navegador sabe ("d"); senão, como está ("t"). Quem recebe é o mesmo navegador
async function pacote(dados) {
  const t = JSON.stringify({ v: 1, dados }); let b = new TextEncoder().encode(t), f = "t";
  if (typeof CompressionStream === "function") { b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); f = "d"; }
  return { h: digital(t), texto: f + b64(b) };
}
// o destino é sempre o programa, no endereço novo
const destinoSeguro = d => /^\/escala\/(?![/\\])/.test(d) ? d : "/escala/";
function mostrar(html) { document.getElementById("conteudo").innerHTML = html; }
// confere se o endereço novo responde antes de sair daqui: sem internet, a pessoa veria uma página de erro
async function respondeNovo() {
  try { await fetch(RECEBER, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }); return true; } catch (e) { return false; }
}
async function enviar(envio, i) {
  const p = await pacote(guardados() || {});
  if (p.h !== envio.h) { comecar(envio.destino, true); return; }                // mudou no meio (outra aba): começa de novo
  sessionStorage.setItem(ENVIO, JSON.stringify(envio));
  ir(`${RECEBER}#eskhora-parte=${envio.id}.${i}.${envio.n}.${envio.h}.${p.texto.slice(i * PARTE, (i + 1) * PARTE)}`);
}
async function comecar(destino, buscar) {
  const dados = guardados();
  if (dados === null) { ir(NOVO + destino); return; }                          // não dá para ler o que há aqui: só abre o novo
  if (!Object.keys(dados).length) { ir(`${RECEBER}#eskhora-nada=${encodeURIComponent(destino)}`); return; }      // nada guardado aqui
  const p = await pacote(dados), marca = lerJ(localStorage.getItem(MARCA));
  if (!buscar && marca && marca.h === p.h) { ir(NOVO + destino); return; }    // já foi tudo, e nada mudou aqui desde então
  if (!await respondeNovo()) { semInternet(destino); return; }
  enviar({ id: Math.random().toString(36).slice(2, 10), destino, h: p.h, n: Math.max(1, Math.ceil(p.texto.length / PARTE)) }, 0);
}
function semInternet(destino) {
  mostrar(`<div class="card"><h2>O ESKHORA mudou de endereço</h2><p>Agora ele fica em <b>eskhora.com.br</b>. Para levar para lá o que está guardado neste aparelho, é preciso internet.</p>
    <p>Nada foi apagado: tudo continua guardado aqui.</p><div class="linha"><button class="btn" id="deNovo">Tentar de novo</button></div></div>`);
  document.getElementById("deNovo").onclick = () => { mostrar(`<p class="espera">Abrindo…</p>`); comecar(destino, true); };
}
const MOTIVOS = { espaco: "o navegador está sem espaço para guardar no endereço novo", dados: "os dados chegaram com defeito", partes: "faltou uma parte no caminho" };
// a cópia é o mesmo backup que o programa salva: no endereço novo, aba Backup, Restaurar
function baixarCopia() {
  const t = localStorage.getItem("escala-de-folgas") || "{}", d = new Date(), a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([t], { type: "application/json" }));
  a.download = `ESKHORA backup ${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}.json`;
  document.body.append(a); a.click(); a.remove();
}
function falhou(envio, motivo) {
  sessionStorage.removeItem(ENVIO);
  mostrar(`<div class="card"><h2>Não deu para levar os dados deste aparelho</h2><p>O ESKHORA mudou para <b>eskhora.com.br</b>, mas não deu para levar para lá o que está guardado aqui${MOTIVOS[motivo] ? ": " + MOTIVOS[motivo] : ""}.</p>
    <p><b>Nada foi apagado.</b> Tudo continua guardado neste aparelho, neste endereço.</p>
    <div class="linha"><button class="btn" id="deNovo">Tentar de novo</button><button class="btn claro" id="copia">Baixar uma cópia (backup)</button><button class="btn claro" id="abrir">Abrir o endereço novo assim mesmo</button></div>
    <p class="fraco">A cópia pode ser restaurada no endereço novo, na aba Backup.</p></div>`);
  document.getElementById("deNovo").onclick = () => { mostrar(`<p class="espera">Abrindo…</p>`); comecar(envio.destino, true); };
  document.getElementById("copia").onclick = baixarCopia;
  document.getElementById("abrir").onclick = () => ir(NOVO + envio.destino);
}
(async () => {
  const h = location.hash, m = h.match(/^#eskhora-(recebido|falhou)=(\w+)\.(\w+)$/), envio = lerJ(sessionStorage.getItem(ENVIO));
  if (m && envio && envio.id === m[2]) {
    if (m[1] === "falhou") { try { history.replaceState(null, "", location.pathname); } catch (e) { } falhou(envio, m[3]); return; }
    if (m[3] === "ok") { try { localStorage.setItem(MARCA, JSON.stringify({ h: envio.h, em: Date.now() })); } catch (e) { } sessionStorage.removeItem(ENVIO); ir(NOVO + envio.destino); return; }
    enviar(envio, +m[3] + 1); return;
  }
  const b = h.match(/^#eskhora-buscar=(.*)$/);
  // link antigo: o mesmo "?" e "#" no programa, no endereço novo. Uma confirmação perdida (outra aba) começa de novo
  const destino = b ? destinoSeguro(decodeURIComponent(b[1])) : m ? (envio ? envio.destino : "/escala/") : "/escala/" + location.search + h;
  comecar(destino, !!b);
})().catch(() => { mostrar(`<div class="card"><h2>O ESKHORA mudou de endereço</h2><p>Agora ele fica em <a href="${NOVO}/entrar">eskhora.com.br</a>. Nada foi apagado neste aparelho.</p></div>`); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register(AQUI + "sw.js", { scope: AQUI }).catch(() => { });      // toma o lugar do antigo, que guardava o programa
