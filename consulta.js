/*
 * Escala de Folgas — link "só consulta": a escala viaja dentro do próprio link (depois do #), sem servidor
 * https://github.com/marcosrossi-git/escala-de-folgas
 * A primeira parte (pacote) não usa a tela e também roda nos testes. Licença MIT.
 */
"use strict";

const datasDe = typeof module !== "undefined" && module.exports ? require("./motor.js") : { add, wd };
const zip = typeof module !== "undefined" && module.exports ? require("./compacta.js") : { compactar, descompactar };

// ======================= PACOTE =======================
// Uma letra por pessoa e dia. Licença e falta viram "ausente": o motivo não sai do aparelho da gerência.
const LETRAS = { "Folga": "F", "Férias": "V", "Licença": "A", "Falta": "A", "Feriado": "H", "Fechada": "H", "Fechada regular": "X", "Trabalha": "T" };
const DE_LETRA = { F: "Folga", V: "Férias", A: "Ausente", H: "Feriado", X: "Fechada regular", T: "Trabalha" };
const LETRA_TURNO = "abcdefghijklmnopqrstuvwxyz0123456789";
const MAX_PACOTE = 4e6;      // letras, depois de aberto: link estragado ou malicioso não trava o aparelho

function empacotar(S, R, gente, de, ate, feito) {
  const turnos = (S.loja.turnos || []).slice(0, LETRA_TURNO.length), setores = S.setores || [], dias = [], nomes = {};
  for (let d = de; d <= ate; d = datasDe.add(d, 1)) { dias.push(d); const x = R.dias[d]; if (x && x.nome) nomes[d] = x.nome; }
  const letra = (f, d) => {
    const x = R.dias[d]; if (!x) return ".";
    const s = x.st[f.id], q = s === "Trabalha" ? turnos.findIndex(t => t.id === x.turno[f.id]) : -1;
    return q >= 0 ? LETRA_TURNO[q] : LETRAS[s] || ".";
  };
  const g = gente.map(f => [f.id, f.nome, f.cor, f.cargo || "", setores.findIndex(s => s.id === f.setor), f.horario || "", dias.map(d => letra(f, d)).join("")]).filter(p => /[^.]/.test(p[6]));
  return { v: 1, n: S.loja.nome, de, ate, em: feito, q: turnos.map(t => [t.sigla, t.nome, t.ini || "", t.fim || ""]), s: setores.map(s => s.nome), h: nomes, g };
}

// O link pode vir de qualquer um: nada do pacote entra na tela sem ser conferido aqui ou passar por esc()
function lerPacote(p) {
  const txt = (v, max = 80) => String(v ?? "").slice(0, max), data = v => { if (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(Date.parse(v))) throw new Error("data"); return v; }, hora = v => /^\d{1,2}:\d{2}$/.test(v) ? v : "";
  if (!p || p.v !== 1 || !Array.isArray(p.g) || !p.g.length) throw new Error("formato");
  const de = data(p.de), ate = data(p.ate), n = Math.round((Date.parse(ate) - Date.parse(de)) / 864e5) + 1;
  if (n < 1 || n > 1100 || p.g.length > 3000) throw new Error("tamanho");
  const turnos = (p.q || []).slice(0, LETRA_TURNO.length).map((t, i) => ({ id: "t" + i, sigla: txt(t[0], 4), nome: txt(t[1]), ini: hora(t[2]), fim: hora(t[3]) }));
  const setores = (p.s || []).map((s, i) => ({ id: "s" + i, nome: txt(s) })), ids = new Set();
  const funcs = p.g.map((x, i) => {
    let id = /^[\w-]{1,24}$/.test(x[0]) ? x[0] : "p" + i; if (ids.has(id)) id = "p" + i + "_"; ids.add(id);
    return { id, nome: txt(x[1]) || "Sem nome", cor: /^#[0-9a-f]{3,8}$/i.test(x[2]) ? x[2] : "#374151", cargo: txt(x[3]), setor: setores[x[4]] ? "s" + x[4] : "", horario: txt(x[5]) };
  });
  const doSetor = [...setores, { id: "", nome: "Sem setor" }].map(s => ({ ...s, gente: funcs.filter(f => f.setor === s.id).map(f => f.id), dias: {} })).filter(s => s.gente.length);
  const R = { dias: {}, setores: doSetor, alertas: [], semanas: [], stats: {} };
  for (let i = 0, d = de; i < n; i++, d = datasDe.add(d, 1)) {
    const st = {}, turno = {}; let dentro = false;
    funcs.forEach((f, j) => {
      const c = txt(p.g[j][6], 1100)[i] || ".", q = LETRA_TURNO.indexOf(c);
      if (c !== ".") dentro = true;
      if (q >= 0 && turnos[q]) { st[f.id] = "Trabalha"; turno[f.id] = "t" + q; } else st[f.id] = DE_LETRA[c] || "—";
    });
    if (!dentro) continue;
    const dia = gente => { const k = gente.filter(id => st[id] === "Trabalha").length; return { loja: k ? "Aberta" : "Fechada regular", n: k, min: 0, faltam: [] }; };
    R.dias[d] = { ...dia(funcs.map(f => f.id)), nome: txt((p.h || {})[d]), st, turno, obs: [] };
    for (const s of doSetor) s.dias[d] = dia(s.gente);
  }
  return { de, ate, em: /^\d{4}-\d\d-\d\d$/.test(p.em) ? p.em : "", R, S: { loja: { nome: txt(p.n), inicio: de, fim: ate, abre: Array(7).fill(true), turnos }, funcs, setores, excecoes: [], trocas: [], dias: [] } };
}

// O link: "2" + pacote compactado. O nome e o setor viram o código da pessoa, sem levar o código interno.
const PALETA = ["#0F7B6C", "#C2410C", "#6D28D9", "#1D4ED8", "#BE185D", "#4D7C0F", "#B45309", "#0E7490", "#7C2D12", "#374151"];      // não mude a ordem: links antigos dependem dela
const entreDias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function codificar(p) {
  const col = k => p.g.map(x => x[k]), cores = p.g.map((x, i) => { const c = PALETA.indexOf(x[2]); return c < 0 ? x[2] : (c - i % 10 + 10) % 10; });
  return "2" + zip.compactar([p.n, p.de, p.ate, p.em, p.q, p.s, Object.entries(p.h).map(([d, n]) => [entreDias(p.de, d), n]), col(1), col(3), col(4), cores, col(5)], col(6));
}
function codigoPessoa(nome, setor) { let h = 0x811C9DC5; for (const c of nome + "|" + setor) h = Math.imul(h ^ c.codePointAt(0), 0x01000193); return "p" + (h >>> 0).toString(36); }
async function decodificar(bruto) {
  const txt = (bruto.replace(/\s/g, "").match(/^[\w-]+/) || [""])[0];          // alguns aplicativos juntam ponto, aspas ou outros sinais no fim
  if (txt[0] !== "2") return decodificarAntigo(txt);
  const { cabecalho: c, linhas } = zip.descompactar(txt.slice(1), c => [c[7].length, entreDias(c[1], c[2]) + 1]);
  return { v: 1, n: c[0], de: c[1], ate: c[2], em: c[3], q: c[4], s: c[5], h: Object.fromEntries(c[6].map(([i, n]) => [datasDe.add(c[1], i), n])),
    g: c[7].map((nome, i) => [codigoPessoa(nome, c[5][c[9][i]] || ""), nome, typeof c[10][i] === "number" ? PALETA[(c[10][i] + i) % 10] : c[10][i], c[8][i], c[9][i], c[11][i], linhas[i]]) };
}
// links da versão 3.2.0, que usavam a compactação do navegador
async function decodificarAntigo(txt) {
  if (txt.length < 3 || txt.slice(-1) !== "E") throw new Error("cortado");
  let b = Uint8Array.from(atob(txt.slice(1, -1).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  if (txt[0] === "1") {
    let fluxo; try { fluxo = new DecompressionStream("deflate-raw"); } catch (e) { throw new Error("navegador"); }
    const leitor = new Blob([b]).stream().pipeThrough(fluxo).getReader(), partes = []; let n = 0;
    for (;;) { const { done, value } = await leitor.read(); if (done) break; n += value.length; if (n > MAX_PACOTE) { leitor.cancel().catch(() => { }); throw new Error("tamanho"); } partes.push(value); }
    b = new Uint8Array(n); let i = 0; for (const p of partes) { b.set(p, i); i += p.length; }
  } else if (txt[0] !== "0" || b.length > MAX_PACOTE) throw new Error("formato");
  return JSON.parse(new TextDecoder().decode(b));
}

// ======================= GERAR O LINK =======================
const SITE = "https://marcosrossi-git.github.io/escala-de-folgas/";
const LINK_LONGO = 900;
let linkDe = null;          // uma pessoa (pelo cartão) ou null = quem está no filtro
const fimDoMes = mm => { const [y, m] = mm.split("-").map(Number), d = diasDoMes(y, m); return d[d.length - 1]; };
function abrirLink(id = null) {
  linkDe = id;
  const meses = mesesEntre(S.loja.inicio.slice(0, 7), S.loja.fim.slice(0, 7)).map(([a, b]) => [`${a}-${String(b).padStart(2, "0")}`, `${NOMES_MES[b - 1]} ${a}`]);
  const f = id && funcPorId(id), gente = filtrados(), n = gente.length;
  if (!f && !n) { aviso("Ninguém com esse filtro."); return; }
  document.getElementById("modal").innerHTML = `<div class="fundo" onclick="if(event.target===this)fecharModal()"><div class="janela">
    <h2>${f ? `Link para ${esc(f.nome)}` : "Link para a equipe"}</h2>
    <div class="linha">De <select id="lkDe" onchange="montarLink()">${opcoes(meses, mesAtual)}</select> até <select id="lkAte" onchange="montarLink()">${opcoes(meses, f ? meses[meses.length - 1][0] : mesAtual)}</select></div>
    <div id="lkInfo"></div>
    <p>${f ? "Abre só a escala dessa pessoa." : `<b>Um link para ${n === 1 ? "1 pessoa" : `as ${n} pessoas`}</b>${filtrando() ? " (só quem está no filtro)" : ""}. Cada um escolhe o próprio nome e vê as suas folgas.`} Quem recebe não consegue mudar nada.</p>
    <div class="linha" id="lkBotoes"></div>
    ${f || n < 2 ? "" : `<details class="lk-cada"><summary><b>Ou um link curto para cada pessoa</b></summary><p class="ajuda">Cada link abre só a escala daquela pessoa. É o mais seguro para equipes grandes.</p>
      <ul>${gente.map(g => `<li><span>${esc(g.nome)}</span><button class="btn claro mini" aria-label="Copiar o link de ${esc(g.nome)}" onclick="linkDaPessoa('${g.id}')">📋 Copiar</button>${navigator.share ? `<button class="btn claro mini" aria-label="Enviar o link de ${esc(g.nome)}" onclick="linkDaPessoa('${g.id}',true)">📤 Enviar</button>` : ""}</li>`).join("")}</ul></details>`}
    <p class="ajuda">O link é uma foto da escala de agora: se ela mudar, mande um novo. Quem tiver o link vê nomes, cargos, horários, folgas e férias. Licenças e faltas aparecem só como "ausente". Os dados vão dentro do próprio link e não ficam guardados em nenhum servidor.</p>
    <div class="linha" style="justify-content:flex-end"><button class="btn claro" onclick="fecharModal()">Fechar</button></div></div></div>`;
  montarLink();
}
// devolve { url, texto } ou { erro } para os meses escolhidos na janela
function linkPara(gente, quem) {
  const de = document.getElementById("lkDe").value, ate = document.getElementById("lkAte").value;
  if (de > ate) return { erro: "O mês final é antes do inicial." };
  const p = empacotar(S, R, gente, de + "-01", fimDoMes(ate), hoje());
  if (!p.g.length) return { erro: quem ? `${quem} não tem escala nesses meses.` : "Ninguém tem escala nesses meses." };
  let cod; try { cod = codificar(p); } catch (e) { return { erro: "É gente ou mês demais para um link só. Escolha menos meses ou um setor por vez." }; }
  const nomeMes = mm => `${NOMES_MES[+mm.slice(5) - 1].toLowerCase()} de ${mm.slice(0, 4)}`, url = (location.protocol.startsWith("http") ? location.origin + location.pathname : SITE) + "#ver=" + cod;
  return { url, texto: `Escala de folgas · ${S.loja.nome}${quem ? " · " + quem : setorVisto() ? " · " + setorVisto().nome : ""}\n${de === ate ? nomeMes(de) : `${nomeMes(de)} a ${nomeMes(ate)}`}\n${url}` };
}
const LINK_OK = "Link copiado. Agora é só colar no WhatsApp.";
function enviarTexto(texto) { navigator.share({ text: texto }).catch(e => { if (e.name !== "AbortError") copiar(texto, LINK_OK); }); }
function montarLink() {
  const f = linkDe && funcPorId(linkDe), k = linkPara(f ? [f] : filtrados(), f && f.nome);
  montarLink.url = k.url; montarLink.texto = k.texto;
  document.getElementById("lkInfo").innerHTML = k.erro ? `<div class="aviso-erro">${esc(k.erro)}</div>` : k.url.length > LINK_LONGO ? `<div class="aviso-info">Este link ficou comprido (${k.url.length.toLocaleString("pt-BR")} letras), e alguns aplicativos cortam links assim. Prefira ${document.getElementById("lkDe").value === document.getElementById("lkAte").value ? "" : "menos meses, "}${temSetores() && !setorVisto() ? "um setor por vez (use o filtro da Escala) ou " : ""}um link para cada pessoa, logo abaixo.</div>` : "";
  document.getElementById("lkBotoes").innerHTML = k.erro ? "" : `<button class="btn" id="lkCopiar" onclick="copiar(montarLink.texto, LINK_OK)">📋 Copiar link</button>${navigator.share ? `<button class="btn claro" id="lkEnviar" onclick="enviarTexto(montarLink.texto)">📤 Enviar</button>` : ""}<a class="btn claro" id="lkVer" href="${esc(k.url)}" target="_blank" rel="noopener">Ver como fica</a>`;
}
function linkDaPessoa(id, enviar) {
  const f = funcPorId(id), k = linkPara([f], f.nome);
  if (k.erro) aviso(k.erro); else if (enviar) enviarTexto(k.texto); else copiar(k.texto, `Link de ${f.nome} copiado. Agora é só colar no WhatsApp.`);
}

// ======================= TELA DE QUEM RECEBE =======================
// Troca S e R pelos do link, só na memória: não lê nem grava as empresas deste aparelho.
let CONSULTA = null;
const CHAVE_EU = "escala-consulta-eu";
async function abrirConsulta(txt) {
  CONSULTA = { eu: "", modo: "eu" };
  const mani = document.querySelector("link[rel=manifest]"); if (mani) mani.remove();      // "Adicionar à Tela de Início" guarda este link, e não o programa vazio
  document.getElementById("abas").innerHTML = "";
  document.getElementById("empresas").innerHTML = "";
  document.querySelector(".rodape").innerHTML = `Feito com o <a href="https://github.com/marcosrossi-git/escala-de-folgas">Escala de Folgas</a>, gratuito e de código aberto. <a id="conSair" href="${esc(location.pathname)}">Abrir o programa</a>`;
  try { const p = lerPacote(await decodificar(txt)); S = p.S; R = p.R; Object.assign(CONSULTA, { de: p.de.slice(0, 7), ate: p.ate.slice(0, 7), em: p.em }); }
  catch (e) {
    document.getElementById("conteudo").innerHTML = `<div class="card"><h2>Não deu para abrir esta escala</h2><p>${e.message === "navegador" ? "Este navegador é antigo. Atualize o celular ou abra o link em outro navegador." : "O link chegou incompleto ou cortado. Peça para enviarem de novo, de preferência o link só da sua escala, que é mais curto."}</p></div>`;
    return;
  }
  const h = hoje().slice(0, 7); mesAtual = h < CONSULTA.de ? CONSULTA.de : h > CONSULTA.ate ? CONSULTA.ate : h;
  let eu = ""; try { eu = localStorage.getItem(CHAVE_EU) || ""; } catch (e) { }
  CONSULTA.eu = S.funcs.length === 1 ? S.funcs[0].id : funcPorId(eu) ? eu : "";
  desenhar();
}
function souEu(id) { CONSULTA.eu = id; try { localStorage.setItem(CHAVE_EU, id); } catch (e) { } desenhar(); }
function desenharConsulta() {
  const C = CONSULTA, [y, m] = mesAtual.split("-").map(Number), f = funcPorId(C.eu), so1 = S.funcs.length === 1;
  document.getElementById("abas").innerHTML = so1 ? "" : [["eu", "Minha escala"], ["equipe", "Equipe toda"]].map(([k, n]) => `<button class="${C.modo === k ? "on" : ""}" onclick="CONSULTA.modo='${k}';desenhar()">${n}</button>`).join("");
  const nav = `<div class="nav"><button class="btn claro" aria-label="Mês anterior" ${mesAtual <= C.de ? "disabled" : ""} onclick="mudaMes(-1)">◀</button><div class="mes">${NOMES_MES[m - 1]} ${y}</div><button class="btn claro" aria-label="Próximo mês" ${mesAtual >= C.ate ? "disabled" : ""} onclick="mudaMes(1)">▶</button></div>`;
  const topo = `<div class="card con-topo"><h2>${esc(S.loja.nome)}</h2><p class="ajuda">${C.em ? `Escala como estava em ${brAno(C.em)}. ` : ""}Se algo mudou depois, peça um link novo. Trocas só combinadas com a gerência.</p></div>`;
  let corpo;
  if (C.modo === "equipe" && !so1) corpo = `<div class="card">${nav}${barraFiltro()}<div class="rola">${tabelaMes(y, m, filtrados().filter(g => diasDoMes(y, m).some(d => R.dias[d] && R.dias[d].st[g.id] !== "—")), false)}</div>${legendaTabela([["FE", "Férias"], ["AU", "Ausente"]])}</div>`;
  else corpo = `<div class="card">${so1 ? `<h2 class="con-nome">${esc(f.nome)}</h2>` : `<label class="con-quem">Seu nome <select onchange="souEu(this.value)">${f ? "" : `<option value="">Escolha…</option>`}${opcoesPessoas(C.eu)}</select></label>`}
    ${f ? resumoEu(f) + nav + calendarioEu(f, y, m) + `<div class="linha" style="margin-top:12px">${Object.values(R.dias).some(x => x.st[f.id] === "Folga") ? `<button class="btn" onclick="exportarIcsFunc('${f.id}')">📅 Pôr as folgas no calendário</button>` : ""}<button class="btn claro" onclick="abrirCartao('${f.id}')">🖼 Salvar como imagem</button></div>` : `<p class="ajuda">Escolha o seu nome para ver as suas folgas.</p>`}</div>`;
  document.getElementById("conteudo").innerHTML = topo + corpo;
}
const textoDia = (f, d) => { const k = casa(f, d), q = R.dias[d] && turnoPor(R.dias[d].turno[f.id]); return k.txt + (q && q.ini ? ` (${q.ini} às ${q.fim})` : ""); };
function resumoEu(f) {
  const h = hoje(), prox = Object.keys(R.dias).sort().find(d => d > h && R.dias[d].st[f.id] === "Folga"), falta = prox ? Math.round((Date.parse(prox) - Date.parse(h)) / 864e5) : 0;
  return `<div class="con-resumo">${R.dias[h] ? `<div><span>Hoje</span><b>${esc(textoDia(f, h))}</b></div>` : ""}${prox ? `<div><span>${R.dias[h] ? "Próxima folga" : "Primeira folga nesta escala"}</span><b>${DIAS_SEM[wd(prox)]}, ${br(prox)}</b>${R.dias[h] ? `<span>${falta === 1 ? "amanhã" : `daqui a ${falta} dias`}</span>` : ""}</div>` : ""}</div>`;
}
function calendarioEu(f, y, m) {
  const ds = diasDoMes(y, m), cel = Array(wd(ds[0])).fill("<td></td>").concat(ds.map(d => {
    const k = casa(f, d), q = R.dias[d] && turnoPor(R.dias[d].turno[f.id]), pe = k.c === "c-folga" ? "Folga" : k.c === "c-aus" ? k.txt : k.c === "c-fer" ? "Feriado" : k.c === "c-fech" ? "Fecha" : q && q.nome.length <= 7 ? q.nome : k.t;
    return `<td class="${k.c || k.q || "c-trab"}${d === hoje() ? " hoje" : ""}" title="${esc(textoDia(f, d))}"><b>${+d.slice(8)}</b><small>${esc(pe)}</small></td>`;
  }));
  while (cel.length % 7) cel.push("<td></td>");
  const tr = []; for (let i = 0; i < cel.length; i += 7) tr.push(`<tr>${cel.slice(i, i + 7).join("")}</tr>`);
  const usados = [...new Set(ds.map(d => R.dias[d] && R.dias[d].turno[f.id]).filter(Boolean))].map(turnoPor), fer = ds.filter(d => R.dias[d] && R.dias[d].nome);
  return `<table class="cal-eu"><thead><tr>${DS.map(s => `<th>${s}</th>`).join("")}</tr></thead><tbody>${tr.join("")}</tbody></table>
    <p class="ajuda">${[f.horario ? `Horário: ${esc(f.horario)}.` : "", ...usados.map(q => `<b>${esc(q.nome.length <= 7 ? q.nome : q.sigla + " = " + q.nome)}</b>${q.ini ? ` (${q.ini} às ${q.fim})` : ""}.`), ...fer.map(d => `${br(d)}: ${esc(R.dias[d].nome)}.`)].filter(Boolean).join(" ")}</p>`;
}

if (typeof module !== "undefined" && module.exports) module.exports = { empacotar, lerPacote, codificar, decodificar };
