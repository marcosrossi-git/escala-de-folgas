/*
 * Escala de Folgas — aba Equipe: lista, ficha de cada pessoa, edição em lote e importação
 * https://github.com/marcosrossi-git/escala-de-folgas · Licença MIT.
 */
"use strict";

const setorDe = f => (S.setores || []).find(s => s.id === f.setor) || null;
const temSetores = () => (S.setores || []).length > 0;
const regrasDe = f => regrasDoSetor(S, temSetores() ? setorDe(f) || {} : null);
const listaTurnos = () => S.loja.turnos || [];
const turnoPor = id => listaTurnos().find(t => t.id === id) || null;
const listaCargos = () => [...new Set([...S.funcs.map(f => f.cargo), ...[S.loja, ...(S.setores || []).map(s => s.regras || {})].flatMap(r => (r.minimos || []).map(m => m.cargo))].filter(Boolean))].sort((a, b) => a.localeCompare(b));
const opcoes = (lista, sel) => lista.map(([k, v]) => `<option value="${esc(k)}" ${String(sel ?? "") === String(k) ? "selected" : ""}>${esc(v)}</option>`).join("");
// <option>s com as pessoas, agrupadas por setor
function opcoesPessoas(sel = "", gente = S.funcs) {
  const op = l => l.map(f => `<option value="${f.id}" ${f.id === sel ? "selected" : ""}>${esc(f.nome)}</option>`).join("");
  if (!temSetores()) return op(gente);
  return [...S.setores, null].map(s => { const l = gente.filter(f => setorDe(f) === s); return l.length ? `<optgroup label="${esc(s ? s.nome : "Sem setor")}">${op(l)}</optgroup>` : ""; }).join("");
}

// ----- filtro usado na Escala e na Equipe -----
const filtro = { setor: "", cargo: "", turno: "", busca: "" };
const limparFiltro = () => Object.assign(filtro, { setor: "", cargo: "", turno: "", busca: "" });
const semAcento = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function filtrados() {
  if (filtro.setor && filtro.setor !== "-" && !(S.setores || []).some(s => s.id === filtro.setor)) filtro.setor = "";
  return S.funcs.filter(f => (!filtro.setor || (filtro.setor === "-" ? !setorDe(f) : f.setor === filtro.setor)) && (!filtro.cargo || f.cargo === filtro.cargo) && (!filtro.turno || f.turno === filtro.turno) && (!filtro.busca || semAcento(f.nome).includes(semAcento(filtro.busca))));
}
const filtrando = () => !!(filtro.setor || filtro.cargo || filtro.turno || filtro.busca);
function setFiltro(k, v) {
  filtro[k] = v; desenhar();
  if (k === "busca") { const i = document.getElementById("fBusca"); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } }
}
function barraFiltro() {
  if (!temSetores() && S.funcs.length <= 8) return "";
  const c = listaCargos(), t = listaTurnos();
  return `<div class="linha filtros">${temSetores() ? `<select aria-label="Setor" onchange="setFiltro('setor',this.value)">${opcoes([["", "Todos os setores"], ...S.setores.map(s => [s.id, s.nome]), ...(S.funcs.some(f => !setorDe(f)) ? [["-", "Sem setor"]] : [])], filtro.setor)}</select>` : ""}
    ${c.length ? `<select aria-label="Cargo" onchange="setFiltro('cargo',this.value)">${opcoes([["", "Todos os cargos"], ...c.map(x => [x, x])], filtro.cargo)}</select>` : ""}
    ${t.length && !CONSULTA ? `<select aria-label="Turno" onchange="setFiltro('turno',this.value)">${opcoes([["", "Todos os turnos"], ...t.map(x => [x.id, x.nome])], filtro.turno)}</select>` : ""}
    <input type="search" id="fBusca" placeholder="Buscar pelo nome" aria-label="Buscar pelo nome" value="${esc(filtro.busca)}" oninput="clearTimeout(setFiltro.t);setFiltro.t=setTimeout(()=>setFiltro('busca',this.value),250)">
    ${filtrando() ? `<button class="btn claro mini" onclick="limparFiltro();desenhar()">Limpar filtro</button>` : ""}</div>`;
}

// ----- lista -----
const marcados = new Set();
function resumoRegras(f) {
  const L = regrasDe(f), nf = f.naoFolga || [];
  return [f.diasTrabalho ? `${f.diasTrabalho} dias/sem.` : "", nf.some(Boolean) ? "não folga " + DS.filter((s, i) => nf[i]).join("/") : "", L.abre[6] && f.domingoCada ? `domingo a cada ${f.domingoCada}` : "",
    f.admissao ? "entra " + brAno(f.admissao) : "", f.desligamento ? "sai " + brAno(f.desligamento) : ""].filter(Boolean).join(" · ");
}
function telaFuncs() {
  const gente = filtrados(), cargos = listaCargos(), turnos = listaTurnos(), st = temSetores();
  for (const id of [...marcados]) if (!gente.some(f => f.id === id)) marcados.delete(id);
  return `<div class="card"><div class="linha" style="justify-content:space-between"><h2 style="margin:0">Equipe <span class="fraco">${gente.length === S.funcs.length ? S.funcs.length : `${gente.length} de ${S.funcs.length}`}</span></h2>
    <button class="btn claro" onclick="abrirImportar()">Importar lista</button></div>
  <p class="ajuda">Toque num nome para abrir a ficha: cargo, horas, horário e regras só dela. A ordem da lista é a ordem do rodízio${st ? " dentro de cada setor" : ""} (use ▲▼).</p>
  <div class="linha"><input type="text" id="novoNome" placeholder="Nome do novo colaborador" onkeydown="if(event.key==='Enter')novaFunc()">
    ${st ? `<select id="novoSetor" aria-label="Setor">${opcoes([...S.setores.map(s => [s.id, s.nome]), ["", "Sem setor"]], filtro.setor === "-" ? "" : filtro.setor || S.setores[0].id)}</select>` : ""}
    <input type="text" id="novoCargo" list="lsCargos" placeholder="Cargo (opcional)" value="${esc(filtro.cargo)}">
    ${turnos.length ? `<select id="novoTurno" aria-label="Turno">${opcoes([["", "Sem turno"], ...turnos.map(t => [t.id, t.nome])], filtro.turno)}</select>` : ""}
    <button class="btn" onclick="novaFunc()">+ Adicionar</button></div>
  <datalist id="lsCargos">${cargos.map(c => `<option value="${esc(c)}">`).join("")}</datalist>
  ${barraFiltro()}
  ${marcados.size ? `<div class="linha lote"><b>${marcados.size} ${marcados.size === 1 ? "selecionada" : "selecionadas"}</b>
    ${st ? `<select aria-label="Mudar setor" onchange="aplicarLote('setor',this.value)">${opcoes([["?", "Mudar setor…"], ...S.setores.map(s => [s.id, s.nome]), ["", "Sem setor"]], "?")}</select>` : ""}
    ${turnos.length ? `<select aria-label="Mudar turno" onchange="aplicarLote('turno',this.value)">${opcoes([["?", "Mudar turno…"], ...turnos.map(t => [t.id, t.nome]), ["", "Sem turno"]], "?")}</select>` : ""}
    <button class="btn claro mini" onclick="lotePedir('cargo','Novo cargo para as pessoas selecionadas:')">Mudar cargo…</button><button class="btn claro mini" onclick="lotePedir('horas','Horas de trabalho por dia:')">Mudar horas…</button>
    <button class="btn perigo mini" onclick="excluirLote()">Excluir</button><button class="btn claro mini" onclick="marcados.clear();desenhar()">Cancelar</button></div>` : ""}
  ${S.funcs.length ? `<table class="lista equipe"><tr><th><input type="checkbox" aria-label="Selecionar todas" ${gente.length && marcados.size === gente.length ? "checked" : ""} onchange="this.checked?filtrados().forEach(f=>marcados.add(f.id)):marcados.clear();desenhar()"></th><th>Nome</th>${st ? "<th>Setor</th>" : ""}<th>Cargo</th>${turnos.length ? "<th>Turno</th>" : ""}<th>Horas/dia</th><th>Horário</th><th>Regras próprias</th><th></th></tr>
  ${gente.map(f => `<tr><td><input type="checkbox" aria-label="Selecionar ${esc(f.nome)}" ${marcados.has(f.id) ? "checked" : ""} onchange="this.checked?marcados.add('${f.id}'):marcados.delete('${f.id}');desenhar()"></td>
    <td><button class="link" onclick="abrirFicha('${f.id}')"><span class="bola" style="background:${f.cor}"></span>${esc(f.nome)}</button></td>
    ${st ? `<td>${esc((setorDe(f) || { nome: "Sem setor" }).nome)}</td>` : ""}<td>${esc(f.cargo || "—")}</td>${turnos.length ? `<td>${esc((turnoPor(f.turno) || { nome: "—" }).nome)}</td>` : ""}<td>${String(f.horas).replace(".", ",")}</td><td>${esc(f.horario || "—")}</td><td class="fraco">${esc(resumoRegras(f)) || "—"}</td>
    <td class="acoes"><button class="btn claro mini" aria-label="Subir" onclick="moverFunc('${f.id}',-1)">▲</button> <button class="btn claro mini" aria-label="Descer" onclick="moverFunc('${f.id}',1)">▼</button> <button class="btn claro mini" onclick="abrirCartao('${f.id}')">Cartão</button></td></tr>`).join("")}
  </table>${gente.length ? "" : "<p class='ajuda'>Ninguém com esse filtro.</p>"}` : '<p class="ajuda">Ninguém cadastrado ainda. Adicione acima ou use "Importar lista".</p>'}</div>`;
}
const zerarPosicao = f => { f.fase = ""; f.vezDomingo = ""; };
function setFunc(id, k, v) { const f = funcPorId(id); f[k] = v; if (k === "setor") zerarPosicao(f); salvar(); }
function setNaoFolga(id, i, v) { const f = funcPorId(id); f.naoFolga = f.naoFolga || Array(7).fill(false); f.naoFolga[i] = v; salvar(); }
function moverFunc(id, n) {
  const f = funcPorId(id), colegas = S.funcs.filter(g => setorDe(g) === setorDe(f)), vizinho = colegas[colegas.indexOf(f) + n];
  if (!vizinho) return;
  const i = S.funcs.indexOf(f), j = S.funcs.indexOf(vizinho); [S.funcs[i], S.funcs[j]] = [vizinho, f]; salvar();
}
function apagarPessoas(ids) {
  S.funcs = S.funcs.filter(f => !ids.has(f.id)); S.excecoes = S.excecoes.filter(e => !ids.has(e.func)); S.trocas = (S.trocas || []).filter(t => !ids.has(t.a) && !ids.has(t.b));
}
async function removerFunc(id) {
  if (!await perguntar(`Excluir ${funcPorId(id).nome} e todos os lançamentos? (Para quem saiu da empresa, prefira preencher o desligamento.)`, "Excluir")) return;
  apagarPessoas(new Set([id])); fecharModal(); salvar();
}
async function excluirLote() {
  if (!await perguntar(`Excluir ${marcados.size} pessoa(s) e todos os lançamentos delas?`, "Excluir")) return;
  apagarPessoas(marcados); marcados.clear(); salvar();
}
function aplicarLote(k, v) {
  if (v === "?") return;
  for (const id of marcados) { const f = funcPorId(id); f[k] = v; if (k === "setor") zerarPosicao(f); }
  const n = marcados.size; marcados.clear(); salvar(); aviso(`${n} ficha(s) alterada(s).`);
}
async function lotePedir(k, msg) {
  let v = await pedirTexto(msg, "Aplicar"); if (!v) return;
  if (k === "horas") { v = +v.replace(",", "."); if (!(v > 0 && v <= 24)) { aviso("Digite um número de horas, por exemplo 7,33."); return; } }
  aplicarLote(k, v);
}
function criarPessoa(nome, x = {}) {
  const L = regrasDoSetor(S, (S.setores || []).find(s => s.id === x.setor) || null), colegas = S.funcs.filter(f => (f.setor || "") === (x.setor || ""));
  const usadas = colegas.map(f => f.cor.toUpperCase()), cor = CORES.find(c => !usadas.includes(c.toUpperCase())) || CORES[colegas.length % CORES.length];
  // começa a sequência no dia da semana menos usado
  const sd = [0, 1, 2, 3, 4, 5, 6].filter(w => L.abre[w] && w !== +L.rodizio && (!L.diasFolga || L.diasFolga[w])), usos = w => colegas.filter(f => +f.seq === w).length;
  const f = { id: uid("f"), nome, cor, horas: 8, horario: "", seq: sd.sort((a, b) => usos(a) - usos(b) || a - b)[0] ?? 0, admissao: "", desligamento: "", ...x };
  S.funcs.push(f); return f;
}
function novaFunc() {
  const v = id => (document.getElementById(id) || { value: "" }).value.trim(), nome = v("novoNome");
  if (!nome) { aviso("Digite o nome."); return; }
  const x = {}; if (v("novoSetor")) x.setor = v("novoSetor"); if (v("novoCargo")) x.cargo = v("novoCargo"); if (v("novoTurno")) x.turno = v("novoTurno");
  criarPessoa(nome, x); salvar(); document.getElementById("novoNome").focus();
}
// Grava em que ponto do ciclo (e do rodízio de domingo) cada pessoa está.
// Assim, quem já está na escala não muda de lugar quando entra ou sai alguém.
function fixarPosicoes() {
  for (const s of temSetores() ? [...S.setores, null] : [null]) {
    const L = regrasDoSetor(S, temSetores() ? s || {} : null), F = S.funcs.filter(f => !temSetores() || setorDe(f) === s), falta = v => v === undefined || v === null || v === "";
    const igual = (a, b) => (a.cargo || "") === (b.cargo || "") && (a.turno || "") === (b.turno || "");
    const menosUsado = (f, campo, n) => { const u = Array(n).fill(0); for (const g of F) if (g !== f && !falta(g[campo])) u[((+g[campo]) % n + n) % n] += igual(f, g) ? 1000 : 1; return u.indexOf(Math.min(...u)); };
    if (L.metodo === "ciclo" && L.ciclo && L.ciclo.length) {
      if (F.every(f => falta(f.fase))) { const r = fasesAuto(F, L.ciclo.length); F.forEach(f => f.fase = r[f.id]); }
      else for (const f of F) if (falta(f.fase)) f.fase = menosUsado(f, "fase", L.ciclo.length);
    } else if (L.abre[6]) {
      const n = f => falta(f.domingoCada) ? +L.domingoCada || 0 : +f.domingoCada, cont = {}, novos = F.every(f => falta(f.vezDomingo));
      const ordem = F.slice().sort((a, b) => ((a.cargo || "") + "|" + (a.turno || "")).localeCompare((b.cargo || "") + "|" + (b.turno || "")));
      for (const f of ordem) if (n(f) && falta(f.vezDomingo)) f.vezDomingo = novos ? (cont[n(f)] = (cont[n(f)] ?? -1) + 1) % n(f) : menosUsado(f, "vezDomingo", n(f));
    }
  }
}

// ----- ficha -----
function abrirFicha(id) {
  const f = funcPorId(id), L = regrasDe(f), nf = f.naoFolga || [], s = setorDe(f), metodo = (R.setores.find(x => x.gente.includes(id)) || {}).metodo, turnos = listaTurnos();
  const set = (k, v = "this.value") => `onchange="setFunc('${id}','${k}',${v});abrirFicha('${id}')"`, num = "this.value===''?'':+this.value";
  const seqs = [0, 1, 2, 3, 4, 5, 6].filter(w => L.abre[w] && w !== +L.rodizio && (!L.diasFolga || L.diasFolga[w]));
  document.getElementById("modal").innerHTML = `<div class="fundo" onclick="if(event.target===this)fecharModal()"><div class="janela ficha"><h2>${esc(f.nome)}</h2>
    <datalist id="lsCargosF">${listaCargos().map(c => `<option value="${esc(c)}">`).join("")}</datalist>
    <div class="campos">
      <label>Nome<input type="text" value="${esc(f.nome)}" ${set("nome", "this.value.trim()||'Sem nome'")}></label>
      ${temSetores() ? `<label>Setor<select ${set("setor")}>${opcoes([...S.setores.map(x => [x.id, x.nome]), ["", "Sem setor"]], s ? s.id : "")}</select></label>` : ""}
      <label>Cargo<input type="text" list="lsCargosF" value="${esc(f.cargo || "")}" placeholder="Opcional" ${set("cargo", "this.value.trim()")}></label>
      ${turnos.length ? `<label>Turno<select ${set("turno")}>${opcoes([["", "Sem turno"], ...turnos.map(t => [t.id, t.nome])], f.turno)}</select></label>` : ""}
      <label>Horas por dia<input type="number" min="1" max="24" step="any" value="${f.horas}" ${set("horas", "+this.value||0")}></label>
      <label>Horário (aparece no cartão)<input type="text" value="${esc(f.horario || "")}" placeholder="Ex.: 08h–17h" ${set("horario")}></label>
      ${metodo === "ciclo" && L.ciclo ? `<label>Começa no dia do ciclo<input type="number" min="1" max="${L.ciclo.length}" value="${(+f.fase || 0) + 1}" ${set("fase", `((+this.value-1)%${L.ciclo.length}+${L.ciclo.length})%${L.ciclo.length}`)}></label>` : ""}
      ${metodo === "sequencia" ? `<label>1ª folga da semana<select ${set("seq", "+this.value")}>${opcoes(seqs.map(w => [w, DIAS_SEM[w]]), f.seq)}</select></label>` : ""}
      <label>Admissão<input type="date" value="${f.admissao || ""}" ${set("admissao")}></label>
      <label>Desligamento<input type="date" value="${f.desligamento || ""}" ${set("desligamento")}></label>
      <label>Cor<input type="color" value="${f.cor}" ${set("cor")}></label>
    </div>
    ${metodo === "ciclo" ? `<p class="ajuda" style="margin-top:12px">Esta pessoa segue o ciclo do setor. Para mudar um dia só, lance uma folga ou um trabalho combinado.</p>` : `<h4>Regras só desta pessoa</h4>
    <div class="campos"><label>Dias de trabalho por semana<input type="number" min="1" max="7" placeholder="${L.diasTrabalho} (padrão)" value="${f.diasTrabalho || ""}" ${set("diasTrabalho", num)}></label>
      ${L.abre[6] ? `<label>Semanas entre domingos de folga<input type="number" min="0" max="12" placeholder="${L.domingoCada || "sem regra"}" value="${f.domingoCada ?? ""}" ${set("domingoCada", num)}></label>` : ""}</div>
    <div class="linha" style="margin-top:10px">Não pode folgar: ${DIAS_SEM.map((x, i) => L.abre[i] ? `<label><input type="checkbox" ${nf[i] ? "checked" : ""} onchange="setNaoFolga('${id}',${i},this.checked)"> ${x.slice(0, 3)}</label>` : "").join(" ")}</div>`}
    ${+L.turnoSemanas && f.turno && metodo !== "ciclo" ? `<div class="linha"><label><input type="checkbox" ${f.turnoFixo ? "checked" : ""} onchange="setFunc('${id}','turnoFixo',this.checked)"> Turno fixo (não entra no rodízio de turnos)</label></div>` : ""}
    <div class="linha" style="justify-content:space-between;margin-top:16px"><button class="btn perigo" onclick="removerFunc('${id}')">Excluir</button><div class="linha" style="margin:0"><button class="btn claro" onclick="abrirCartao('${id}')">Ver cartão</button><button class="btn" onclick="fecharModal()">Pronto</button></div></div></div></div>`;
}

// ----- importar lista (colada do Excel ou arquivo .csv) -----
function abrirImportar() {
  document.getElementById("modal").innerHTML = `<div class="fundo"><div class="janela" style="width:min(760px,94vw)"><h2>Importar lista de pessoas</h2>
    <p class="ajuda">Copie do Excel ou do Google Planilhas e cole abaixo, uma pessoa por linha, nesta ordem: <b>Nome, Setor, Cargo, Turno, Horas por dia, Horário</b>. Só o nome é obrigatório. Setores e turnos que ainda não existem são criados.</p>
    <textarea id="impTxt" style="min-height:190px" placeholder="Ana Souza;Vendas;Caixa;Manhã;8;08h–17h&#10;Bruno Lima;Estoque;Repositor;Tarde;8" oninput="previaImportar()"></textarea>
    <div class="linha" style="margin-top:8px"><label class="btn claro">Abrir arquivo .csv<input type="file" accept=".csv,.txt,text/csv,text/plain" style="display:none" onchange="this.files[0]&&lerTexto(this.files[0]).then(t=>{impTxt.value=t;previaImportar()})"></label><span id="impPrevia" class="fraco"></span></div>
    <div class="linha" style="justify-content:flex-end"><button class="btn claro" onclick="fecharModal()">Cancelar</button><button class="btn" onclick="importarLista()">Importar</button></div></div></div>`;
}
async function lerTexto(arq) {
  const b = await arq.arrayBuffer(), t = new TextDecoder("utf-8").decode(b);
  return t.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(b) : t;
}
function lerLista(txt) {
  const linhas = txt.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim()); if (!linhas.length) return [];
  const sep = ["\t", ";", ","].find(s => linhas[0].includes(s)) || ";";
  const l = linhas.map(x => x.split(sep).map(c => c.trim().replace(/^"(.*)"$/, "$1")));
  if (/^(nome|colaborador|funcion[aá]ri)/i.test(l[0][0])) l.shift();
  return l.filter(c => c[0]).map(([nome, setor = "", cargo = "", turno = "", horas = "", horario = ""]) => ({ nome, setor, cargo, turno, horas: parseFloat(horas.replace(",", ".")) || 8, horario }));
}
function previaImportar() {
  const l = lerLista(document.getElementById("impTxt").value), u = k => new Set(l.map(x => x[k]).filter(Boolean)).size;
  document.getElementById("impPrevia").textContent = l.length ? `${l.length} pessoa(s), ${u("setor")} setor(es), ${u("cargo")} cargo(s), ${u("turno")} turno(s)` : "";
}
function importarLista() {
  const l = lerLista(document.getElementById("impTxt").value);
  if (!l.length) { aviso("Cole a lista primeiro."); return; }
  const igual = (a, b) => semAcento(a).trim() === semAcento(b).trim();
  for (const p of l) {
    const x = { horas: p.horas, horario: p.horario, cargo: p.cargo };
    if (p.setor) { let s = (S.setores = S.setores || []).find(s => igual(s.nome, p.setor)); if (!s) S.setores.push(s = { id: uid("s"), nome: p.setor, regras: {} }); x.setor = s.id; }
    if (p.turno) { let t = (S.loja.turnos = S.loja.turnos || []).find(t => igual(t.nome, p.turno) || igual(t.sigla, p.turno)); if (!t) S.loja.turnos.push(t = { id: uid("t"), nome: p.turno, sigla: siglaLivre(p.turno), ini: "", fim: "" }); x.turno = t.id; }
    criarPessoa(p.nome, x);
  }
  fecharModal(); salvar(); aviso(`${l.length} pessoa(s) importada(s).`);
}
