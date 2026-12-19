/*
 * Escala de Folgas — link "só consulta": a escala viaja dentro do próprio link (depois do #), sem servidor
 * https://github.com/marcosrossi-git/escala-de-folgas
 * A primeira parte (pacote) não usa a tela e também roda nos testes. Licença MIT.
 */
"use strict";

const datasDe = typeof module !== "undefined" && module.exports ? require("./motor.js") : { add, wd };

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

async function passar(bytes, fluxo, max = Infinity) {
  const leitor = new Blob([bytes]).stream().pipeThrough(fluxo).getReader(), partes = []; let n = 0;
  for (;;) { const { done, value } = await leitor.read(); if (done) break; n += value.length; if (n > max) { leitor.cancel().catch(() => { }); throw new Error("tamanho"); } partes.push(value); }
  const r = new Uint8Array(n); let i = 0; for (const p of partes) { r.set(p, i); i += p.length; } return r;
}
// "1" = compactado, "0" = sem compactar (navegador antigo)
async function codificar(obj) {
  let b = new TextEncoder().encode(JSON.stringify(obj)), tipo = "0";
  try { b = await passar(b, new CompressionStream("deflate-raw")); tipo = "1"; } catch (e) { }
  let s = ""; for (const x of b) s += String.fromCharCode(x);
  return tipo + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + "E";      // o "E" no fim mostra que o link chegou inteiro
}
async function decodificar(txt) {
  if (txt.length < 3 || txt.slice(-1) !== "E") throw new Error("cortado");
  let b = Uint8Array.from(atob(txt.slice(1, -1).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  if (txt[0] === "1") {
    if (typeof DecompressionStream === "undefined") throw new Error("navegador");
    b = await passar(b, new DecompressionStream("deflate-raw"), MAX_PACOTE);
  } else if (txt[0] !== "0" || b.length > MAX_PACOTE) throw new Error("formato");
  return JSON.parse(new TextDecoder().decode(b));
}

// ======================= GERAR O LINK =======================
const SITE = "https://marcosrossi-git.github.io/escala-de-folgas/";
const LINK_LONGO = 4000;
let linkDe = null;          // uma pessoa (pelo cartão) ou null = quem está no filtro
const fimDoMes = mm => { const [y, m] = mm.split("-").map(Number), d = diasDoMes(y, m); return d[d.length - 1]; };
function abrirLink(id = null) {
  linkDe = id;
  const meses = mesesEntre(S.loja.inicio.slice(0, 7), S.loja.fim.slice(0, 7)).map(([a, b]) => [`${a}-${String(b).padStart(2, "0")}`, `${NOMES_MES[b - 1]} ${a}`]);
  const f = id && funcPorId(id), n = filtrados().length;
  if (!f && !n) { aviso("Ninguém com esse filtro."); return; }
  document.getElementById("modal").innerHTML = `<div class="fundo" onclick="if(event.target===this)fecharModal()"><div class="janela">
    <h2>${f ? `Link para ${esc(f.nome)}` : "Link para a equipe"}</h2>
    <p>${f ? "Abre só a escala dessa pessoa." : `Abre a escala de <b>${n} ${n === 1 ? "pessoa" : "pessoas"}</b>${filtrando() ? " (só quem está no filtro)" : ""}. Cada um escolhe o próprio nome e vê as suas folgas.`} Quem recebe não consegue mudar nada.</p>
    <div class="linha">De <select id="lkDe" onchange="montarLink()">${opcoes(meses, mesAtual)}</select> até <select id="lkAte" onchange="montarLink()">${opcoes(meses, f ? meses[meses.length - 1][0] : mesAtual)}</select></div>
    <div id="lkInfo"></div>
    <div class="linha"><button class="btn" id="lkCopiar" disabled onclick="copiar(montarLink.texto, 'Link copiado. Agora é só colar no WhatsApp.')">📋 Copiar link</button>
      ${navigator.share ? `<button class="btn claro" id="lkEnviar" disabled onclick="navigator.share({text:montarLink.texto}).catch(()=>{})">📤 Enviar</button>` : ""}
      <button class="btn claro" id="lkVer" disabled onclick="window.open(montarLink.url, '_blank', 'noopener')">Ver como fica</button></div>
    <p class="ajuda">O link é uma foto da escala de agora: se ela mudar, mande um novo. Quem tiver o link vê nomes, cargos, horários, folgas e férias. Licenças e faltas aparecem só como "ausente". Os dados vão dentro do próprio link e não ficam guardados em nenhum servidor.</p>
    <div class="linha" style="justify-content:flex-end"><button class="btn claro" onclick="fecharModal()">Fechar</button></div></div></div>`;
  return montarLink();
}
async function montarLink() {
  const el = k => document.getElementById(k), de = el("lkDe").value, ate = el("lkAte").value, botoes = ["lkCopiar", "lkEnviar", "lkVer"].map(el).filter(Boolean), vez = montarLink.vez = (montarLink.vez || 0) + 1;
  botoes.forEach(b => b.disabled = true);
  if (de > ate) { el("lkInfo").innerHTML = `<div class="aviso-erro">O mês final é antes do inicial.</div>`; return; }
  const p = empacotar(S, R, linkDe ? [funcPorId(linkDe)] : filtrados(), de + "-01", fimDoMes(ate), hoje());
  if (!p.g.length) { el("lkInfo").innerHTML = `<div class="aviso-erro">Ninguém tem escala nesses meses.</div>`; return; }
  const cod = await codificar(p);
  if (vez !== montarLink.vez || !el("lkInfo")) return;         // mudou o mês ou fechou a janela enquanto calculava
  const nomeMes = mm => `${NOMES_MES[+mm.slice(5) - 1].toLowerCase()} de ${mm.slice(0, 4)}`;
  montarLink.url = (location.protocol.startsWith("http") ? location.origin + location.pathname : SITE) + "#ver=" + cod;
  montarLink.texto = `Escala de folgas · ${S.loja.nome}${linkDe ? " · " + funcPorId(linkDe).nome : setorVisto() ? " · " + setorVisto().nome : ""}\n${de === ate ? nomeMes(de) : `${nomeMes(de)} a ${nomeMes(ate)}`}\n${montarLink.url}`;
  el("lkInfo").innerHTML = montarLink.url.length > LINK_LONGO ? `<div class="aviso-info">Este link ficou comprido (${montarLink.url.length.toLocaleString("pt-BR")} letras), e alguns aplicativos podem cortar. Prefira menos meses${temSetores() && !setorVisto() ? " ou um setor por vez (use o filtro da Escala)" : ""}.</div>` : "";
  botoes.forEach(b => b.disabled = false);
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
    document.getElementById("conteudo").innerHTML = `<div class="card"><h2>Não deu para abrir esta escala</h2><p>${e.message === "navegador" ? "Este navegador é antigo. Atualize o celular ou abra o link em outro navegador." : "O link chegou incompleto ou cortado. Peça para enviarem de novo, e toque no link em vez de copiar."}</p></div>`;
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
    ${f ? resumoEu(f) + nav + calendarioEu(f, y, m) + `<div class="linha" style="margin-top:12px"><button class="btn" onclick="exportarIcsFunc('${f.id}')">📅 Pôr as folgas no calendário</button><button class="btn claro" onclick="abrirCartao('${f.id}')">🖼 Salvar como imagem</button></div>` : `<p class="ajuda">Escolha o seu nome para ver as suas folgas.</p>`}</div>`;
  document.getElementById("conteudo").innerHTML = topo + corpo;
}
const textoDia = (f, d) => { const k = casa(f, d), q = R.dias[d] && turnoPor(R.dias[d].turno[f.id]); return k.txt + (q && q.ini ? ` (${q.ini} às ${q.fim})` : ""); };
function resumoEu(f) {
  const h = hoje(), prox = Object.keys(R.dias).sort().find(d => d > h && R.dias[d].st[f.id] === "Folga"), falta = prox ? Math.round((Date.parse(prox) - Date.parse(h)) / 864e5) : 0;
  return `<div class="con-resumo">${R.dias[h] ? `<div><span>Hoje</span><b>${esc(textoDia(f, h))}</b></div>` : ""}${prox ? `<div><span>${R.dias[h] ? "Próxima folga" : "Primeira folga nesta escala"}</span><b>${DIAS_SEM[wd(prox)]}, ${br(prox)}</b>${R.dias[h] ? `<span>${falta === 1 ? "amanhã" : `daqui a ${falta} dias`}</span>` : ""}</div>` : ""}</div>`;
}
function calendarioEu(f, y, m) {
  const ds = diasDoMes(y, m), cel = Array(wd(ds[0])).fill("<td></td>").concat(ds.map(d => {
    const k = casa(f, d), q = R.dias[d] && turnoPor(R.dias[d].turno[f.id]), pe = k.c === "c-folga" ? "Folga" : k.c === "c-aus" ? k.txt : k.c === "c-fer" ? "Feriado" : q && q.nome.length <= 7 ? q.nome : k.t;
    return `<td class="${k.c || k.q || "c-trab"}${d === hoje() ? " hoje" : ""}" title="${esc(textoDia(f, d))}"><b>${+d.slice(8)}</b><small>${esc(pe)}</small></td>`;
  }));
  while (cel.length % 7) cel.push("<td></td>");
  const tr = []; for (let i = 0; i < cel.length; i += 7) tr.push(`<tr>${cel.slice(i, i + 7).join("")}</tr>`);
  const usados = [...new Set(ds.map(d => R.dias[d] && R.dias[d].turno[f.id]).filter(Boolean))].map(turnoPor), fer = ds.filter(d => R.dias[d] && R.dias[d].nome);
  return `<table class="cal-eu"><thead><tr>${DS.map(s => `<th>${s}</th>`).join("")}</tr></thead><tbody>${tr.join("")}</tbody></table>
    <p class="ajuda">${[f.horario ? `Horário: ${esc(f.horario)}.` : "", ...usados.map(q => `<b>${esc(q.nome.length <= 7 ? q.nome : q.sigla + " = " + q.nome)}</b>${q.ini ? ` (${q.ini} às ${q.fim})` : ""}.`), ...fer.map(d => `${br(d)}: ${esc(R.dias[d].nome)}.`)].filter(Boolean).join(" ")}</p>`;
}

if (typeof module !== "undefined" && module.exports) module.exports = { empacotar, lerPacote, codificar, decodificar };
