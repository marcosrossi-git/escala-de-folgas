/*
 * Escala de Folgas — aba Regras: empresa, setores, turnos, cobertura, ciclos e feriados
 * https://github.com/marcosrossi-git/escala-de-folgas · Licença MIT.
 */
"use strict";

// De quem são as regras mostradas: "" = padrão da empresa, ou o id de um setor
let alvoRegras = "";
const setorAlvo = () => (S.setores || []).find(x => x.id === alvoRegras) || null;
const CICLOS = { "12x36 (trabalha um dia, folga o outro)": ["T", "F"], "24x72 (um dia de trabalho, três de folga)": ["T", "F", "F", "F"], "5x1": [..."TTTTTF"], "6x2": [..."TTTTTTFF"], "4x2": [..."TTTTFF"], "4x4": [..."TTTTFFFF"] };
const ehF = c => c === "F";
const METODOS = { sequencia: "em sequência", equilibrada: "equilibrada", ciclo: "ciclo contínuo" };

const setLoja = (k, v) => { S.loja[k] = v; salvar(); };
// mudou o ciclo ou o método: cada pessoa recebe uma nova posição
function reposicionar() { for (const f of S.funcs) if (!alvoRegras || f.setor === alvoRegras) f.fase = ""; }
function setRegra(k, v) {
  const s = setorAlvo(), alvo = s ? (s.regras = s.regras || {}) : S.loja;
  alvo[k] = v;
  if (k === "ciclo" || k === "metodo") reposicionar();
  salvar();
}
function setMetodo(m) {
  const s = setorAlvo(), alvo = s ? (s.regras = s.regras || {}) : S.loja;
  if (m === "ciclo" && !(regrasDoSetor(S, s).ciclo || []).length) alvo.ciclo = ["T", "F"];
  setRegra("metodo", m);
}
function voltarPadrao(...ks) { const s = setorAlvo(); for (const k of ks) delete s.regras[k]; if (ks.includes("metodo")) reposicionar(); salvar(); }
function setRegraDia(k, i, v, base) { const s = setorAlvo(), a = ((s ? (s.regras || {})[k] : S.loja[k]) || base).slice(); a[i] = v; setRegra(k, a); }

async function novoSetor() {
  const nome = await pedirTexto("Nome do setor (ex.: Vendas, Produção, Enfermagem):", "Criar"); if (!nome) return;
  const s = { id: uid("s"), nome, regras: {} };
  if (!temSetores() && S.funcs.length && await perguntar(`Colocar as ${S.funcs.length} pessoas já cadastradas em "${nome}"?`, "Colocar todas", "Deixar sem setor")) {
    S.funcs.forEach(f => f.setor = s.id); s.regras.minimos = S.loja.minimos || []; S.loja.minimos = [];
  }
  (S.setores = S.setores || []).push(s); alvoRegras = s.id; salvar();
}
async function duplicarSetor() {
  const o = setorAlvo(), nome = await pedirTexto(`Nome do novo setor, com as mesmas regras de "${o.nome}":`, "Criar"); if (!nome) return;
  const s = { id: uid("s"), nome, regras: JSON.parse(JSON.stringify(o.regras || {})) }; S.setores.push(s); alvoRegras = s.id; salvar();
}
async function excluirSetor() {
  const s = setorAlvo(), n = S.funcs.filter(f => f.setor === s.id).length;
  if (!await perguntar(`Excluir o setor "${s.nome}"?${n ? ` As ${n} pessoas dele ficam sem setor.` : ""}`, "Excluir")) return;
  S.setores = S.setores.filter(x => x !== s); S.funcs.forEach(f => { if (f.setor === s.id) { f.setor = ""; zerarPosicao(f); } }); alvoRegras = ""; salvar();
}

// ----- turnos (valem para a empresa toda) -----
function siglaLivre(nome) {
  const usadas = listaTurnos().map(t => t.sigla), n = semAcento(nome).toUpperCase().replace(/[^A-Z0-9]/g, "") || "X";
  for (const c of [n[0], ...[...n.slice(1)].map(x => n[0] + x), ..."123456789"]) if (!usadas.includes(c) && c !== "F") return c;
  return n.slice(0, 2);
}
function novosTurnos(lista) {
  S.loja.turnos = S.loja.turnos || [];
  for (const [nome, ini, fim] of lista) if (!S.loja.turnos.some(t => t.nome === nome)) S.loja.turnos.push({ id: uid("t"), nome, sigla: siglaLivre(nome), ini, fim });
  salvar();
}
function setTurno(id, k, v) { turnoPor(id)[k] = v; salvar(); }
function removerTurno(id) {
  S.loja.turnos = S.loja.turnos.filter(t => t.id !== id); S.funcs.forEach(f => { if (f.turno === id) f.turno = ""; });
  for (const r of [S.loja, ...(S.setores || []).map(s => s.regras || {})]) { if (r.minimos) r.minimos = r.minimos.filter(m => m.turno !== id); if (r.ciclo) r.ciclo = r.ciclo.map(c => c === id ? "T" : c); }
  salvar();
}

// ----- cobertura mínima por cargo e turno -----
function minimosAlvo() { const s = setorAlvo(), r = s ? (s.regras = s.regras || {}) : S.loja; return r.minimos = r.minimos || []; }
function addMinimo() { minimosAlvo().push({ cargo: "", turno: "", qtd: 1, dia: Array(7).fill(null) }); salvar(); }
function setMinimo(i, k, v) { minimosAlvo()[i][k] = v; salvar(); }
function setMinimoQ(i, w, v) { const m = minimosAlvo()[i]; m.dia = m.dia || Array(7).fill(null); m.dia[w] = v === "" ? null : +v; salvar(); }
function removerMinimo(i) { minimosAlvo().splice(i, 1); salvar(); }

// ----- ciclo -----
let ciclosProntos = [];
const cicloAtual = () => regrasDoSetor(S, setorAlvo()).ciclo || [];
function mudarCiclo(i) { const ops = ["T", ...listaTurnos().map(t => t.id), "F"], c = cicloAtual().slice(); c[i] = ops[(ops.indexOf(c[i]) + 1) % ops.length]; setRegra("ciclo", c); }
function editorCiclo() {
  const c = cicloAtual(), t = listaTurnos(), trab = c.filter(x => !ehF(x)).length, prontos = Object.entries(CICLOS);
  if (t.length === 2) prontos.push([`6x2 revezando ${t[0].nome} e ${t[1].nome}`, [0, 0, 0, 1, 1, 1].map(i => t[i].id).concat("F", "F")]);
  if (t.length >= 3) prontos.push([`6x2 revezando ${t.slice(0, 3).map(x => x.nome).join(", ")}`, t.slice(0, 3).flatMap(x => [x.id, x.id]).concat("F", "F")]);
  ciclosProntos = prontos.map(x => x[1]);
  return `<div class="linha">Ciclo pronto <select onchange="if(this.value!=='')setRegra('ciclo',ciclosProntos[+this.value].slice())">${opcoes([["", "Personalizado"], ...prontos.map((x, i) => [i, x[0]])], prontos.findIndex(x => x[1].join() === c.join()) >= 0 ? prontos.findIndex(x => x[1].join() === c.join()) : "")}</select></div>
    <div class="linha ciclo">${c.map((x, i) => { const q = turnoPor(x); return `<button class="${ehF(x) ? "f" : ""}" title="Dia ${i + 1}: ${ehF(x) ? "folga" : q ? esc(q.nome) : "trabalho"}. Toque para mudar." onclick="mudarCiclo(${i})"><small>${i + 1}</small>${ehF(x) ? "F" : q ? esc(q.sigla) : "T"}</button>`; }).join("")}
      <button class="mais" title="Acrescentar um dia" aria-label="Acrescentar um dia" onclick="setRegra('ciclo',[...cicloAtual(),'T'])">+</button>${c.length > 2 ? `<button class="mais" title="Tirar o último dia" aria-label="Tirar o último dia" onclick="setRegra('ciclo',cicloAtual().slice(0,-1))">−</button>` : ""}</div>
    <p class="ajuda">Toque em cada dia para mudar: T = trabalha no turno da pessoa, F = folga${t.length ? ", ou a sigla de um turno" : ""}. Ciclo de ${c.length} dias: ${trab} de trabalho e ${c.length - trab} de folga. As pessoas começam em dias diferentes do ciclo, para sempre haver gente (dá para mudar na ficha de cada uma).</p>`;
}

// ----- tela -----
function telaLoja() {
  const s = setorAlvo(); if (!s) alvoRegras = "";
  const st = temSetores(), L = regrasDoSetor(S, s), turnos = listaTurnos(), proprio = k => s && s.regras && s.regras[k] !== undefined;
  const volta = (...ks) => ks.some(proprio) ? ` <button class="link padrao" title="Voltar ao padrão da empresa" onclick="voltarPadrao(${ks.map(k => `'${k}'`).join(",")})">↺ usar o da empresa</button>` : "";
  const part = R.setores.find(x => x.id === alvoRegras), escolhido = L.metodo || "auto", metodo = escolhido !== "auto" ? escolhido : (part && part.metodo) || "sequencia";
  const ciclo = metodo === "ciclo", seq = metodo === "sequencia";
  const n = (k, at = "") => `<input type="number" min="0" value="${L[k] ?? ""}" ${at} onchange="setRegra('${k}',this.value===''?0:+this.value)">`;
  const anos = [...new Set(S.dias.map(x => x.data.slice(0, 4)))].sort();
  const mins = s ? (s.regras || {}).minimos || [] : S.loja.minimos || [];
  return `${S.publicado ? `<div class="card">${faixaFechada()}</div>` : ""}<div class="card"><h2>Empresa</h2>
  <div class="linha">Nome <input type="text" value="${esc(S.loja.nome)}" onchange="setLoja('nome',this.value)"> &nbsp; Escala de <input type="date" value="${S.loja.inicio}" onchange="setLoja('inicio',this.value)"> até <input type="date" value="${S.loja.fim}" onchange="setLoja('fim',this.value)">
    <button class="btn perigo mini" onclick="excluirEmpresa()">Excluir esta empresa</button></div>
  <h3>Turnos</h3>
  <p class="ajuda">Opcional. Com turnos, dá para exigir um número de pessoas em cada período do dia. O horário serve para conferir as 11 horas de descanso entre um dia e o outro.</p>
  ${turnos.length ? `<table class="lista denso"><tr><th>Nome</th><th>Sigla</th><th>Início</th><th>Fim</th><th></th></tr>${turnos.map(t => `<tr><td><input type="text" value="${esc(t.nome)}" onchange="setTurno('${t.id}','nome',this.value)"></td><td><input type="text" maxlength="2" style="width:56px" value="${esc(t.sigla)}" onchange="setTurno('${t.id}','sigla',this.value.toUpperCase()||'X')"></td>
    <td><input type="time" value="${t.ini || ""}" onchange="setTurno('${t.id}','ini',this.value)"></td><td><input type="time" value="${t.fim || ""}" onchange="setTurno('${t.id}','fim',this.value)"></td><td><button class="btn perigo mini" onclick="removerTurno('${t.id}')">Remover</button></td></tr>`).join("")}</table>` : ""}
  <div class="linha" style="margin-top:8px"><button class="btn claro mini" onclick="pedirTexto('Nome do turno:','Criar').then(x=>x&&novosTurnos([[x,'','']]))">+ Turno</button>
    ${turnos.length ? "" : `<button class="btn claro mini" onclick="novosTurnos([['Manhã','06:00','14:00'],['Tarde','14:00','22:00']])">Manhã e tarde</button><button class="btn claro mini" onclick="novosTurnos([['Manhã','06:00','14:00'],['Tarde','14:00','22:00'],['Noite','22:00','06:00']])">Manhã, tarde e noite</button><button class="btn claro mini" onclick="novosTurnos([['Dia','07:00','19:00'],['Noite','19:00','07:00']])">Dia e noite (12h)</button>`}</div>
  </div>
  <div class="card"><div class="linha" style="justify-content:space-between"><h2 style="margin:0">Regras da escala</h2><button class="btn claro" onclick="novoSetor()">+ Setor</button></div>
  ${st ? `<div class="pilulas"><button class="${s ? "" : "on"}" onclick="alvoRegras='';desenhar()">Padrão da empresa</button>${S.setores.map(x => `<button class="${x === s ? "on" : ""}" onclick="alvoRegras='${x.id}';desenhar()">${esc(x.nome)} <small>${S.funcs.filter(f => f.setor === x.id).length}</small></button>`).join("")}</div>
    <p class="ajuda">${s ? "Estas regras valem só para este setor. O que você não mudar aqui segue o padrão da empresa." : "O padrão vale para todos os setores. Escolha um setor acima para dar regras só dele."}</p>` : `<p class="ajuda">Empresa com vários setores? Crie os setores, e cada um passa a ter sua equipe, seu rodízio e suas regras.</p>`}
  ${s ? `<div class="linha">Nome do setor <input type="text" value="${esc(s.nome)}" onchange="setorAlvo().nome=this.value.trim()||'Setor';salvar()"> <button class="btn claro mini" onclick="duplicarSetor()">Duplicar</button> <button class="btn perigo mini" onclick="excluirSetor()">Excluir setor</button></div>` : ""}
  <div class="linha">Abre: ${DIAS_SEM.map((x, i) => `<label><input type="checkbox" ${L.abre[i] ? "checked" : ""} onchange="setRegraDia('abre',${i},this.checked,S.loja.abre)"> ${x}</label>`).join(" ")}${volta("abre")}</div>
  <div class="linha"><label><input type="checkbox" ${L.abreFeriado ? "checked" : ""} onchange="setRegra('abreFeriado',this.checked)"> Funciona também nos feriados (hospital, indústria, hotel...)</label>${volta("abreFeriado")}</div>
  <h3>Como as folgas são distribuídas</h3>
  <div class="metodos">${[["auto", "Automático", "O programa escolhe entre os dois métodos seguintes."], ["sequencia", "Em sequência", "A folga avança um dia por semana, com rodízio no sábado. Para equipes pequenas."], ["equilibrada", "Equilibrada", "Escolhe os dias com mais gente. Para equipes grandes, cargos, turnos e 6x1 com domingo."], ["ciclo", "Ciclo contínuo", "12x36, 6x2, 5x1 e revezamento de turnos. Para hospital, portaria e indústria."]]
    .map(([k, a, b]) => `<label class="${escolhido === k ? "on" : ""}"><input type="radio" name="metodo" ${escolhido === k ? "checked" : ""} onchange="setMetodo('${k}')"><b>${a}</b><span>${b}</span></label>`).join("")}</div>
  ${escolhido === "auto" ? `<p class="ajuda">Agora está usando o método <b>${METODOS[metodo]}</b>.</p>` : ""}${volta("metodo", "ciclo")}
  ${ciclo ? editorCiclo() : `<div class="linha">Dias de trabalho por semana ${n("diasTrabalho", 'max="7"')}${volta("diasTrabalho")}
    ${L.abre[6] ? `&nbsp; Folga 1 domingo a cada <input type="number" min="0" max="12" value="${L.domingoCada || ""}" placeholder="—" onchange="setRegra('domingoCada',+this.value)"> semanas${volta("domingoCada")}` : ""}</div>
  ${seq ? `<div class="linha">Dia de folga em rodízio <select onchange="setRegra('rodizio',+this.value)">${opcoes([[-1, "Nenhum"], ...DIAS_SEM.map((x, i) => [i, x])], L.rodizio)}</select>
    ${+L.rodizio >= 0 ? `&nbsp; pessoas por vez <input type="number" min="1" max="50" value="${L.rodizioQtd || 1}" onchange="setRegra('rodizioQtd',+this.value||1)">` : ""}${volta("rodizio", "rodizioQtd")}</div>` : ""}
  <div class="linha">Folgas da semana só nestes dias: ${DIAS_SEM.map((x, i) => L.abre[i] && !(seq && i === +L.rodizio) ? `<label><input type="checkbox" ${!L.diasFolga || L.diasFolga[i] ? "checked" : ""} onchange="setRegraDia('diasFolga',${i},this.checked,S.loja.diasFolga||Array(7).fill(true))"> ${x}</label>` : "").join(" ")}${volta("diasFolga")}</div>
  <div class="linha"><label><input type="checkbox" ${L.feriadoExtra ? "checked" : ""} onchange="setRegra('feriadoExtra',this.checked)"> Feriado é folga extra (na semana com feriado a pessoa continua tendo a folga dela)</label>${volta("feriadoExtra")}</div>
  ${seq ? `<div class="linha"><label><input type="checkbox" ${L.feriadoNaFolga ? "checked" : ""} onchange="setRegra('feriadoNaFolga',this.checked)"> Se o feriado cair no dia de folga da pessoa, ele vale como a folga da semana</label>${volta("feriadoNaFolga")}</div>` : ""}
  ${turnos.length > 1 ? `<div class="linha">Rodízio de turnos: todos mudam de turno a cada <input type="number" min="0" max="52" value="${L.turnoSemanas || ""}" placeholder="—" onchange="setRegra('turnoSemanas',+this.value)"> semanas <span class="fraco">(em branco = turno fixo)</span>${volta("turnoSemanas")}</div>` : ""}`}
  <div class="linha">Limite de horas por semana ${n("limiteHoras")} <span class="fraco">(só confere; ${ciclo ? "no ciclo vale a média" : "0 = não conferir"})</span>${volta("limiteHoras")}</div>
  <h3>Quantas pessoas são necessárias</h3>
  <div class="linha">Mínimo ${s ? "no setor" : st ? "em cada setor" : "por dia"} ${n("minimo")}${volta("minimo")} &nbsp; <span class="fraco">Diferente em algum dia?</span> ${DIAS_SEM.map((x, i) => L.abre[i] ? `<label class="dia">${x.slice(0, 3)} <input type="number" min="0" placeholder="${L.minimo}" value="${(L.minimoDia || [])[i] ?? ""}" onchange="setRegraDia('minimoDia',${i},this.value===''?null:+this.value,Array(7).fill(null))"></label>` : "").join(" ")}${volta("minimoDia")}</div>
  ${st && !s ? `<p class="ajuda">O mínimo por cargo e turno fica em cada setor: escolha o setor acima.</p>` : `<p class="ajuda">Mínimo por cargo e turno, por exemplo 2 caixas de manhã. Em branco num dia, vale a quantidade geral.</p>
  ${mins.length ? `<table class="lista denso"><tr><th>Cargo</th><th>Turno</th><th>Pessoas</th>${DS.map((x, i) => L.abre[i] ? `<th>${x}</th>` : "").join("")}<th></th></tr>${mins.map((m, i) => `<tr><td><select onchange="setMinimo(${i},'cargo',this.value)">${opcoes([["", "Qualquer cargo"], ...listaCargos().map(c => [c, c])], m.cargo)}</select></td><td><select onchange="setMinimo(${i},'turno',this.value)">${opcoes([["", "Qualquer turno"], ...turnos.map(t => [t.id, t.nome])], m.turno)}</select></td>
    <td><input type="number" min="0" value="${m.qtd}" onchange="setMinimo(${i},'qtd',+this.value)"></td>${DS.map((x, w) => L.abre[w] ? `<td><input type="number" min="0" style="width:52px" placeholder="${m.qtd}" value="${(m.dia || [])[w] ?? ""}" onchange="setMinimoQ(${i},${w},this.value)"></td>` : "").join("")}<td><button class="btn perigo mini" onclick="removerMinimo(${i})">Remover</button></td></tr>`).join("")}</table>` : ""}
  <div class="linha" style="margin-top:8px"><button class="btn claro mini" onclick="addMinimo()">+ Mínimo por cargo ou turno</button>${listaCargos().length ? "" : `<span class="fraco">Os cargos vêm da ficha de cada pessoa, na aba Equipe.</span>`}</div>`}
  </div>
  <div class="card"><h2>Feriados e dias especiais</h2>
  <p class="ajuda">Busque os feriados nacionais pela internet e importe os da sua cidade com um arquivo .ics (procure "feriados [sua cidade] ics"). Nacionais e municipais entram como "fecha"; facultativos (Carnaval, Corpus Christi...) entram como "abre". Depois é só ajustar cada linha.${st ? " Setores marcados como \"funciona também nos feriados\" trabalham normalmente." : ""}</p>
  <div class="linha"><button class="btn" onclick="buscarNacionais(+anoNac.value)">Buscar feriados nacionais de</button>
    <input type="number" id="anoNac" value="${S.loja.inicio.slice(0, 4)}" min="2000" max="2100" style="width:90px"></div>
  <div class="linha"><label class="btn">Importar arquivo .ics<input type="file" accept=".ics,text/calendar" multiple style="display:none" onchange="importarIcs(this.files);this.value=''"></label>
    <span class="fraco">ou lance um dia:</span> <input type="date" id="dD"> <input type="text" id="dN" placeholder="Nome"> <select id="dT">${opcoes(Object.entries(TIPOS_DIA))}</select>
    <button class="btn" onclick="if(!dD.value){aviso('Informe a data.');return;} setDiaLoja(dD.value,dT.value,dN.value)">+ Lançar</button></div>
  <table class="lista"><tr><th>Data</th><th>Dia</th><th>Nome</th><th>Origem</th><th>O que acontece</th><th></th></tr>
  ${S.dias.map(x => `<tr style="${x.data < S.loja.inicio || x.data > S.loja.fim ? "opacity:.45" : ""}"><td>${brAno(x.data)}</td><td>${DIAS_SEM[wd(x.data)]}</td><td>${esc(x.nome)}</td><td class="fraco">${esc((x.cat || "").toLowerCase() || x.origem)}</td>
    <td><select onchange="setDiaLoja('${x.data}',this.value,${esc(JSON.stringify(x.nome))})">${opcoes(Object.entries(TIPOS_DIA), x.tipo)}</select></td>
    <td><button class="btn perigo mini" onclick="setDiaLoja('${x.data}','','')">Remover</button></td></tr>`).join("")}
  </table>
  <p class="ajuda" style="margin-top:8px">Linhas apagadas estão fora do período da escala. Anos cadastrados: ${anos.join(", ") || "nenhum"}.</p></div>`;
}
