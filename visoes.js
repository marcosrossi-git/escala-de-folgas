/*
 * Escala de Folgas — visões da escala: tabela (pessoas × dias) e cartão individual
 * https://github.com/marcosrossi-git/escala-de-folgas
 * Usa o estado e as funções de app.js (S, R, esc, ...) e de motor.js. Licença MIT.
 */
"use strict";

const diasDoMes = (y, m) => { const r = [], mm = `${y}-${String(m).padStart(2, "0")}`; for (let d = mm + "-01"; d.startsWith(mm); d = add(d, 1)) r.push(d); return r; };
const DL = ["S", "T", "Q", "Q", "S", "S", "D"];
const SIGLAS = { "Folga": "F", "Férias": "FE", "Licença": "LI", "Falta": "FA", "Ausente": "AU" };
const nomeArquivo = s => String(s).replace(/[\\/:*?"<>|]/g, "").trim();

// o que aparece na casinha de uma pessoa num dia: sigla, classe de cor e texto completo
function casa(f, d) {
  const x = R.dias[d];
  if (!x) return { t: "", c: "c-fora", txt: "fora do período" };
  const s = x.st[f.id];
  if (s === "Folga") { const tr = x.troca && x.troca.includes(f.id); return { t: tr ? "F⇄" : "F", c: "c-folga", txt: tr ? "Folga (troca)" : "Folga" }; }
  if (SIGLAS[s]) return { t: SIGLAS[s], c: "c-aus", txt: s };
  if (s === "Feriado") return { t: "", c: "c-fer", txt: "Feriado: " + (x.nome || "") };
  if (s === "Fechada") return { t: "", c: "c-fer", txt: x.nome || "Fechado" };
  if (s === "Fechada regular") return { t: "", c: "c-fech", txt: "Fechado" };
  if (s === "Trabalha") { const q = turnoPor(x.turno[f.id]); return q ? { t: q.sigla, c: "", q: `q${listaTurnos().indexOf(q) % 4}`, txt: "Trabalha · " + q.nome } : { t: "", c: "", txt: "Trabalha" }; }
  return { t: "", c: "c-fora", txt: "fora da equipe" };
}

// ======================= TABELA: pessoas × dias =======================
function tabelaMes(y, m, gente, tela) {
  const ds = diasDoMes(y, m), limpa = d => `${wd(d) >= 5 ? " fds" : ""}`;
  const cab = ds.map(d => `<th class="${wd(d) >= 5 ? "fds" : ""}${d === hoje() && tela ? " hoje" : ""}" ${tela ? `onclick="abrirDia('${d}')"` : ""}>${+d.slice(8)}<small>${DL[wd(d)]}</small></th>`).join("");
  const pessoa = f => {
    let nf = 0;
    const cs = ds.map(d => { const k = casa(f, d); if (k.c === "c-folga") nf++; return `<td class="${k.c || k.q || ""}${limpa(d)}" ${tela ? `data-d="${d}" title="${esc(f.nome)} · ${DS[wd(d)]} ${br(d)}: ${esc(k.txt)}"` : ""}>${esc(k.t)}</td>`; }).join("");
    return `<tr><th class="nome" ${tela ? `onclick="abrirCartao('${f.id}')" title="${esc(f.nome)}${f.cargo ? " · " + esc(f.cargo) : ""}. Abrir o cartão"` : ""}><i style="background:${f.cor}"></i>${esc(f.nome)}${f.cargo ? `<small>${esc(f.cargo)}</small>` : ""}</th>${cs}<td class="tot">${nf}</td></tr>`;
  };
  // linha com quantas pessoas trabalham em cada dia. "dias" traz o mínimo; sem ele (filtro por cargo ou nome), só conta quem aparece
  const conta = (nome, dias, cls, quem) => `<tr class="${cls}"><th class="nome">${esc(nome)}</th>${ds.map(d => {
    const x = (dias || R.dias)[d]; if (!x || x.loja !== "Aberta") return "<td></td>";
    const n = dias ? x.n : quem.filter(f => x.st[f.id] === "Trabalha").length, falta = dias ? [...(x.n < x.min ? [`mínimo ${x.min}`] : []), ...x.faltam.map(q => `${q.setor ? q.setor + ": " : ""}${q.nome} com ${q.n} de ${q.min}`)] : [];
    return `<td class="${falta.length ? "pouco" : ""}" ${tela ? `data-d="${d}" title="${n} trabalhando${falta.length ? ". Falta: " + esc(falta.join("; ")) : ""}"` : ""}>${falta.length ? "⚠" : ""}${n}</td>`; }).join("")}<td></td></tr>`;
  const inteiro = !(filtro.cargo || filtro.turno || filtro.busca);
  let corpo, pe = "";
  if (temSetores()) {
    corpo = R.setores.map(s => { const l = gente.filter(f => s.gente.includes(f.id)); return l.length ? conta(s.nome, inteiro ? s.dias : null, "grupo", l) + l.map(pessoa).join("") : ""; }).join("");
    if (tela && !setorVisto()) pe = conta("Total", inteiro ? R.dias : null, "", gente);
  } else { corpo = gente.map(pessoa).join(""); pe = conta("Trabalhando", inteiro ? R.dias : null, "", gente); }
  return `<table class="matriz" ${tela ? `onclick="const c=event.target.closest('td[data-d]');if(c)abrirDia(c.dataset.d)"` : ""}><thead><tr><th class="nome">Nome</th>${cab}<th class="tot">Folgas</th></tr></thead><tbody>${corpo}</tbody>${pe ? `<tfoot>${pe}</tfoot>` : ""}</table>`;
}
const legendaTabela = (ausencias = [["FE", "Férias"], ["LI", "Licença"], ["FA", "Falta"]]) => `<div class="leg-matriz"><span><b class="c-folga">F</b> Folga</span>${listaTurnos().map((q, i) => `<span><b class="q${i % 4}">${esc(q.sigla)}</b> ${esc(q.nome)}${q.ini ? ` (${q.ini}–${q.fim})` : ""}</span>`).join("")}${ausencias.map(([s, n]) => `<span><b class="c-aus">${s}</b> ${n}</span>`).join("")}<span><b class="c-fer">&nbsp;</b> Feriado ou fechado</span>${listaTurnos().length ? "" : "<span><b>&nbsp;</b> Trabalha</span>"}</div>`;

// folhas A4 deitadas, com no máximo POR_FOLHA pessoas em cada uma
const POR_FOLHA = 26;
function paginasTabela(y, m, gente) {
  const folhas = [], partes = temSetores() ? R.setores.map(s => [s.nome, gente.filter(f => s.gente.includes(f.id) && ativaNoMes(f, y, m))]) : [["", gente.filter(f => ativaNoMes(f, y, m))]];
  for (const [setor, l] of partes) {                       // cada setor começa numa folha nova, para o mural dele
    if (!l.length) continue;
    const n = Math.ceil(l.length / POR_FOLHA), por = Math.ceil(l.length / n);
    for (let i = 0; i < n; i++) folhas.push(`<section class="pagina pg-tabela"><header><div><div class="sub">Escala de folgas · ${esc(S.loja.nome)}${setor ? " · " + esc(setor) : ""}</div><h3>${NOMES_MES[m - 1]} <span>${y}</span></h3></div>${n > 1 ? `<div class="sub">Folha ${i + 1} de ${n}</div>` : ""}</header>
      ${tabelaMes(y, m, l.slice(i * por, (i + 1) * por), false)}<footer>${legendaTabela()}</footer></section>`);
  }
  return folhas.join("");
}

// ======================= CARTÃO INDIVIDUAL =======================
let cartaoDe = null;
function abrirCartao(id) {
  cartaoDe = id;
  const f = funcPorId(id), [y, m] = mesAtual.split("-").map(Number);
  document.getElementById("modal").innerHTML = `<div class="fundo" onclick="if(event.target===this)fecharModal()"><div class="janela">
    <div class="linha" style="justify-content:space-between"><h2 style="margin:0">${esc(f.nome)}</h2>
      <div class="nav"><button class="btn claro" aria-label="Mês anterior" onclick="mudaMes(-1);abrirCartao('${id}')">◀</button><b>${NOMES_MES[m - 1]} ${y}</b><button class="btn claro" aria-label="Próximo mês" onclick="mudaMes(1);abrirCartao('${id}')">▶</button></div></div>
    <canvas id="cvCartao" class="cartao" role="img" aria-label="Escala de ${esc(f.nome)} em ${NOMES_MES[m - 1]} de ${y}"></canvas>
    <div class="linha" style="margin-top:12px"><button class="btn" onclick="enviarCartao()">📤 Enviar ou baixar imagem</button>
      <button class="btn claro" onclick="copiar(textoPessoa('${id}', ${y}, ${m}), 'Texto copiado. Agora é só colar no WhatsApp.')">📋 Copiar texto</button>
      <button class="btn claro" onclick="exportarIcsFunc('${id}')">📅 Calendário</button>${CONSULTA ? "" : `
      <button class="btn claro" onclick="abrirLink('${id}')">🔗 Link</button>`}</div>
    <div class="linha" style="justify-content:flex-end"><button class="btn claro" onclick="fecharModal()">Fechar</button></div></div></div>`;
  desenharCartao(document.getElementById("cvCartao"), f, y, m);
}
function desenharCartao(cv, f, y, m) {
  const W = 1080, M = 48, lado = (W - 2 * M) / 7, alt = 128, topo = 330;
  const ini = add(`${y}-${String(m).padStart(2, "0")}-01`, 0), desl = wd(ini), ds = diasDoMes(y, m), linhas = Math.ceil((desl + ds.length) / 7);
  const H = topo + linhas * alt + 130;
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), fonte = (t, p = 400) => g.font = `${p} ${t}px "Segoe UI", system-ui, -apple-system, Arial, sans-serif`;
  const cabe = (txt, larg) => { txt = String(txt); if (g.measureText(txt).width <= larg) return txt; while (txt.length > 1 && g.measureText(txt + "…").width > larg) txt = txt.slice(0, -1); return txt + "…"; };
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  g.fillStyle = f.cor; g.fillRect(0, 0, W, 16);
  g.fillStyle = "#6b7280"; fonte(30, 600); g.fillText(cabe([S.loja.nome, (setorDe(f) || {}).nome, f.cargo].filter(Boolean).join(" · "), W - 2 * M), M, 76);
  g.fillStyle = "#1f2937"; fonte(66, 800); g.fillText(cabe(f.nome, W - 2 * M), M, 150);
  fonte(38, 400); g.fillStyle = "#374151"; g.fillText(cabe(`${NOMES_MES[m - 1]} de ${y}${f.horario ? " · " + f.horario : ""}`, W - 2 * M), M, 208);
  g.textAlign = "center"; fonte(28, 700); g.fillStyle = "#6b7280";
  DS.forEach((s, i) => g.fillText(s.toUpperCase(), M + lado * (i + .5), topo - 28));
  const fundo = { "c-folga": f.cor, "c-aus": "#e5e7eb", "c-fer": "#fde2d4", "c-fech": "#f3f4f6", "c-fora": "#f9fafb" };
  let nf = 0;
  ds.forEach((d, i) => {
    const k = casa(f, d), c = (desl + i) % 7, l = Math.floor((desl + i) / 7), x = M + c * lado + 4, yy = topo + l * alt + 4, w = lado - 8, h = alt - 8;
    if (k.c === "c-folga") nf++;
    g.beginPath(); if (g.roundRect) g.roundRect(x, yy, w, h, 14); else g.rect(x, yy, w, h);
    g.fillStyle = fundo[k.c] || "#fff"; g.fill();
    if (!k.c) { g.strokeStyle = "#d1d5db"; g.lineWidth = 2; g.stroke(); }
    const claro = k.c === "c-folga";
    g.fillStyle = claro ? "#fff" : k.c === "c-fech" || k.c === "c-fora" ? "#9ca3af" : "#1f2937";
    fonte(44, 800); g.fillText(+d.slice(8), x + w / 2, yy + 54);
    const pe = claro ? "FOLGA" : k.c === "c-aus" ? k.txt : k.c === "c-fer" ? "Feriado" : k.t;
    if (pe) { fonte(24, 700); g.fillText(cabe(k.c === "c-fer" && R.dias[d].st[f.id] === "Fechada" ? "Fechada" : pe, w - 8), x + w / 2, yy + 94); }
  });
  g.textAlign = "left"; fonte(32, 700); g.fillStyle = "#1f2937";
  g.fillText(`${nf} ${nf === 1 ? "folga" : "folgas"} no mês`, M, H - 52);
  g.textAlign = "right"; fonte(24, 400); g.fillStyle = "#6b7280"; g.fillText("Trocas só combinadas com a gerência", W - M, H - 52);
  g.textAlign = "left";
}
function enviarCartao() {
  const f = funcPorId(cartaoDe), nome = `Escala ${nomeArquivo(f.nome)} ${mesAtual}.png`;
  document.getElementById("cvCartao").toBlob(async b => {
    const arq = typeof File === "function" ? new File([b], nome, { type: "image/png" }) : null;
    if (arq && matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [arq] })) {
      try { await navigator.share({ files: [arq] }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    baixar(nome, b, "image/png"); aviso("Imagem baixada. É só anexar no WhatsApp.");
  }, "image/png");
}
function textoPessoa(id, y, m) {
  const f = funcPorId(id), porTipo = {};
  for (const d of diasDoMes(y, m)) { const k = casa(f, d); if (k.c === "c-folga" || k.c === "c-aus" || k.q) (porTipo[k.txt] = porTipo[k.txt] || []).push(d); }
  // dias seguidos viram um intervalo: "11/01 a 30/01"
  const juntar = ds => { const r = []; for (const d of ds) { const u = r[r.length - 1]; if (u && add(u[1], 1) === d) u[1] = d; else r.push([d, d]); } return r.map(([a, b]) => a === b ? `${DS[wd(a)]} ${br(a)}` : add(a, 1) === b ? `${DS[wd(a)]} ${br(a)}, ${DS[wd(b)]} ${br(b)}` : `${br(a)} a ${br(b)}`).join(", "); };
  return [`*${f.nome} · ${NOMES_MES[m - 1]} ${y}*`, S.loja.nome, "", ...Object.entries(porTipo).map(([t, ds]) => `${t}: ${juntar(ds)}`), ...(Object.keys(porTipo).length ? [] : ["Sem folgas neste mês."])].join("\n");
}
// cartões de papel: 6 por folha, para recortar
function paginasCartoes(y, m, gente) {
  const mini = f => {
    const ds = diasDoMes(y, m), v = Array(wd(ds[0])).fill("<td></td>").concat(ds.map(d => { const k = casa(f, d); return `<td class="${k.c}"><b>${+d.slice(8)}</b>${k.t ? `<small>${k.t}</small>` : ""}</td>`; }));
    while (v.length % 7) v.push("<td></td>");
    const tr = []; for (let i = 0; i < v.length; i += 7) tr.push(`<tr>${v.slice(i, i + 7).join("")}</tr>`);
    return `<div class="mini"><div class="mini-cab" style="border-color:${f.cor}"><b>${esc(f.nome)}</b><span>${NOMES_MES[m - 1]} ${y}</span></div><table><tr>${DL.map(s => `<th>${s}</th>`).join("")}</tr>${tr.join("")}</table><small>${esc(S.loja.nome)}${f.horario ? " · " + esc(f.horario) : ""}</small></div>`;
  };
  const a = gente.filter(f => ativaNoMes(f, y, m)), r = [];
  for (let i = 0; i < a.length; i += 6) r.push(`<section class="pagina pg-minis">${a.slice(i, i + 6).map(mini).join("")}</section>`);
  return r.join("");
}
