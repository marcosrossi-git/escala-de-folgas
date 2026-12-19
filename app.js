/*
 * Escala de Folgas — interface
 * https://github.com/marcosrossi-git/escala-de-folgas
 * Usa as funções de motor.js (gerarEscala, add, wd, br...). Licença MIT.
 */
"use strict";

// ======================= DADOS PADRÃO =======================
const CORES = ["#0F7B6C", "#C2410C", "#6D28D9", "#1D4ED8", "#BE185D", "#4D7C0F", "#B45309", "#0E7490", "#7C2D12", "#374151"];
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const novaEmpresa0 = nome => ({
  versao: 1,
  loja: { nome, inicio: hoje(), fim: (new Date().getFullYear() + 1) + "-12-31", abre: [true, true, true, true, true, true, false],
          minimo: 2, diasTrabalho: 5, rodizio: 5, feriadoExtra: true, limiteHoras: 44 },
  funcs: [], excecoes: [], trocas: [], dias: [],
});
// Exemplo com nomes fictícios (o mesmo de exemplos/loja-exemplo.json)
const EXEMPLO = {"versao": 1, "loja": {"nome": "Loja exemplo", "inicio": "2027-01-04", "fim": "2027-12-31", "abre": [true, true, true, true, true, true, false], "minimo": 2, "diasTrabalho": 5, "rodizio": 5, "feriadoExtra": true, "limiteHoras": 44}, "funcs": [{"id": "f1", "nome": "Ana", "cor": "#0F7B6C", "horas": 8, "horario": "08h–18h", "seq": 0, "admissao": "", "desligamento": ""}, {"id": "f2", "nome": "Bia", "cor": "#C2410C", "horas": 8, "horario": "08h–17h", "seq": 2, "admissao": "", "desligamento": ""}, {"id": "f3", "nome": "Carla", "cor": "#6D28D9", "horas": 8, "horario": "09h–18h", "seq": 4, "admissao": "", "desligamento": ""}, {"id": "f4", "nome": "Duda", "cor": "#1D4ED8", "horas": 8, "horario": "10h–18h", "seq": 1, "admissao": "", "desligamento": ""}], "excecoes": [{"id": "e1", "func": "f2", "tipo": "ferias", "de": "2027-03-01", "ate": "2027-03-15", "obs": "Férias"}, {"id": "e2", "func": "f3", "tipo": "falta", "de": "2027-02-17", "ate": "2027-02-17", "obs": "Consulta médica"}, {"id": "e3", "func": "f1", "tipo": "folga", "de": "2027-01-22", "ate": "2027-01-22", "obs": "Aniversário"}], "trocas": [{"id": "t1", "semana": "2027-01-11", "a": "f1", "b": "f2", "obs": "Combinado entre elas"}], "dias": [{"data": "2027-01-01", "nome": "Ano Novo", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-02-08", "nome": "Segunda de Carnaval", "tipo": "aberta", "cat": "FACULTATIVO"}, {"data": "2027-02-09", "nome": "Carnaval", "tipo": "aberta", "cat": "FACULTATIVO"}, {"data": "2027-02-10", "nome": "Quarta-feira de Cinzas", "tipo": "aberta", "cat": "FACULTATIVO"}, {"data": "2027-03-26", "nome": "Sexta-feira Santa", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-04-21", "nome": "Dia de Tiradentes", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-05-01", "nome": "Dia Mundial do Trabalho", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-05-27", "nome": "Corpus Christi", "tipo": "aberta", "cat": "FACULTATIVO"}, {"data": "2027-09-07", "nome": "Independência do Brasil", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-10-12", "nome": "Nossa Senhora Aparecida", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-10-15", "nome": "Dia do Professor", "tipo": "aberta", "cat": "FACULTATIVO"}, {"data": "2027-11-02", "nome": "Dia de Finados", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-11-15", "nome": "Proclamação da República", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-11-20", "nome": "Dia Nacional de Zumbi e da Consciência Negra", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-12-25", "nome": "Natal", "tipo": "feriado", "cat": "NACIONAL"}, {"data": "2027-12-31", "nome": "Após o meio-dia, Véspera de Ano Novo", "tipo": "aberta", "cat": "FACULTATIVO"}]};

// ======================= ESTADO =======================
const CHAVE = "escala-de-folgas";
let BD;
let guardaOk = true;
try { BD = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { BD = null; guardaOk = false; }
if (!BD || !BD.empresas) {
  BD = { versao: 1, atual: "emp1", empresas: { emp1: novaEmpresa0("Minha loja") } };
}
let S = BD.empresas[BD.atual] || Object.values(BD.empresas)[0];
let R = null;
let aba = "escala";
let mesAtual;
// visão escolhida na aba Escala ("" = automática: tabela em equipe com mais de 8 pessoas)
let visao = "";
try { visao = localStorage.getItem("escala-visao") || ""; } catch (e) { }
const visaoAtual = () => visao || (S.funcs.length > 8 ? "tabela" : "calendario");
// dados do dia conforme o filtro: o setor escolhido ou a empresa toda
const setorVisto = () => filtro.setor ? R.setores.find(x => x.id === (filtro.setor === "-" ? "" : filtro.setor)) : null;
const infoDia = d => (setorVisto() || R).dias[d];
function setVisao(v) { visao = v; try { localStorage.setItem("escala-visao", v); } catch (e) { } desenhar(); }

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = p => p + Math.random().toString(36).slice(2, 9);
const funcPorId = id => S.funcs.find(f => f.id === id);
const NOMES_MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const TIPOS = { ferias: "Férias", licenca: "Licença / atestado", falta: "Falta", folga: "Folga combinada", trabalho: "Trabalho combinado" };
const TIPOS_DIA = { feriado: "Feriado: fecha", fechada: "Fechado (conta como folga)", aberta: "Abre (só anotação)" };

function salvar() {
  BD.empresas[BD.atual] = S;
  calcular();
  try { localStorage.setItem(CHAVE, JSON.stringify(BD)); guardaOk = true; } catch (e) { guardaOk = false; }
  desenhar();
}
const cacheMotor = new Map();   // só recalcula o setor que mudou
function calcular() { fixarPosicoes(); R = gerarEscala(S, cacheMotor); }
function trocarEmpresa(id) { BD.atual = id; S = BD.empresas[id]; limparFiltro(); marcados.clear(); alvoRegras = ""; mesAtual = mesInicial(); salvar(); }
async function novaEmpresa() {
  const nome = await pedirTexto("Nome da nova empresa:", "Criar");
  if (!nome) return;
  const id = uid("emp");
  const copiar = S.dias.length && await perguntar(`Copiar os feriados cadastrados em "${S.loja.nome}" para a nova empresa?`, "Copiar", "Começar sem feriados");
  BD.empresas[id] = novaEmpresa0(nome);
  if (copiar) BD.empresas[id].dias = JSON.parse(JSON.stringify(S.dias));
  aba = "loja"; trocarEmpresa(id);
}
async function excluirEmpresa() {
  if (Object.keys(BD.empresas).length < 2) { aviso("Essa é a única empresa cadastrada."); return; }
  if (!await perguntar(`Excluir a empresa "${S.loja.nome}" com toda a equipe e lançamentos? Não dá para desfazer (a não ser por um backup).`, "Excluir")) return;
  delete BD.empresas[BD.atual]; trocarEmpresa(Object.keys(BD.empresas)[0]);
}
function carregarExemplo(qual = "loja") {
  const id = uid("emp");
  BD.empresas[id] = EXEMPLOS[qual].fazer();
  aba = "escala"; trocarEmpresa(id); mesAtual = "2027-01"; desenhar();
  aviso("Exemplo carregado como uma empresa nova. Use o seletor no alto para voltar para a sua.");
}
function aviso(msg) {
  const el = document.getElementById("toast");
  el.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => el.innerHTML = "", 3800);
}
function perguntar(msg, sim = "Sim", nao = "Cancelar") {
  return new Promise(ok => {
    const el = document.getElementById("dialogo");
    el.innerHTML = `<div class="fundo"><div class="janela"><p style="font-size:16px;margin:0 0 16px">${esc(msg)}</p>
      <div class="linha" style="justify-content:flex-end"><button class="btn claro" id="dNao">${esc(nao)}</button><button class="btn" id="dSim">${esc(sim)}</button></div></div></div>`;
    document.getElementById("dNao").onclick = () => { el.innerHTML = ""; ok(false); };
    document.getElementById("dSim").onclick = () => { el.innerHTML = ""; ok(true); };
  });
}
function pedirTexto(msg, ok = "OK") {
  return new Promise(res => {
    const el = document.getElementById("dialogo");
    el.innerHTML = `<div class="fundo"><div class="janela"><p style="font-size:16px;margin:0 0 10px">${esc(msg)}</p>
      <input type="text" id="dTx" style="width:100%"><div class="linha" style="justify-content:flex-end;margin-top:14px"><button class="btn claro" id="dNao">Cancelar</button><button class="btn" id="dSim">${esc(ok)}</button></div></div></div>`;
    const inp = document.getElementById("dTx"); inp.focus();
    const fim = v => { el.innerHTML = ""; res(v); };
    document.getElementById("dNao").onclick = () => fim("");
    document.getElementById("dSim").onclick = () => fim(inp.value.trim());
    inp.onkeydown = e => { if (e.key === "Enter") fim(inp.value.trim()); };
  });
}
function baixar(nome, conteudo, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function copiar(texto, msg) {
  try { await navigator.clipboard.writeText(texto); aviso(msg); }
  catch (e) {
    // navegador sem essa permissão: tenta do jeito antigo antes de pedir para copiar à mão
    const t = document.createElement("textarea"); t.value = texto; t.style.cssText = "position:fixed;top:0;opacity:0"; document.body.appendChild(t); t.select();
    let foi = false; try { foi = document.execCommand("copy"); } catch (e2) { } t.remove();
    if (foi) { aviso(msg); return; }
    const el = document.getElementById("dialogo");
    el.innerHTML = `<div class="fundo"><div class="janela"><h2>Copie o texto</h2><p class="ajuda">Toque e segure dentro da caixa, escolha "Selecionar tudo" e depois "Copiar".</p>
      <textarea readonly id="dTxt"></textarea><div class="linha" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="dOk">Fechar</button></div></div></div>`;
    document.getElementById("dTxt").value = texto; document.getElementById("dTxt").select();
    document.getElementById("dOk").onclick = () => el.innerHTML = "";
  }
}
function mesInicial() { const h = hoje().slice(0, 7); return h < S.loja.inicio.slice(0, 7) ? S.loja.inicio.slice(0, 7) : h > S.loja.fim.slice(0, 7) ? S.loja.inicio.slice(0, 7) : h; }

// ======================= CALENDÁRIO =======================
function chip(f, txt, cheio) {
  return cheio
    ? `<div class="chip" style="background:${f.cor}"><span class="lbl">${txt} </span><b>${esc(f.nome)}</b></div>`
    : `<div class="chip out" style="color:${f.cor};border-color:${f.cor}"><span class="lbl">${txt} </span><b>${esc(f.nome)}</b></div>`;
}

function celula(d, mes, tela, gente) {
  if (+d.slice(5, 7) !== mes) return '<td class="vazio"></td>';
  const info = infoDia(d), cls = [], corpo = [], LV = (setorVisto() || { loja: S.loja }).loja;
  const clic = tela ? ` class="__CLS__ clic" onclick="abrirDia('${d}')"` : ` class="__CLS__"`;
  if (!info) {
    cls.push(LV.abre[wd(d)] ? "antes" : "fechado");
    if (!LV.abre[wd(d)]) corpo.push('<div class="tag">Fechado</div>');
    for (const f of gente) {
      const e = S.excecoes.find(e => e.func === f.id && e.de <= d && d <= (e.ate || e.de) && (e.tipo === "ferias" || e.tipo === "licenca"));
      if (e && LV.abre[wd(d)]) corpo.push(chip(f, TIPOS[e.tipo].split(" ")[0] + ":", false));
    }
  } else if (info.loja === "Fechada regular") {
    cls.push("fechado"); corpo.push('<div class="tag">Fechado</div>');
  } else if (info.loja === "Feriado" || info.loja === "Fechada") {
    cls.push("feriado"); corpo.push(`<div class="tag fer">${esc(info.nome || "Loja fechada")}</div>`);
  } else {
    const fora = gente.filter(f => ["Folga", "Férias", "Licença", "Falta"].includes(info.st[f.id]));
    if (fora.length > 7) {                              // muita gente: só os nomes, um ao lado do outro
      const ff = fora.filter(f => info.st[f.id] === "Folga"), aus = fora.filter(f => info.st[f.id] !== "Folga");
      if (ff.length) corpo.push(`<div class="muitos"><b>${ff.length} de folga</b> ${ff.map(f => esc(nomeCurto(f.nome))).join(", ")}</div>`);
      if (aus.length) corpo.push(`<div class="muitos aus"><b>${aus.length} ${aus.length === 1 ? "ausente" : "ausentes"}</b> ${aus.map(f => esc(nomeCurto(f.nome))).join(", ")}</div>`);
    } else for (const f of fora) {
      const x = info.st[f.id];
      if (x === "Folga") corpo.push(chip(f, info.troca && info.troca.includes(f.id) ? "⇄ Folga (troca):" : "Folga:", true));
      else if (x === "Férias" || x === "Licença" || x === "Falta") corpo.push(chip(f, x + ":", false));
    }
    if (info.nome) corpo.push(`<div class="nota">${esc(info.nome)}</div>`);
    if (info.n < info.min) { cls.push("falta-gente"); corpo.push(`<div class="alerta">⚠ só ${info.n} trabalhando</div>`); }
    else if (info.faltam.length) { cls.push("falta-gente"); corpo.push(`<div class="alerta">⚠ falta ${esc(info.faltam.map(q => q.nome).join("; "))}</div>`); }
  }
  if (d === S.loja.inicio) corpo.unshift('<div class="inicio">Início da escala</div>');
  return `<td${clic.replace("__CLS__", cls.join(" "))}><div class="num">${+d.slice(8)}</div>${corpo.join("")}</td>`;
}

const nomeCurto = n => { const p = n.split(" "); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : n; };
function paginaMes(ano, mes, tela, gente = S.funcs) {
  const L = (setorVisto() || R.setores[0] || { loja: S.loja }).loja, varios = temSetores() && !setorVisto(), nomeSetor = setorVisto() && setorVisto().nome;
  let d = `${ano}-${String(mes).padStart(2, "0")}-01`;
  d = add(d, -wd(d));
  const linhas = [];
  do {
    linhas.push("<tr>" + [0, 1, 2, 3, 4, 5, 6].map(i => celula(add(d, i), mes, tela, gente)).join("") + "</tr>");
    d = add(d, 7);
  } while (+d.slice(5, 7) === mes && +d.slice(0, 4) === ano);
  let nota = "";
  if (S.loja.inicio.slice(0, 7) === `${ano}-${String(mes).padStart(2, "0")}` && S.loja.inicio.slice(8) !== "01")
    nota = `<p class="nota-mes">A escala começa em <b>${br(S.loja.inicio)}</b>. Antes disso vale a escala anterior.</p>`;
  return `<section class="pagina">
  <header>
    <div><div class="sub">Escala de folgas · ${esc(S.loja.nome)}${nomeSetor ? " · " + esc(nomeSetor) : ""}</div><h3>${NOMES_MES[mes - 1]} <span>${ano}</span></h3></div>
    <div class="legenda">${(gente.length > 12 ? [] : gente).filter(f => ativaNoMes(f, ano, mes)).map(f => `<span><i style="background:${f.cor}"></i>${esc(f.nome)}</span>`).join("")}</div>
  </header>${nota}
  <table class="cal"><thead><tr>${DIAS_SEM.map(s => `<th>${s.slice(0, 3)}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table>
  <footer>
    <span>${varios ? "" : regraEscrita(L)} Trocas de folga só combinadas com a gerência.</span>
    <span class="key"><em class="k1">Folga</em><em class="k2">Férias / falta</em><em class="k3">Feriado / fechado</em></span>
  </footer>
</section>`;
}

function regraEscrita(L) {
  const p = n => `${n} ${n == 1 ? "pessoa" : "pessoas"}`, dif = (L.minimoDia || []).map((v, i) => v !== null && v !== undefined && v !== "" && +v !== +L.minimo && L.abre[i] ? `${DIAS_SEM[i].toLowerCase()}: ${v}` : "").filter(Boolean);
  return [+L.minimo ? `<b>Regra:</b> nunca menos de ${p(L.minimo)}${dif.length ? ` (${dif.join(", ")})` : ""}.` : "",
    (!L.metodo || L.metodo === "auto" || L.metodo === "sequencia") && +L.rodizio >= 0 && L.abre[+L.rodizio] ? `A folga de ${DIAS_SEM[+L.rodizio].toLowerCase()} é em rodízio.` : "",
    L.metodo !== "ciclo" && L.diasFolga && L.diasFolga.some((v, i) => !v && L.abre[i]) ? `Folgas ${L.diasFolga.map((v, i) => v && L.abre[i] ? DIAS_SEM[i].toLowerCase() : "").filter(Boolean).join(" / ")}, em revezamento.` : ""].filter(Boolean).join(" ");
}

function ativaNoMes(f, ano, mes) {
  const ini = `${ano}-${String(mes).padStart(2, "0")}-01`, fim = `${ano}-${String(mes).padStart(2, "0")}-31`;
  return (!f.admissao || f.admissao <= fim) && (!f.desligamento || f.desligamento >= ini);
}

function mesesEntre(a, b) {
  const r = []; let [y, m] = a.split("-").map(Number); const [y2, m2] = b.split("-").map(Number);
  while (y < y2 || (y === y2 && m <= m2)) { r.push([y, m]); m++; if (m > 12) { m = 1; y++; } }
  return r;
}

function imprimir() {
  const de = document.getElementById("impDe").value, ate = document.getElementById("impAte").value;
  if (!de || !ate || de > ate) { aviso("Escolha os meses de início e fim."); return; }
  const gente = filtrados(); if (!gente.length) { aviso("Ninguém com esse filtro."); return; }
  const como = document.getElementById("impComo").value, pagina = { calendario: (y, m) => paginaMes(y, m, false, gente), tabela: (y, m) => paginasTabela(y, m, gente), cartoes: (y, m) => paginasCartoes(y, m, gente) }[como];
  document.getElementById("impressao").innerHTML = mesesEntre(de, ate).map(([y, m]) => pagina(y, m)).join("");
  window.print();
}
window.addEventListener("afterprint", () => document.getElementById("impressao").innerHTML = "");

function textoMes(y, m) {
  const mm = String(m).padStart(2, "0");
  const gente = filtrados(), linhas = [`*Escala de folgas · ${S.loja.nome}${setorVisto() ? " · " + setorVisto().nome : ""}*`, `*${NOMES_MES[m - 1]} ${y}*`, ""];
  for (const d of Object.keys(R.dias).sort()) {
    if (!d.startsWith(`${y}-${mm}`)) continue;
    const x = infoDia(d), it = [];
    if (x.loja === "Feriado" || x.loja === "Fechada") it.push(`${x.nome || "Fechado"} (fechado)`);
    else if (x.loja === "Aberta") for (const f of gente) { const s = x.st[f.id]; if (["Folga", "Férias", "Licença", "Falta"].includes(s)) it.push(`${s} ${f.nome}`); }
    if (it.length) linhas.push(`${DS[wd(d)]} ${br(d)}: ${it.join(" · ")}`);
  }
  const L = (setorVisto() || { loja: S.loja }).loja, fecha = DIAS_SEM.filter((s, i) => !L.abre[i]).map(s => s.toLowerCase());
  const fim = [fecha.length && (!temSetores() || setorVisto()) ? `Fechado: ${fecha.join(", ")}.` : "", +L.minimo && !temSetores() ? `Mínimo de ${L.minimo} ${L.minimo == 1 ? "pessoa" : "pessoas"} por dia.` : ""].filter(Boolean).join(" ");
  if (fim) linhas.push("", fim);
  return linhas.join("\n");
}
function agendaMes(y, m) {
  const mm = String(m).padStart(2, "0"), itens = [];
  for (const d of Object.keys(R.dias).sort()) {
    if (!d.startsWith(`${y}-${mm}`)) continue;
    const x = infoDia(d), c = [];
    if (x.loja === "Feriado" || x.loja === "Fechada") c.push(`<div class="tag fer">${esc(x.nome || "Fechado")} · fechado</div>`);
    else if (x.loja === "Aberta") {
      for (const f of filtrados()) {
        const s = x.st[f.id];
        if (s === "Folga") c.push(chip(f, x.troca && x.troca.includes(f.id) ? "⇄ Folga (troca):" : "Folga:", true));
        else if (s === "Férias" || s === "Licença" || s === "Falta") c.push(chip(f, s + ":", false));
      }
      if (x.n < x.min) c.push(`<div class="alerta">⚠ só ${x.n} trabalhando</div>`);
    }
    if (c.length) itens.push(`<li onclick="abrirDia('${d}')"><div class="dia">${+d.slice(8)}<small>${DS[wd(d)]}</small></div><div class="itens">${c.join("")}</div></li>`);
  }
  return itens.length ? `<ul class="agenda">${itens.join("")}</ul>` : "<p class='ajuda'>Nada neste mês.</p>";
}

// ======================= ABAS =======================
const ABAS = { painel: "Painel", escala: "Escala", funcs: "Equipe", excecoes: "Férias, faltas e trocas", loja: "Regras e feriados", backup: "Backup" };

function rotular() {
  for (const tb of document.querySelectorAll("table.lista")) {
    const cab = tb.rows[0]; if (!cab || !cab.querySelector("th")) continue;
    for (const tr of [...tb.rows].slice(1)) { let i = 0; for (const td of tr.cells) { if (!td.dataset.l && cab.cells[i] && td.colSpan === 1) td.dataset.l = cab.cells[i].textContent.trim(); i += td.colSpan; } }
  }
}
function desenhar() {
  if (CONSULTA) { desenharConsulta(); return; }
  setTimeout(rotular, 0);
  document.getElementById("empresas").innerHTML = `<select aria-label="Empresa" onchange="trocarEmpresa(this.value)">${Object.entries(BD.empresas).map(([id, e]) => `<option value="${id}" ${id === BD.atual ? "selected" : ""}>${esc(e.loja.nome)}</option>`).join("")}</select>
    <button class="btn claro mini" onclick="novaEmpresa()">+ Empresa</button>`;
  document.getElementById("abas").innerHTML = Object.entries(ABAS).map(([k, v]) =>
    `<button class="${k === aba ? "on" : ""}" onclick="irPara('${k}')">${v}</button>`).join("");
  const tab = document.querySelector("#abas .on"), faixa = document.getElementById("abas");
  if (tab && faixa.scrollWidth > faixa.clientWidth) faixa.scrollLeft = tab.offsetLeft - faixa.offsetLeft - 40;      // no celular, deixa a aba atual à vista
  document.getElementById("conteudo").innerHTML = ({ painel: telaPainel, escala: telaEscala, funcs: telaFuncs, excecoes: telaExcecoes, loja: telaLoja, backup: telaBackup })[aba]();
}

const NOME_ALERTA = { minimo: "Dias com menos gente que o mínimo", cobertura: "Falta gente em algum cargo ou turno", folga: "Folgas que não couberam", domingo: "Domingo de folga não cumprido", seguidos: "Mais de 6 dias seguidos de trabalho", descanso: "Menos de 11 horas de descanso", dias: "Dias de trabalho acima do combinado", horas: "Horas acima do limite", troca: "Trocas com problema", regra: "Regras para corrigir", obs: "Observações" };
// alertas agrupados por tipo: o título diz quantos são, e cada linha leva ao dia
function painelAlertas() {
  const v = setorVisto(), meus = R.alertas.filter(a => !v || a.setor === v.id), erros = meus.filter(a => a.nivel === "erro"), infos = meus.filter(a => a.nivel === "info");
  const grupos = l => { const g = {}; for (const a of l) (g[a.tipo] = g[a.tipo] || []).push(a); return Object.entries(g); };
  const linha = a => `<li>${a.data && R.dias[a.data] ? `<button class="link" onclick="irAoDia('${a.data}')">${esc(a.msg)}</button>` : esc(a.msg)}</li>`;
  const bloco = (l, aberto) => grupos(l).map(([t, x]) => `<details ${aberto && x.length <= 6 ? "open" : ""}><summary><b>${NOME_ALERTA[t] || t}</b> (${x.length})</summary><ul>${x.slice(0, 60).map(linha).join("")}${x.length > 60 ? `<li>e mais ${x.length - 60}</li>` : ""}</ul></details>`).join("");
  return (erros.length ? `<div class="aviso-erro"><b>⚠ ${erros.length} ${erros.length === 1 ? "problema" : "problemas"} na escala${v ? ` de ${esc(v.nome)}` : ""}</b>${bloco(erros, true)}</div>`
    : `<div class="aviso-ok">✔ Escala conferida: há gente suficiente todos os dias, e as folgas, as horas e os descansos estão dentro das regras.</div>`)
    + (infos.length ? `<div class="aviso-info">${bloco(infos, true)}</div>` : "");
}
function irAoDia(d) { mesAtual = d.slice(0, 7); desenhar(); abrirDia(d); }

function boasVindas() {
  return `<div class="card"><h2>Bem-vindo! Comece por aqui</h2>
    <p class="ajuda">Este programa monta a escala de folgas da sua equipe e confere se sempre há gente suficiente. Serve para uma loja de 3 pessoas ou para uma empresa com vários setores. Tudo fica guardado só neste aparelho.</p>
    <ol style="line-height:1.9;margin:0;padding-left:22px">
      <li><b>Regras e feriados:</b> período da escala, dias em que abre e mínimo de pessoas. Empresa grande? Crie os setores e os turnos.</li>
      <li><b>Equipe:</b> cadastre as pessoas uma a uma ou cole a lista do Excel.</li>
      <li><b>Férias, faltas e trocas:</b> lance o que já está combinado.</li>
      <li><b>Escala:</b> confira, ajuste, imprima ou mande no WhatsApp.</li>
      <li><b>Backup:</b> de vez em quando, salve um backup.</li>
    </ol>
    <div class="linha" style="margin-top:14px"><button class="btn" onclick="irPara('loja')">Começar: regras da empresa →</button></div></div>
  <div class="card"><h2>Ou veja um exemplo pronto</h2><p class="ajuda">Abre como uma empresa separada, com nomes inventados. Dá para mexer à vontade.</p>
    <div class="exemplos">${Object.entries(EXEMPLOS).map(([k, e]) => `<button onclick="carregarExemplo('${k}')"><b>${e.nome}</b><span>${e.desc}</span></button>`).join("")}</div></div>`;
}
function telaEscala() {
  if (!S.funcs.length) return boasVindas();
  const [y, m] = mesAtual.split("-").map(Number), mesStr = mesAtual, v = visaoAtual(), gente = filtrados(), pequena = S.funcs.length <= 8;
  const meses = mesesEntre(S.loja.inicio.slice(0, 7), S.loja.fim.slice(0, 7)).map(([a, b]) => [`${a}-${String(b).padStart(2, "0")}`, `${NOMES_MES[b - 1]} ${a}`]);
  const semanasMes = R.semanas.filter(s => s.seg.slice(0, 7) === mesStr || s.fim.slice(0, 7) === mesStr);
  const LV = (setorVisto() || R.setores[0]).loja, seq = (setorVisto() || R.setores[0]).metodo === "sequencia", rd = seq && (!temSetores() || setorVisto()) ? +LV.rodizio : -1, dom = R.setores.some(s => s.loja.abre[6]), sab = R.setores.some(s => s.loja.abre[5]);
  const tabSem = `<table class="lista"><tr><th>Semana</th>${rd >= 0 ? `<th>Folga no ${DS[rd]}</th>` : ""}${gente.map(f => `<th><span class="bola" style="background:${f.cor}"></span>${esc(f.nome)}</th>`).join("")}</tr>
    ${semanasMes.map(s => `<tr><td>${br(s.seg)} a ${br(s.fim)}</td>${rd >= 0 ? `<td>${s.rodizio.map(id => esc(funcPorId(id).nome)).join(", ") || "—"}</td>` : ""}
      ${gente.map(f => `<td>${s.folga[f.id].length ? s.folga[f.id].map(d => DS[wd(d)] + " " + br(d)).join(", ") : "—"} <span class="fraco">· ${s.trab[f.id]} dias / ${+(s.trab[f.id] * (+f.horas || 0)).toFixed(1)}h</span></td>`).join("")}</tr>`).join("")}</table>`;
  const tabStats = `<table class="lista"><tr><th>Colaborador(a)</th>${temSetores() ? "<th>Setor</th>" : ""}${pequena ? "<th>Horário</th>" : ""}<th>Dias trabalhados</th><th>Folgas</th>${sab ? "<th>Sábados de folga</th>" : ""}${dom ? "<th>Domingos de folga</th>" : ""}${rd >= 0 && pequena ? `<th>Super folgas (${DS[rd]} + próximo dia)</th>` : ""}</tr>
    ${gente.map(f => { const s = R.stats[f.id] || {}; return `<tr><td><span class="bola" style="background:${f.cor}"></span><b>${esc(f.nome)}</b></td>${temSetores() ? `<td>${esc((setorDe(f) || { nome: "Sem setor" }).nome)}</td>` : ""}${pequena ? `<td>${esc(f.horario || "")}</td>` : ""}<td>${s.trab}</td><td>${s.folgas}</td>${sab ? `<td>${s.sabados}</td>` : ""}${dom ? `<td>${s.domingos}</td>` : ""}${rd >= 0 && pequena ? `<td>${s.superFolga}${s.superDatas && s.superDatas.length ? ` <span class="fraco">(${s.superDatas.map(br).join(", ")})</span>` : ""}</td>` : ""}</tr>`; }).join("")}</table>`;
  return `
  ${guardaOk ? "" : `<div class="card"><div class="aviso-erro"><b>Atenção:</b> este navegador não está guardando os dados. O que for lançado some ao fechar a página. Use a aba Backup para salvar.</div></div>`}
  <div class="card">
    <div class="linha" style="justify-content:space-between">
      <div class="nav"><button class="btn claro" aria-label="Mês anterior" onclick="mudaMes(-1)">◀</button><div class="mes">${NOMES_MES[m - 1]} ${y}</div><button class="btn claro" aria-label="Próximo mês" onclick="mudaMes(1)">▶</button></div>
      <div class="seg-visao" role="group" aria-label="Como ver a escala">${[["calendario", "Calendário"], ["tabela", "Tabela"]].map(([k, n]) => `<button class="${v === k ? "on" : ""}" onclick="setVisao('${k}')">${n}</button>`).join("")}</div>
      <button class="btn claro" onclick="copiar(textoMes(${y}, ${m}), 'Escala do mês copiada. Agora é só colar no WhatsApp.')">📋 Copiar para o WhatsApp</button>
      <button class="btn claro" onclick="abrirLink()">🔗 Link para a equipe</button>
    </div>
    ${barraFiltro()}
    ${v === "tabela" ? `<div class="rola">${tabelaMes(y, m, gente.filter(f => ativaNoMes(f, y, m)), true)}</div>${legendaTabela()}` : paginaMes(y, m, true, gente)}
    <p class="ajuda" style="margin:10px 0">Toque em um dia para lançar folga, falta, férias ou feriado. A escala é recalculada na hora.${v === "tabela" ? " Toque num nome para abrir o cartão da pessoa." : ""}</p>
    <div class="linha" style="margin:0">Imprimir <select id="impComo">${opcoes([["calendario", "calendário"], ["tabela", "tabela (mural)"], ["cartoes", "cartões individuais"]], v)}</select> de <select id="impDe">${opcoes(meses, mesStr)}</select> até <select id="impAte">${opcoes(meses, mesStr)}</select>
      <button class="btn" onclick="imprimir()">🖨 Imprimir / PDF</button>${filtrando() ? `<span class="fraco">só o que está no filtro (${gente.length} pessoas)</span>` : ""}</div>
  </div>
  <div class="card">${painelAlertas()}${faixaFechada()}</div>
  ${v === "tabela" || !pequena ? "" : `<div class="card"><h2>Lista do mês</h2>${agendaMes(y, m)}</div>`}
  ${pequena ? `<div class="card"><h2>Semanas deste mês</h2>${tabSem}</div>` : ""}
  <div class="card"><h2>Resumo do período (${brAno(S.loja.inicio)} a ${brAno(S.loja.fim)})</h2>${tabStats}</div>`;
}

function mudaMes(n) {
  let [y, m] = mesAtual.split("-").map(Number);
  m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
  mesAtual = `${y}-${String(m).padStart(2, "0")}`; desenhar();
}

// ----- janela do dia -----
function abrirDia(d) {
  const info = R.dias[d];
  const doDia = S.excecoes.filter(e => e.de <= d && d <= (e.ate || e.de));
  const dl = S.dias.filter(x => x.data === d);
  const naVista = filtrados();
  // muita gente: agrupa por situação; pouca gente: uma linha por pessoa
  const grupos = {}; if (info) for (const f of naVista) { const q = turnoPor(info.turno[f.id]), s = info.st[f.id], k = s === "Trabalha" ? (q ? `Trabalhando · ${q.nome}` : "Trabalhando") : s; if (k !== "—") (grupos[k] = grupos[k] || []).push(f); }
  const ordem = Object.keys(grupos).sort((a, b) => b.startsWith("Trab") - a.startsWith("Trab") || listaTurnos().findIndex(q => a.endsWith(q.nome)) - listaTurnos().findIndex(q => b.endsWith(q.nome)));
  const falt = info ? (setorVisto() ? setorVisto().dias[d].faltam : info.faltam) : [];
  const situ = !info ? "<i>Fora do período da escala.</i>" : (falt.length ? `<div class="aviso-erro" style="margin-bottom:10px">${falt.map(q => `⚠ ${esc(q.setor ? q.setor + ": " : "")}${esc(q.nome)} com ${q.n} de ${q.min}`).join("<br>")}</div>` : "") + (naVista.length <= 8 ? naVista.map(f => `<div><span class="bola" style="background:${f.cor}"></span><b>${esc(f.nome)}</b>: ${esc(info.st[f.id])}${turnoPor(info.turno[f.id]) ? " · " + esc(turnoPor(info.turno[f.id]).nome) : ""}</div>`).join("")
    : ordem.map(k => `<details class="situ" ${k.startsWith("Trab") ? "" : "open"}><summary><b>${esc(k)}</b> (${grupos[k].length})</summary>${[...new Set(grupos[k].map(f => f.cargo || ""))].map(c => `<p>${c ? `<b>${esc(c)}:</b> ` : ""}${grupos[k].filter(f => (f.cargo || "") === c).map(f => esc(f.nome)).join(", ")}</p>`).join("")}</details>`).join(""));
  document.getElementById("modal").innerHTML = `<div class="fundo" onclick="if(event.target===this)fecharModal()"><div class="janela">
    <h2>${DIAS_SEM[wd(d)]}, ${brAno(d)}</h2>
    ${situ}
    ${doDia.length ? `<h4>Lançamentos neste dia</h4>${doDia.map(e => `<div class="linha"><span class="bola" style="background:${(funcPorId(e.func) || {}).cor}"></span>${esc((funcPorId(e.func) || {}).nome)}: ${TIPOS[e.tipo]} ${e.ate && e.ate !== e.de ? `(${br(e.de)} a ${br(e.ate)})` : ""} ${e.obs ? "· " + esc(e.obs) : ""} <button class="btn perigo mini" onclick="removerExc('${e.id}');abrirDia('${d}')">Remover</button></div>`).join("")}` : ""}
    <h4>Lançar para um colaborador</h4>
    <div class="linha"><select id="mF">${opcoesPessoas("", naVista)}</select>
      <select id="mT">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
    <div class="linha">de ${brAno(d)} até <input type="date" id="mA" value="${d}"> <input type="text" id="mO" placeholder="Observação (opcional)" style="flex:1"></div>
    <div class="linha"><button class="btn" onclick="addExc('${d}', mF.value, mT.value, mA.value, mO.value);abrirDia('${d}')">Lançar</button></div>
    ${S.funcs.length > 1 ? `<h4>Trocar folga nesta semana</h4>
    <div class="linha"><select id="mTa">${opcoesPessoas("", naVista)}</select> troca a folga com
      <select id="mTb">${opcoesPessoas((naVista[1] || {}).id, naVista)}</select>
      <button class="btn" onclick="addTroca('${d}', mTa.value, mTb.value, '');abrirDia('${d}')">⇄ Trocar</button></div>` : ""}
    <h4>${temSetores() ? "Empresa" : "Funcionamento"} neste dia</h4>
    <div class="linha"><select id="mL"><option value="">Normal</option>${Object.entries(TIPOS_DIA).map(([k, v]) => `<option value="${k}" ${dl[0] && dl[0].tipo === k ? "selected" : ""}>${v}</option>`).join("")}</select>
      <input type="text" id="mN" placeholder="Nome (ex.: Feriado municipal)" value="${esc(dl[0] ? dl[0].nome : "")}" style="flex:1">
      <button class="btn" onclick="setDiaLoja('${d}', mL.value, mN.value);abrirDia('${d}')">Salvar</button></div>
    <div class="linha" style="justify-content:flex-end;margin-top:14px"><button class="btn claro" onclick="fecharModal()">Fechar</button></div>
  </div></div>`;
}
function fecharModal() { document.getElementById("modal").innerHTML = ""; }
function addExc(de, func, tipo, ate, obs) {
  if (!ate || ate < de) ate = de;
  S.excecoes.push({ id: uid("e"), func, tipo, de, ate, obs: obs || "" }); salvar();
}
function removerExc(id) { desfolgarGravado(S.excecoes.find(e => e.id === id)); S.excecoes = S.excecoes.filter(e => e.id !== id); salvar(); }
function setDiaLoja(d, tipo, nome) {
  S.dias = S.dias.filter(x => x.data !== d);
  if (tipo) S.dias.push({ data: d, nome: nome || (tipo === "fechada" ? "Fechado" : tipo === "feriado" ? "Feriado" : ""), tipo, cat: "", origem: "manual" });
  S.dias.sort((a, b) => a.data.localeCompare(b.data)); salvar();
}

// ----- calendário do celular -----
function exportarIcsFunc(id) {
  const f = funcPorId(id);
  const datas = Object.keys(R.dias).filter(d => R.dias[d].st[id] === "Folga").sort();
  if (!datas.length) { aviso("Nenhuma folga no período da escala."); return; }
  const z = d => d.replace(/-/g, "");
  const ev = datas.map(d => ["BEGIN:VEVENT", `UID:folga-${id}-${z(d)}@escala-de-folgas`, `DTSTAMP:${z(hoje())}T000000Z`,
    `DTSTART;VALUE=DATE:${z(d)}`, `DTEND;VALUE=DATE:${z(add(d, 1))}`, `SUMMARY:Folga (${S.loja.nome})`, "TRANSP:TRANSPARENT", "END:VEVENT"].join("\r\n"));
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Escala de Folgas//PT-BR", "CALSCALE:GREGORIAN", `X-WR-CALNAME:Folgas ${f.nome}`, ...ev, "END:VCALENDAR"].join("\r\n");
  baixar(`Folgas ${f.nome.replace(/[\\/:*?"<>|]/g, "")}.ics`, ics, "text/calendar;charset=utf-8");
  aviso(`${datas.length} folgas de ${f.nome} exportadas. Abra o arquivo no celular para adicionar ao calendário.`);
}
// ----- exceções -----
function telaExcecoes() {
  const lista = S.excecoes.slice().sort((a, b) => a.de.localeCompare(b.de));
  const cor = { ferias: "#dbeafe", licenca: "#e0e7ff", falta: "#fee2e2", folga: "#dcfce7", trabalho: "#fef3c7" };
  return `<div class="card"><h2>Férias, faltas e folgas combinadas</h2>
  <p class="ajuda"><b>Férias</b> e <b>Licença/atestado</b>: a pessoa fica fora da escala. Se voltar no meio da semana, ainda ganha a folga dessa semana.<br>
  <b>Falta</b>: ela não trabalha, mas continua tendo a folga da semana em outro dia.<br>
  <b>Folga combinada</b>: fixa a folga num dia (ex.: troca de folga, pedido da contabilidade). Conta como a folga da semana. Se cair no dia de rodízio, ela usa a vez de quem seria, e essa pessoa fica com a próxima vez dela.<br>
  <b>Trabalho combinado</b>: garante que a pessoa trabalha naquele dia. A folga dela vai para outro dia da semana (no ciclo contínuo, é um plantão a mais).</p>
  ${S.funcs.length ? "" : '<p class="aviso-erro">Cadastre a equipe primeiro (aba Equipe).</p>'}
  <div class="linha"><select id="eF">${opcoesPessoas()}</select>
    <select id="eT">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
    de <input type="date" id="eDe"> até <input type="date" id="eAte"> <input type="text" id="eO" placeholder="Observação">
    <button class="btn" onclick="if(!eDe.value){aviso('Informe a data inicial.');return;} addExc(eDe.value, eF.value, eT.value, eAte.value, eO.value)">+ Lançar</button></div>
  <table class="lista"><tr><th>Colaborador(a)</th><th>Tipo</th><th>De</th><th>Até</th><th>Observação</th><th></th></tr>
  ${lista.map(e => { const f = funcPorId(e.func) || { nome: "?", cor: "#999" }; return `<tr><td><span class="bola" style="background:${f.cor}"></span>${esc(f.nome)}</td>
    <td><span class="tag-tipo" style="background:${cor[e.tipo]}">${TIPOS[e.tipo]}</span></td><td>${brAno(e.de)}</td><td>${brAno(e.ate || e.de)}</td><td>${esc(e.obs)}</td>
    <td><button class="btn perigo mini" onclick="removerExc('${e.id}')">Remover</button></td></tr>`; }).join("") || `<tr><td colspan="6"><i>Nenhum lançamento.</i></td></tr>`}
  </table></div>
  <div class="card"><h2>⇄ Trocas de folga</h2>
  <p class="ajuda">Duas pessoas trocam a folga entre si numa semana: cada uma fica com o dia de folga da outra. Só essa semana muda, e a sequência das semanas seguintes continua igual. Escolha qualquer dia da semana da troca.</p>
  <div class="linha">Semana do dia <input type="date" id="tS"> <select id="tA">${opcoesPessoas()}</select> troca com
    <select id="tB">${opcoesPessoas((S.funcs[1] || {}).id)}</select>
    <input type="text" id="tO" placeholder="Observação"> <button class="btn" onclick="addTroca(tS.value, tA.value, tB.value, tO.value)">⇄ Trocar</button></div>
  <table class="lista"><tr><th>Semana</th><th>Troca</th><th>Como ficou</th><th>Observação</th><th></th></tr>
  ${(S.trocas || []).slice().sort((a, b) => a.semana.localeCompare(b.semana)).map(t => {
    const A = funcPorId(t.a) || { nome: "?", cor: "#999" }, B = funcPorId(t.b) || { nome: "?", cor: "#999" };
    const s = R.semanas.find(x => x.seg === t.semana);
    const como = s ? [A, B].map(P => `${esc(P.nome)}: ${(s.folga[P.id] || []).map(d => DS[wd(d)] + " " + br(d)).join(", ") || "sem folga"}`).join(" · ") : "fora do período";
    return `<tr><td>${br(t.semana)} a ${br(add(t.semana, 6))}</td><td><span class="bola" style="background:${A.cor}"></span>${esc(A.nome)} ⇄ <span class="bola" style="background:${B.cor}"></span>${esc(B.nome)}</td>
      <td>${como}</td><td>${esc(t.obs)}</td><td><button class="btn perigo mini" onclick="removerTroca('${t.id}')">Desfazer</button></td></tr>`; }).join("") || `<tr><td colspan="5"><i>Nenhuma troca.</i></td></tr>`}
  </table></div>`;
}
function addTroca(d, a, b, obs) {
  if (!d) { aviso("Escolha um dia da semana da troca."); return; }
  if (a === b) { aviso("Escolha duas pessoas diferentes."); return; }
  if (setorDe(funcPorId(a)) !== setorDe(funcPorId(b))) { aviso("A troca precisa ser entre pessoas do mesmo setor."); return; }
  const semana = add(d, -wd(d));
  (S.trocas || []).filter(t => t.semana === semana && [t.a, t.b].sort().join() === [a, b].sort().join()).forEach(destrocarGravado);
  S.trocas = (S.trocas || []).filter(t => !(t.semana === semana && [t.a, t.b].sort().join() === [a, b].sort().join()));
  S.trocas.push({ id: uid("t"), semana, a, b, obs: obs || "" }); salvar();
}
function removerTroca(id) { destrocarGravado(S.trocas.find(t => t.id === id)); S.trocas = (S.trocas || []).filter(t => t.id !== id); salvar(); }

// ----- feriados -----
async function buscarNacionais(ano) {
  if (!ano) return;
  let lista;
  try {
    const r = await fetch(`https://brasilapi.com.br/api/feriados/v1/${ano}`);
    if (!r.ok) throw 0;
    lista = await r.json();
  } catch (e) { aviso("Não consegui buscar os feriados agora (sem internet?). Tente de novo ou importe um arquivo .ics."); return; }
  let n = 0;
  for (const x of lista) {
    if (S.dias.some(y => y.data === x.date)) continue;
    if (wd(x.date) === 6 && /páscoa/i.test(x.name)) continue;
    const facult = /carnaval|corpus christi/i.test(x.name);
    S.dias.push({ data: x.date, nome: x.name, tipo: facult ? "aberta" : "feriado", cat: facult ? "FACULTATIVO" : "NACIONAL", origem: "BrasilAPI" });
    n++;
  }
  S.dias.sort((a, b) => a.data.localeCompare(b.data)); salvar();
  aviso(n ? `${n} feriado(s) nacional(is) de ${ano} adicionados.` : `Os feriados nacionais de ${ano} já estavam cadastrados.`);
}
async function importarIcs(files) {
  let n = 0;
  for (const file of files) {
    const buf = await file.arrayBuffer();
    let txt = new TextDecoder("utf-8").decode(buf);
    if (txt.includes("\uFFFD")) txt = new TextDecoder("windows-1252").decode(buf);
    txt = txt.replace(/\r?\n[ \t]/g, "");
    const novos = {};
    for (const ev of txt.split("BEGIN:VEVENT").slice(1)) {
      const campo = k => { const m = ev.match(new RegExp("^" + k + "[^:\\n]*:(.*)$", "m")); return m ? m[1].trim() : ""; };
      const ds = campo("DTSTART").match(/(\d{4})(\d{2})(\d{2})/);
      if (!ds) continue;
      const data = `${ds[1]}-${ds[2]}-${ds[3]}`;
      const nome = campo("SUMMARY").replace(/\\,/g, ",").replace(/\\;/g, ";") || "Feriado";
      const desc = (campo("DESCRIPTION") + " " + campo("CATEGORIES")).toUpperCase();
      const cat = (desc.match(/(NACIONAL|ESTADUAL|MUNICIPAL|FACULTATIVO)/g) || []).pop() || "";
      const tipo = cat === "FACULTATIVO" || /FACULTATIVO/.test(desc) && !/NACIONAL|ESTADUAL|MUNICIPAL/.test(cat) ? "aberta" : "feriado";
      const c = novos[data];
      if (!c) novos[data] = { data, nome, tipo, cat, origem: "arquivo" };
      else { if (tipo === "feriado") c.tipo = "feriado"; if (cat && !c.cat.includes(cat)) c.cat += (c.cat ? " / " : "") + cat; }
    }
    for (const x of Object.values(novos)) if (!S.dias.some(y => y.data === x.data)) { S.dias.push(x); n++; }
  }
  S.dias.sort((a, b) => a.data.localeCompare(b.data));
  salvar();
  aviso(n ? `${n} dia(s) importado(s). Confira na lista se a loja abre ou fecha em cada um.` : "Nenhum dia novo: as datas desse arquivo já estavam cadastradas.");
}

// ----- backup -----
function telaBackup() {
  return `<div class="card"><h2>Backup</h2>
  <p class="ajuda">O que você lança fica guardado <b>só neste aparelho</b>, dentro do navegador. Se o navegador apagar os dados do site, ou se você trocar de aparelho, tudo some. Por isso, de vez em quando, salve um backup. Ele leva <b>todas as empresas</b>.</p>
  <div class="linha"><button class="btn" onclick="baixar('escala-backup-' + hoje() + '.json', JSON.stringify(BD, null, 1), 'application/json')">💾 Baixar backup (.json)</button>
    <button class="btn claro" onclick="copiar(JSON.stringify(BD), 'Backup copiado. Cole no WhatsApp ou nas Notas para guardar.')">📋 Copiar backup como texto</button></div>
  <h2 style="margin-top:20px">Restaurar um backup</h2>
  <div class="linha"><label class="btn claro">📂 Abrir arquivo de backup<input type="file" accept=".json,.txt,application/json,text/plain" style="display:none" onchange="this.files[0] && this.files[0].text().then(restaurarBackup)"></label></div>
  <p class="ajuda">Ou cole aqui o texto do backup e toque em Restaurar:</p>
  <textarea id="bkTxt" placeholder='Cole aqui o backup (começa com {"versao"...'></textarea>
  <div class="linha" style="margin-top:8px"><button class="btn" onclick="restaurarBackup(bkTxt.value)">Restaurar</button></div>
  <h2 style="margin-top:20px">Planilha</h2>
  <p class="ajuda">Exporta a escala dia a dia da empresa selecionada para abrir no Excel ou no Google Planilhas.</p>
  <div class="linha"><button class="btn" onclick="exportarCsv()">📊 Exportar para Excel (.csv)</button></div>
  <h2 style="margin-top:20px">Recomeçar</h2>
  <div class="linha"><button class="btn perigo" onclick="recomecar()">Apagar esta empresa e começar do zero</button></div></div>`;
}
function exportarCsv() {
  const limpo = v => String(v ?? "").replace(/[;\r\n]/g, ","), cab = (nome, k) => [nome, "", "", "", ...S.funcs.map(f => limpo(k(f)))].join(";");
  const linhas = [];
  if (temSetores()) linhas.push(cab("Setor", f => (setorDe(f) || { nome: "Sem setor" }).nome));
  if (listaCargos().length) linhas.push(cab("Cargo", f => f.cargo));
  linhas.push(["Data", "Dia", "Situação", "Observação", ...S.funcs.map(f => limpo(f.nome))].join(";"));
  for (const d of Object.keys(R.dias).sort()) {
    const x = R.dias[d], loja = x.loja === "Fechada regular" ? "Fechada" : x.loja;
    linhas.push([brAno(d), DIAS_SEM[wd(d)], loja, limpo([x.nome, ...new Set(x.obs)].filter(Boolean).join(" | ")), ...S.funcs.map(f => { const q = turnoPor(x.turno[f.id]); return x.st[f.id] + (q ? ` (${limpo(q.nome)})` : ""); })].join(";"));
  }
  baixar("Escala de folgas - " + nomeArquivo(S.loja.nome) + ".csv", "\uFEFF" + linhas.join("\r\n"), "text/csv;charset=utf-8");
}
async function restaurarBackup(txt) {
  let d;
  try { d = JSON.parse(txt); } catch (e) { aviso("Esse texto não é um backup da escala."); return; }
  if (d && d.empresas) {
    if (!await perguntar("Substituir todas as empresas deste aparelho pelas do backup?", "Substituir")) return;
    BD = d; trocarEmpresa(BD.atual in BD.empresas ? BD.atual : Object.keys(BD.empresas)[0]);
  } else if (d && d.loja && d.funcs) {
    const id = uid("emp"); BD.empresas[id] = d; trocarEmpresa(id);
  } else { aviso("Esse texto não é um backup da escala."); return; }
  aviso("Backup restaurado.");
}
async function recomecar() {
  if (!await perguntar(`Apagar a equipe, os lançamentos, os feriados e as regras de "${S.loja.nome}" e começar do zero?`, "Apagar tudo")) return;
  S = novaEmpresa0(S.loja.nome); salvar(); aviso("Tudo apagado.");
}

function irPara(k) { aba = k; try { history.replaceState(null, "", "#" + k); } catch (e) { } desenhar(); window.scrollTo(0, 0); }
document.addEventListener("keydown", e => { if (e.key === "Escape") fecharModal(); });
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (CONSULTA || h.startsWith("ver=")) { location.reload(); return; } if (h in ABAS && h !== aba) { aba = h; desenhar(); } });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });
if (location.hash.slice(1) in ABAS) aba = location.hash.slice(1);
if (location.hash.startsWith("#ver=")) abrirConsulta(location.hash.slice(5));
else { mesAtual = mesInicial(); calcular(); desenhar(); }
