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
function setVisao(v) { visao = v; try { localStorage.setItem("escala-visao", v); } catch (e) { } desenhar(); }

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = p => p + Math.random().toString(36).slice(2, 9);
const funcPorId = id => S.funcs.find(f => f.id === id);
const NOMES_MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const TIPOS = { ferias: "Férias", licenca: "Licença / atestado", falta: "Falta", folga: "Folga combinada" };
const TIPOS_DIA = { feriado: "Feriado: loja fecha", fechada: "Loja fechada (conta como folga)", aberta: "Loja abre (só anotação)" };

function salvar() {
  BD.empresas[BD.atual] = S;
  try { localStorage.setItem(CHAVE, JSON.stringify(BD)); guardaOk = true; } catch (e) { guardaOk = false; }
  R = gerarEscala(S); desenhar();
}
function trocarEmpresa(id) { BD.atual = id; S = BD.empresas[id]; mesAtual = mesInicial(); salvar(); }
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
function carregarExemplo() {
  const id = uid("emp");
  BD.empresas[id] = JSON.parse(JSON.stringify(EXEMPLO));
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
    const el = document.getElementById("dialogo");
    el.innerHTML = `<div class="fundo"><div class="janela"><h2>Copie o texto</h2><p class="ajuda">Toque e segure dentro da caixa, escolha "Selecionar tudo" e depois "Copiar".</p>
      <textarea readonly id="dTxt"></textarea><div class="linha" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="dOk">Fechar</button></div></div></div>`;
    document.getElementById("dTxt").value = texto;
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

function celula(d, mes, tela) {
  if (+d.slice(5, 7) !== mes) return '<td class="vazio"></td>';
  const info = R.dias[d], cls = [], corpo = [];
  const clic = tela ? ` class="__CLS__ clic" onclick="abrirDia('${d}')"` : ` class="__CLS__"`;
  if (!info) {
    cls.push(S.loja.abre[wd(d)] ? "antes" : "fechado");
    if (!S.loja.abre[wd(d)]) corpo.push('<div class="tag">Loja fechada</div>');
    for (const f of S.funcs) {
      const e = S.excecoes.find(e => e.func === f.id && e.de <= d && d <= (e.ate || e.de) && (e.tipo === "ferias" || e.tipo === "licenca"));
      if (e && S.loja.abre[wd(d)]) corpo.push(chip(f, TIPOS[e.tipo].split(" ")[0] + ":", false));
    }
  } else if (info.loja === "Fechada regular") {
    cls.push("fechado"); corpo.push('<div class="tag">Loja fechada</div>');
  } else if (info.loja === "Feriado" || info.loja === "Fechada") {
    cls.push("feriado"); corpo.push(`<div class="tag fer">${esc(info.nome || "Loja fechada")}</div>`);
  } else {
    for (const f of S.funcs) {
      const x = info.st[f.id];
      if (x === "Folga") corpo.push(chip(f, info.troca && info.troca.includes(f.id) ? "⇄ Folga (troca):" : "Folga:", true));
      else if (x === "Férias" || x === "Licença" || x === "Falta") corpo.push(chip(f, x + ":", false));
    }
    if (info.nome) corpo.push(`<div class="nota">${esc(info.nome)}</div>`);
    if (info.n < info.min) { cls.push("falta-gente"); corpo.push(`<div class="alerta">⚠ só ${info.n} na loja</div>`); }
  }
  if (d === S.loja.inicio) corpo.unshift('<div class="inicio">Início da escala</div>');
  return `<td${clic.replace("__CLS__", cls.join(" "))}><div class="num">${+d.slice(8)}</div>${corpo.join("")}</td>`;
}

function paginaMes(ano, mes, tela) {
  let d = `${ano}-${String(mes).padStart(2, "0")}-01`;
  d = add(d, -wd(d));
  const linhas = [];
  do {
    linhas.push("<tr>" + [0, 1, 2, 3, 4, 5, 6].map(i => celula(add(d, i), mes, tela)).join("") + "</tr>");
    d = add(d, 7);
  } while (+d.slice(5, 7) === mes && +d.slice(0, 4) === ano);
  let nota = "";
  if (S.loja.inicio.slice(0, 7) === `${ano}-${String(mes).padStart(2, "0")}` && S.loja.inicio.slice(8) !== "01")
    nota = `<p class="nota-mes">A escala começa em <b>${br(S.loja.inicio)}</b>. Antes disso vale a escala anterior.</p>`;
  const rd = +S.loja.rodizio;
  return `<section class="pagina">
  <header>
    <div><div class="sub">Escala de folgas · ${esc(S.loja.nome)}</div><h3>${NOMES_MES[mes - 1]} <span>${ano}</span></h3></div>
    <div class="legenda">${S.funcs.filter(f => ativaNoMes(f, ano, mes)).map(f => `<span><i style="background:${f.cor}"></i>${esc(f.nome)}</span>`).join("")}</div>
  </header>${nota}
  <table class="cal"><thead><tr>${DIAS_SEM.map(s => `<th>${s.slice(0, 3)}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table>
  <footer>
    <span><b>Regra:</b> a loja nunca fica com menos de ${S.loja.minimo} ${S.loja.minimo == 1 ? "pessoa" : "pessoas"}${(S.loja.minimoDia || []).map((v, i) => v !== null && v !== undefined && v !== "" && +v !== +S.loja.minimo && S.loja.abre[i] ? `${DIAS_SEM[i].toLowerCase()}: ${v}` : "").filter(Boolean).map((x, i, a) => (i ? "" : " (") + x + (i === a.length - 1 ? ")" : "")).join(", ")}.${rd >= 0 ? ` A folga de ${DIAS_SEM[rd].toLowerCase()} é em rodízio.` : ""}${S.loja.diasFolga && S.loja.diasFolga.some((v, i) => !v && S.loja.abre[i]) ? ` Folgas ${S.loja.diasFolga.map((v, i) => v && S.loja.abre[i] ? DIAS_SEM[i].toLowerCase() : "").filter(Boolean).join(" / ")}, em revezamento.` : ""} Trocas de folga só combinadas com a gerência.</span>
    <span class="key"><em class="k1">Folga</em><em class="k2">Férias / falta</em><em class="k3">Feriado / loja fechada</em></span>
  </footer>
</section>`;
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
  const como = document.getElementById("impComo").value, pagina = { calendario: (y, m) => paginaMes(y, m, false), tabela: (y, m) => paginasTabela(y, m, S.funcs), cartoes: (y, m) => paginasCartoes(y, m, S.funcs) }[como];
  document.getElementById("impressao").innerHTML = mesesEntre(de, ate).map(([y, m]) => pagina(y, m)).join("");
  window.print();
}
window.addEventListener("afterprint", () => document.getElementById("impressao").innerHTML = "");

function textoMes(y, m) {
  const mm = String(m).padStart(2, "0");
  const linhas = [`*Escala de folgas · ${S.loja.nome}*`, `*${NOMES_MES[m - 1]} ${y}*`, ""];
  for (const d of Object.keys(R.dias).sort()) {
    if (!d.startsWith(`${y}-${mm}`)) continue;
    const x = R.dias[d], it = [];
    if (x.loja === "Feriado" || x.loja === "Fechada") it.push(`${x.nome || "Loja fechada"} (loja fechada)`);
    else if (x.loja === "Aberta") for (const f of S.funcs) { const s = x.st[f.id]; if (["Folga", "Férias", "Licença", "Falta"].includes(s)) it.push(`${s} ${f.nome}`); }
    if (it.length) linhas.push(`${DS[wd(d)]} ${br(d)}: ${it.join(" · ")}`);
  }
  const fecha = DIAS_SEM.filter((s, i) => !S.loja.abre[i]).map(s => s.toLowerCase());
  linhas.push("", `${fecha.length ? `Loja fechada: ${fecha.join(", ")}. ` : ""}Mínimo de ${S.loja.minimo} ${S.loja.minimo == 1 ? "pessoa" : "pessoas"} por dia.`);
  return linhas.join("\n");
}
function agendaMes(y, m) {
  const mm = String(m).padStart(2, "0"), itens = [];
  for (const d of Object.keys(R.dias).sort()) {
    if (!d.startsWith(`${y}-${mm}`)) continue;
    const x = R.dias[d], c = [];
    if (x.loja === "Feriado" || x.loja === "Fechada") c.push(`<div class="tag fer">${esc(x.nome || "Loja fechada")} · loja fechada</div>`);
    else if (x.loja === "Aberta") {
      for (const f of S.funcs) {
        const s = x.st[f.id];
        if (s === "Folga") c.push(chip(f, x.troca && x.troca.includes(f.id) ? "⇄ Folga (troca):" : "Folga:", true));
        else if (s === "Férias" || s === "Licença" || s === "Falta") c.push(chip(f, s + ":", false));
      }
      if (x.n < x.min) c.push(`<div class="alerta">⚠ só ${x.n} na loja</div>`);
    }
    if (c.length) itens.push(`<li onclick="abrirDia('${d}')"><div class="dia">${+d.slice(8)}<small>${DS[wd(d)]}</small></div><div class="itens">${c.join("")}</div></li>`);
  }
  return itens.length ? `<ul class="agenda">${itens.join("")}</ul>` : "<p class='ajuda'>Nada neste mês.</p>";
}

// ======================= ABAS =======================
const ABAS = { escala: "Escala", funcs: "Equipe", excecoes: "Férias, faltas e trocas", loja: "Loja e feriados", backup: "Backup" };

function rotular() {
  for (const tb of document.querySelectorAll("table.lista")) {
    const cab = tb.rows[0]; if (!cab || !cab.querySelector("th")) continue;
    for (const tr of [...tb.rows].slice(1)) { let i = 0; for (const td of tr.cells) { if (!td.dataset.l && cab.cells[i] && td.colSpan === 1) td.dataset.l = cab.cells[i].textContent.trim(); i += td.colSpan; } }
  }
}
function desenhar() {
  setTimeout(rotular, 0);
  document.getElementById("empresas").innerHTML = `<select aria-label="Empresa" onchange="trocarEmpresa(this.value)">${Object.entries(BD.empresas).map(([id, e]) => `<option value="${id}" ${id === BD.atual ? "selected" : ""}>${esc(e.loja.nome)}</option>`).join("")}</select>
    <button class="btn claro mini" onclick="novaEmpresa()">+ Empresa</button>`;
  document.getElementById("abas").innerHTML = Object.entries(ABAS).map(([k, v]) =>
    `<button class="${k === aba ? "on" : ""}" onclick="irPara('${k}')">${v}</button>`).join("");
  document.getElementById("conteudo").innerHTML = ({ escala: telaEscala, funcs: telaFuncs, excecoes: telaExcecoes, loja: telaLoja, backup: telaBackup })[aba]();
}

function telaEscala() {
  const [y, m] = mesAtual.split("-").map(Number);
  const meses = mesesEntre(S.loja.inicio.slice(0, 7), S.loja.fim.slice(0, 7));
  const opt = sel => meses.map(([a, b]) => { const v = `${a}-${String(b).padStart(2, "0")}`; return `<option value="${v}" ${v === sel ? "selected" : ""}>${NOMES_MES[b - 1]} ${a}</option>`; }).join("");
  const av = R.avisos.length
    ? `<div class="aviso-erro"><b>⚠ ${R.avisos.length} problema(s) na escala:</b><ul>${R.avisos.slice(0, 30).map(a => `<li>${esc(a)}</li>`).join("")}</ul>${R.avisos.length > 30 ? "…" : ""}</div>`
    : `<div class="aviso-ok">✔ Escala conferida: todo dia aberto tem ${(S.loja.minimoDia || []).some(v => v !== null && v !== "") ? "o mínimo de pessoas de cada dia" : `pelo menos ${S.loja.minimo} ${S.loja.minimo == 1 ? "pessoa" : "pessoas"}`}, ninguém passa ${S.funcs.some(f => f.diasTrabalho) ? "dos seus dias de trabalho por semana" : `de ${S.loja.diasTrabalho} dias por semana`}${S.loja.limiteHoras ? ` nem de ${S.loja.limiteHoras}h` : ""}.</div>`;
  const mesStr = `${y}-${String(m).padStart(2, "0")}`;
  const info = (R.avisosInfo || []).length ? `<div style="margin-top:10px;background:#fffbeb;color:#92400e;border-radius:8px;padding:10px 14px"><b>Observações da escala (${R.avisosInfo.length}):</b><ul style="margin:6px 0 0;padding-left:20px">${R.avisosInfo.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : "";
  const semanasMes = R.semanas.filter(s => s.seg.slice(0, 7) === mesStr || s.fim.slice(0, 7) === mesStr);
  const rd = +S.loja.rodizio;
  const tabSem = `<table class="lista"><tr><th>Semana</th>${rd >= 0 ? `<th>Folga no ${DS[rd]}</th>` : ""}${S.funcs.map(f => `<th><span class="bola" style="background:${f.cor}"></span>${esc(f.nome)}</th>`).join("")}</tr>
    ${semanasMes.map(s => `<tr><td>${br(s.seg)} a ${br(s.fim)}</td>${rd >= 0 ? `<td>${(s.rodizio || (s.quem ? [s.quem] : [])).map(id => esc(funcPorId(id).nome)).join(", ") || "—"}</td>` : ""}
      ${S.funcs.map(f => `<td>${s.folga[f.id].length ? s.folga[f.id].map(d => DS[wd(d)] + " " + br(d)).join(", ") : "—"} <span style="color:#9ca3af">· ${s.trab[f.id]} dias / ${s.trab[f.id] * (+f.horas || 0)}h</span></td>`).join("")}</tr>`).join("")}</table>`;
  const tabStats = `<table class="lista"><tr><th>Colaborador(a)</th><th>Horário</th>${rd >= 0 ? `<th>Folgas no ${DS[rd]}</th><th>Super folgas (${DS[rd]} + próximo dia)</th>` : ""}<th>Folgas em dia aberto</th><th>Dias trabalhados</th></tr>
    ${S.funcs.map(f => { const s = R.stats[f.id] || {}; return `<tr><td><span class="bola" style="background:${f.cor}"></span><b>${esc(f.nome)}</b></td><td>${esc(f.horario || "")}</td>${rd >= 0 ? `<td>${s.rodizio}</td><td>${s.superFolga}${s.superDatas && s.superDatas.length ? ` <span style="color:#9ca3af">(${s.superDatas.map(br).join(", ")})</span>` : ""}</td>` : ""}<td>${s.folgas}</td><td>${s.trab}</td></tr>`; }).join("")}</table>`;
  if (!S.funcs.length) return `<div class="card"><h2>Bem-vindo! Comece por aqui</h2>
    <p class="ajuda">Este programa monta a escala de folgas da sua equipe e confere se a loja nunca fica com menos gente que o necessário. Tudo fica guardado só neste aparelho.</p>
    <ol style="line-height:1.9;margin:0;padding-left:22px">
      <li><b>Loja e feriados:</b> nome da loja, início da escala, dias em que a loja abre e mínimo de pessoas por dia. Busque os feriados nacionais com um toque e importe os da sua cidade (arquivo .ics).</li>
      <li><b>Equipe:</b> cadastre as pessoas. A ordem da lista é a ordem do rodízio da folga de sábado.</li>
      <li><b>Férias, faltas e trocas:</b> lance férias, faltas, folgas combinadas e trocas de folga.</li>
      <li><b>Escala:</b> confira o calendário, toque num dia para ajustar, imprima ou copie para o WhatsApp.</li>
      <li><b>Backup:</b> de vez em quando, salve um backup.</li>
    </ol>
    <div class="linha" style="margin-top:14px"><button class="btn" onclick="irPara('loja')">Começar: regras da loja →</button>
      <button class="btn claro" onclick="carregarExemplo()">Ver um exemplo pronto</button></div></div>`;
  return `
  ${guardaOk ? "" : `<div class="card"><div class="aviso-erro"><b>Atenção:</b> este navegador não está guardando os dados. O que for lançado some ao fechar a página. Use a aba Backup para salvar.</div></div>`}
  <div class="card">${av}${info}</div>
  <div class="card">
    <div class="linha" style="justify-content:space-between">
      <div class="nav"><button class="btn claro" onclick="mudaMes(-1)">◀</button><div class="mes">${NOMES_MES[m - 1]} ${y}</div><button class="btn claro" onclick="mudaMes(1)">▶</button></div>
      <div class="seg-visao" role="group" aria-label="Como ver a escala"><button class="${visaoAtual() === "calendario" ? "on" : ""}" onclick="setVisao('calendario')">Calendário</button><button class="${visaoAtual() === "tabela" ? "on" : ""}" onclick="setVisao('tabela')">Tabela</button></div>
      <div class="linha" style="margin:0"><button class="btn claro" onclick="copiar(textoMes(${y}, ${m}), 'Escala do mês copiada. Agora é só colar no WhatsApp.')">📋 Copiar para o WhatsApp</button></div>
    </div>
    <div class="linha">Imprimir <select id="impComo">${[["calendario", "calendário"], ["tabela", "tabela (mural)"], ["cartoes", "cartões individuais"]].map(([k, v]) => `<option value="${k}" ${k === visaoAtual() ? "selected" : ""}>${v}</option>`).join("")}</select> de <select id="impDe">${opt(mesStr)}</select> até <select id="impAte">${opt(mesStr)}</select>
      <button class="btn" onclick="imprimir()">🖨 Imprimir / PDF</button></div>
    <p class="ajuda">Toque (ou clique) em um dia para lançar folga combinada, falta, férias, feriado ou fechamento da loja. A escala é recalculada na hora.${visaoAtual() === "tabela" ? " Toque num nome para abrir o cartão da pessoa e mandar no WhatsApp." : ""}</p>
    ${visaoAtual() === "tabela" ? `<div class="rola">${tabelaMes(y, m, S.funcs.filter(f => ativaNoMes(f, y, m)), true)}</div>${legendaTabela()}` : paginaMes(y, m, true)}
  </div>
  ${visaoAtual() === "tabela" ? "" : `<div class="card"><h2>Lista do mês</h2>${agendaMes(y, m)}</div>`}
  ${S.funcs.length > 8 ? "" : `<div class="card"><h2>Semanas deste mês</h2>${tabSem}</div>`}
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
  const situ = info ? S.funcs.map(f => `<div><span class="bola" style="background:${f.cor}"></span><b>${esc(f.nome)}</b>: ${esc(info.st[f.id])}</div>`).join("") : "<i>Fora do período da escala.</i>";
  document.getElementById("modal").innerHTML = `<div class="fundo" onclick="if(event.target===this)fecharModal()"><div class="janela">
    <h2>${DIAS_SEM[wd(d)]}, ${brAno(d)}</h2>
    ${situ}
    ${doDia.length ? `<h4>Lançamentos neste dia</h4>${doDia.map(e => `<div class="linha"><span class="bola" style="background:${(funcPorId(e.func) || {}).cor}"></span>${esc((funcPorId(e.func) || {}).nome)}: ${TIPOS[e.tipo]} ${e.ate && e.ate !== e.de ? `(${br(e.de)} a ${br(e.ate)})` : ""} ${e.obs ? "· " + esc(e.obs) : ""} <button class="btn perigo mini" onclick="removerExc('${e.id}');abrirDia('${d}')">Remover</button></div>`).join("")}` : ""}
    <h4>Lançar para um colaborador</h4>
    <div class="linha"><select id="mF">${S.funcs.map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join("")}</select>
      <select id="mT">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
    <div class="linha">de ${brAno(d)} até <input type="date" id="mA" value="${d}"> <input type="text" id="mO" placeholder="Observação (opcional)" style="flex:1"></div>
    <div class="linha"><button class="btn" onclick="addExc('${d}', mF.value, mT.value, mA.value, mO.value);abrirDia('${d}')">Lançar</button></div>
    ${S.funcs.length > 1 ? `<h4>Trocar folga nesta semana</h4>
    <div class="linha"><select id="mTa">${S.funcs.map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join("")}</select> troca a folga com
      <select id="mTb">${S.funcs.map((f, i) => `<option value="${f.id}" ${i === 1 ? "selected" : ""}>${esc(f.nome)}</option>`).join("")}</select>
      <button class="btn" onclick="addTroca('${d}', mTa.value, mTb.value, '');abrirDia('${d}')">⇄ Trocar</button></div>` : ""}
    <h4>Loja neste dia</h4>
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
function removerExc(id) { S.excecoes = S.excecoes.filter(e => e.id !== id); salvar(); }
function setDiaLoja(d, tipo, nome) {
  S.dias = S.dias.filter(x => x.data !== d);
  if (tipo) S.dias.push({ data: d, nome: nome || (tipo === "fechada" ? "Loja fechada" : tipo === "feriado" ? "Feriado" : ""), tipo, cat: "", origem: "manual" });
  S.dias.sort((a, b) => a.data.localeCompare(b.data)); salvar();
}

// ----- colaboradoras -----
function telaFuncs() {
  const seqOpts = v => [0, 1, 2, 3, 4, 5, 6].filter(w => S.loja.abre[w] && w !== +S.loja.rodizio && (!S.loja.diasFolga || S.loja.diasFolga[w])).map(w => `<option value="${w}" ${+v === w ? "selected" : ""}>${DIAS_SEM[w]}</option>`).join("");
  return `<div class="card"><h2>Equipe</h2>
  <p class="ajuda">A ordem da lista é a ordem do rodízio de ${+S.loja.rodizio >= 0 ? DIAS_SEM[+S.loja.rodizio].toLowerCase() : "folga"} (use ▲▼). "Sequência começa em" é o dia da 1ª folga da semana; depois ela avança um dia por semana. Admissão e desligamento são opcionais: fora dessas datas a pessoa não entra na escala. Em "Regras próprias" dá para mudar os dias de trabalho, os dias em que a pessoa não pode folgar e a folga de domingo só para ela.</p>
  ${S.funcs.length ? "" : '<p class="aviso-erro">Nenhum colaborador cadastrado ainda. Adicione abaixo.</p>'}
  <table class="lista"><tr><th>Ordem</th><th>Nome</th><th>Cor</th><th>Horas/dia</th><th>Horário (texto)</th><th>Sequência começa em</th><th>Admissão</th><th>Desligamento</th><th>Regras próprias</th><th></th></tr>
  ${S.funcs.map((f, i) => `<tr>
    <td><button class="btn claro mini" onclick="moverFunc(${i},-1)">▲</button> <button class="btn claro mini" onclick="moverFunc(${i},1)">▼</button></td>
    <td><input type="text" value="${esc(f.nome)}" onchange="setFunc('${f.id}','nome',this.value)"></td>
    <td><input type="color" value="${f.cor}" onchange="setFunc('${f.id}','cor',this.value)"></td>
    <td><input type="number" min="1" max="12" step="0.5" value="${f.horas}" onchange="setFunc('${f.id}','horas',+this.value)"></td>
    <td><input type="text" value="${esc(f.horario || "")}" onchange="setFunc('${f.id}','horario',this.value)"></td>
    <td><select onchange="setFunc('${f.id}','seq',+this.value)">${seqOpts(f.seq)}</select></td>
    <td><input type="date" value="${f.admissao || ""}" onchange="setFunc('${f.id}','admissao',this.value)"></td>
    <td><input type="date" value="${f.desligamento || ""}" onchange="setFunc('${f.id}','desligamento',this.value)"></td>
    <td>${regrasFunc(f)}</td>
    <td><button class="btn claro mini" onclick="abrirCartao('${f.id}')" title="Ver a escala da pessoa, mandar a imagem no WhatsApp ou baixar para o calendário">Cartão</button> <button class="btn perigo mini" onclick="removerFunc('${f.id}')">Excluir</button></td></tr>`).join("")}
  </table>
  <div class="linha" style="margin-top:12px"><input type="text" id="novoNome" placeholder="Nome do novo colaborador"> admissão <input type="date" id="novoAdm">
    <button class="btn" onclick="novaFunc()">+ Adicionar</button></div></div>`;
}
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
function setFunc(id, k, v) { funcPorId(id)[k] = v; salvar(); }
// regras que valem só para uma pessoa (versão 2). Vazio = segue a regra da empresa.
const regrasAbertas = new Set();
function regrasFunc(f) {
  const L = S.loja, nf = f.naoFolga || [];
  const resumo = [f.diasTrabalho ? `${f.diasTrabalho} dias/sem.` : "", nf.some(Boolean) ? `não folga ${DIAS_SEM.filter((s, i) => nf[i]).map(s => s.slice(0, 3).toLowerCase()).join("/")}` : "",
    L.abre[6] && f.domingoCada !== undefined && f.domingoCada !== "" ? `domingo a cada ${f.domingoCada || "—"}` : ""].filter(Boolean).join(" · ");
  return `<details ${regrasAbertas.has(f.id) ? "open" : ""} ontoggle="this.open?regrasAbertas.add('${f.id}'):regrasAbertas.delete('${f.id}')"><summary>${resumo ? esc(resumo) : "padrão da empresa"}</summary>
    <div class="regras-func">
      <label>Dias de trabalho por semana <input type="number" min="1" max="7" placeholder="${L.diasTrabalho}" value="${f.diasTrabalho || ""}" onchange="setFunc('${f.id}','diasTrabalho',this.value===''?'':+this.value)"></label>
      <div>Não pode folgar em: ${DIAS_SEM.map((s, i) => L.abre[i] ? `<label><input type="checkbox" ${nf[i] ? "checked" : ""} onchange="setNaoFolga('${f.id}',${i},this.checked)"> ${s.slice(0, 3)}</label>` : "").join(" ")}</div>
      ${L.abre[6] ? `<label>Folga no domingo a cada <input type="number" min="0" max="12" placeholder="${L.domingoCada || "—"}" value="${f.domingoCada ?? ""}" onchange="setFunc('${f.id}','domingoCada',this.value===''?'':+this.value)"> semanas</label>` : ""}
    </div></details>`;
}
function setNaoFolga(id, i, v) { const f = funcPorId(id); f.naoFolga = f.naoFolga || [false, false, false, false, false, false, false]; f.naoFolga[i] = v; salvar(); }
function setMinimoDia(i, v) { const L = S.loja; L.minimoDia = L.minimoDia || [null, null, null, null, null, null, null]; L.minimoDia[i] = v === "" ? null : +v; salvar(); }
function moverFunc(i, n) { const j = i + n; if (j < 0 || j >= S.funcs.length) return; [S.funcs[i], S.funcs[j]] = [S.funcs[j], S.funcs[i]]; salvar(); }
async function removerFunc(id) {
  if (!await perguntar(`Excluir ${funcPorId(id).nome} e todos os lançamentos? (Para quem saiu da loja, prefira preencher o desligamento.)`, "Excluir")) return;
  S.funcs = S.funcs.filter(f => f.id !== id); S.excecoes = S.excecoes.filter(e => e.func !== id); S.trocas = (S.trocas || []).filter(t => t.a !== id && t.b !== id); salvar();
}
function novaFunc() {
  const nome = document.getElementById("novoNome").value.trim();
  if (!nome) { aviso("Digite o nome."); return; }
  const usadas = S.funcs.map(f => f.cor.toUpperCase());
  const cor = CORES.find(c => !usadas.includes(c.toUpperCase())) || CORES[S.funcs.length % CORES.length];
  // começa a sequência no dia da semana menos usado
  const sd = [0, 1, 2, 3, 4, 5, 6].filter(w => S.loja.abre[w] && w !== +S.loja.rodizio && (!S.loja.diasFolga || S.loja.diasFolga[w]));
  const seq = sd.slice().sort((a, b) => S.funcs.filter(f => +f.seq === a).length - S.funcs.filter(f => +f.seq === b).length)[0] ?? 0;
  S.funcs.push({ id: uid("f"), nome, cor, horas: 8, horario: "", seq, admissao: document.getElementById("novoAdm").value, desligamento: "" });
  salvar();
}

// ----- exceções -----
function telaExcecoes() {
  const lista = S.excecoes.slice().sort((a, b) => a.de.localeCompare(b.de));
  const cor = { ferias: "#dbeafe", licenca: "#e0e7ff", falta: "#fee2e2", folga: "#dcfce7" };
  return `<div class="card"><h2>Férias, faltas e folgas combinadas</h2>
  <p class="ajuda"><b>Férias</b> e <b>Licença/atestado</b>: a pessoa fica fora da escala. Se voltar no meio da semana, ainda ganha a folga dessa semana.<br>
  <b>Falta</b>: ela não trabalha, mas continua tendo a folga da semana em outro dia.<br>
  <b>Folga combinada</b>: fixa a folga num dia (ex.: troca de folga, pedido da contabilidade). Conta como a folga da semana. Se cair no ${+S.loja.rodizio >= 0 ? DIAS_SEM[+S.loja.rodizio].toLowerCase() : "dia de rodízio"}, ela usa a vez de quem seria, e essa pessoa fica com a próxima vez dela.</p>
  ${S.funcs.length ? "" : '<p class="aviso-erro">Cadastre a equipe primeiro (aba Equipe).</p>'}
  <div class="linha"><select id="eF">${S.funcs.map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join("")}</select>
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
  <div class="linha">Semana do dia <input type="date" id="tS"> <select id="tA">${S.funcs.map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join("")}</select> troca com
    <select id="tB">${S.funcs.map((f, i) => `<option value="${f.id}" ${i === 1 ? "selected" : ""}>${esc(f.nome)}</option>`).join("")}</select>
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
  const semana = add(d, -wd(d));
  S.trocas = (S.trocas || []).filter(t => !(t.semana === semana && [t.a, t.b].sort().join() === [a, b].sort().join()));
  S.trocas.push({ id: uid("t"), semana, a, b, obs: obs || "" }); salvar();
}
function removerTroca(id) { S.trocas = (S.trocas || []).filter(t => t.id !== id); salvar(); }

// ----- loja e feriados -----
function telaLoja() {
  const L = S.loja;
  const anos = [...new Set(S.dias.map(x => x.data.slice(0, 4)))].sort();
  return `<div class="card"><h2>Regras da empresa</h2><p class="ajuda">Tudo aqui vale só para a empresa selecionada no alto. Cada empresa tem suas regras, sua equipe e seus feriados.</p>
  <div class="linha">Nome da empresa <input type="text" value="${esc(L.nome)}" onchange="setLoja('nome',this.value)"> <button class="btn perigo mini" onclick="excluirEmpresa()">Excluir esta empresa</button></div>
  <div class="linha">Escala de <input type="date" value="${L.inicio}" onchange="setLoja('inicio',this.value)"> até <input type="date" value="${L.fim}" onchange="setLoja('fim',this.value)"></div>
  <div class="linha">Loja abre: ${DIAS_SEM.map((s, i) => `<label><input type="checkbox" ${L.abre[i] ? "checked" : ""} onchange="S.loja.abre[${i}]=this.checked;salvar()"> ${s}</label>`).join(" ")}</div>
  <div class="linha">Mínimo de pessoas trabalhando por dia <input type="number" min="1" value="${L.minimo}" onchange="setLoja('minimo',+this.value)">
    &nbsp; Dias de trabalho por semana <input type="number" min="1" max="6" value="${L.diasTrabalho}" onchange="setLoja('diasTrabalho',+this.value)">
    &nbsp; Limite de horas por semana <input type="number" min="0" value="${L.limiteHoras}" onchange="setLoja('limiteHoras',+this.value)"></div>
  <div class="linha">Mínimo diferente em algum dia? ${DIAS_SEM.map((s, i) => L.abre[i] ? `<label>${s.slice(0, 3)} <input type="number" min="0" style="width:60px" placeholder="${L.minimo}" value="${L.minimoDia && L.minimoDia[i] !== null && L.minimoDia[i] !== undefined ? L.minimoDia[i] : ""}" onchange="setMinimoDia(${i},this.value)"></label>` : "").join(" ")}
    <span style="color:#6b7280;font-size:13px">(em branco = mínimo geral)</span></div>
  <div class="linha">Como distribuir as folgas <select onchange="setLoja('metodo',this.value)">${[["", "Automático"], ["sequencia", "Em sequência (a folga avança um dia por semana)"], ["equilibrada", "Equilibrada (escolhe os dias com mais gente)"]].map(([k, v]) => `<option value="${k}" ${(L.metodo || "") === k ? "selected" : ""}>${v}</option>`).join("")}</select>
    <span style="color:#6b7280;font-size:13px">(automático = em sequência; em loja aberta 7 dias com 6x1, equilibrada)</span></div>
  <div class="linha">Dia de folga em rodízio <select onchange="setLoja('rodizio',+this.value)"><option value="-1">Nenhum</option>${DIAS_SEM.map((s, i) => `<option value="${i}" ${+L.rodizio === i ? "selected" : ""}>${s}</option>`).join("")}</select>
    ${+L.rodizio >= 0 ? `&nbsp; pessoas por vez <input type="number" min="1" max="10" style="width:60px" value="${L.rodizioQtd || 1}" onchange="setLoja('rodizioQtd',+this.value)">` : ""}</div>
  ${L.abre[6] ? `<div class="linha">Cada pessoa folga 1 domingo a cada <input type="number" min="0" max="12" style="width:60px" value="${L.domingoCada || ""}" placeholder="—" onchange="setLoja('domingoCada',+this.value)"> semanas <span style="color:#6b7280;font-size:13px">(em branco = sem regra de domingo; dá para mudar por pessoa na aba Equipe)</span></div>` : ""}
  <div class="linha">Folgas da semana só nestes dias: ${DIAS_SEM.map((s, i) => L.abre[i] && i !== +L.rodizio ? `<label><input type="checkbox" ${!L.diasFolga || L.diasFolga[i] ? "checked" : ""} onchange="if(!S.loja.diasFolga)S.loja.diasFolga=[true,true,true,true,true,true,true];S.loja.diasFolga[${i}]=this.checked;salvar()"> ${s}</label>` : "").join(" ")}
    <span style="color:#6b7280;font-size:13px">(a folga de cada um vai alternando entre os dias marcados, uma vez por semana)</span></div>
  <div class="linha"><label><input type="checkbox" ${L.feriadoExtra ? "checked" : ""} onchange="setLoja('feriadoExtra',this.checked)"> Feriado conta como folga extra (na semana com feriado a pessoa continua tendo a folga dela)</label></div>
  <div class="linha"><label><input type="checkbox" ${L.feriadoNaFolga ? "checked" : ""} onchange="setLoja('feriadoNaFolga',this.checked)"> Se o feriado cair no dia de folga da pessoa, ele vale como a folga da semana (ela não ganha outro dia)</label></div>
  </div>
  <div class="card"><h2>Feriados e dias especiais</h2>
  <p class="ajuda">Busque os feriados nacionais pela internet e importe os da sua cidade com um arquivo .ics (procure "feriados [sua cidade] ics"). Nacionais e municipais entram como "loja fecha"; facultativos (Carnaval, Corpus Christi...) entram como "loja abre". Depois é só ajustar cada linha.</p>
  <div class="linha"><button class="btn" onclick="buscarNacionais(+anoNac.value)">Buscar feriados nacionais de</button>
    <input type="number" id="anoNac" value="${L.inicio.slice(0, 4)}" min="2000" max="2100" style="width:90px"></div>
  <div class="linha"><label class="btn">📂 Importar arquivo .ics<input type="file" accept=".ics,text/calendar" multiple style="display:none" onchange="importarIcs(this.files);this.value=''"></label>
    <span style="color:#6b7280">ou lance um dia:</span> <input type="date" id="dD"> <input type="text" id="dN" placeholder="Nome"> <select id="dT">${Object.entries(TIPOS_DIA).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
    <button class="btn" onclick="if(!dD.value){aviso('Informe a data.');return;} setDiaLoja(dD.value,dT.value,dN.value)">+ Lançar</button></div>
  <table class="lista"><tr><th>Data</th><th>Dia</th><th>Nome</th><th>Origem</th><th>O que acontece</th><th></th></tr>
  ${S.dias.map(x => `<tr style="${x.data < L.inicio || x.data > L.fim ? "opacity:.45" : ""}"><td>${brAno(x.data)}</td><td>${DIAS_SEM[wd(x.data)]}</td><td>${esc(x.nome)}</td><td style="color:#6b7280;font-size:12.5px">${esc((x.cat || "").toLowerCase() || x.origem)}</td>
    <td><select onchange="setDiaLoja('${x.data}',this.value,${esc(JSON.stringify(x.nome))})">${Object.entries(TIPOS_DIA).map(([k, v]) => `<option value="${k}" ${x.tipo === k ? "selected" : ""}>${v}</option>`).join("")}</select></td>
    <td><button class="btn perigo mini" onclick="setDiaLoja('${x.data}','','')">Remover</button></td></tr>`).join("")}
  </table>
  <p class="ajuda" style="margin-top:8px">Linhas apagadas estão fora do período da escala. Anos cadastrados: ${anos.join(", ") || "nenhum"}.</p></div>`;
}
function setLoja(k, v) { S.loja[k] = v; salvar(); }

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
  const linhas = [["Data", "Dia", "Loja", "Observação", ...S.funcs.map(f => f.nome)].join(";")];
  for (const d of Object.keys(R.dias).sort()) {
    const x = R.dias[d];
    const loja = x.loja === "Fechada regular" ? "Fechada" : x.loja;
    linhas.push([brAno(d), DIAS_SEM[wd(d)], loja, [x.nome, ...x.obs].filter(Boolean).join(" | ").replace(/;/g, ","), ...S.funcs.map(f => x.st[f.id])].join(";"));
  }
  baixar("Escala de folgas - " + S.loja.nome.replace(/[\\/:*?"<>|]/g, "") + ".csv", "\uFEFF" + linhas.join("\r\n"), "text/csv;charset=utf-8");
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
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h in ABAS && h !== aba) { aba = h; desenhar(); } });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });
if (location.hash.slice(1) in ABAS) aba = location.hash.slice(1);
mesAtual = mesInicial();
R = gerarEscala(S);
desenhar();
