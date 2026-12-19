/*
 * Escala de Folgas — aba Painel: visão gerencial, e fechamento da escala
 * https://github.com/marcosrossi-git/escala-de-folgas · Licença MIT.
 */
"use strict";

// ======================= PAINEL =======================
let diaPainel = "";
const setoresAbertos = new Set();
const ESTADO = { falta: "c-critico", limite: "c-limite", ok: "" };

// dia mostrado: o escolhido, ou hoje, ou o primeiro do mês que tenha escala
function diaDoPainel() {
  if (R.dias[diaPainel] && diaPainel.startsWith(mesAtual)) return diaPainel;
  const h = hoje(); if (h.startsWith(mesAtual) && R.dias[h]) return h;
  return Object.keys(R.dias).filter(d => d.startsWith(mesAtual)).sort()[0] || "";
}
// linhas de cobertura de um setor: o total e cada regra de cargo/turno, com quantos há e quantos precisa em cada dia
function linhasCobertura(s) {
  const gente = s.gente.map(funcPorId).filter(Boolean), val = v => v !== null && v !== undefined && v !== "";
  return (s.loja.minimos || []).map(r => ({
    nome: [r.cargo, (turnoPor(r.turno) || {}).nome].filter(Boolean).join(" · ") || "Setor todo",
    dia: d => { const x = s.dias[d]; if (!x || x.loja !== "Aberta") return null; const v = (r.dia || [])[wd(d)]; return { n: gente.filter(f => x.st[f.id] === "Trabalha" && (!r.cargo || f.cargo === r.cargo) && (!r.turno || x.turno[f.id] === r.turno)).length, min: val(v) ? +v : +r.qtd || 0 }; },
  }));
}
function casaCobertura(c, d, rot) {
  if (!c) return `<td class="c-fech" title="${esc(rot)} · ${br(d)}: fechado"></td>`;
  const e = c.falta || c.n < c.min ? "falta" : c.limite || c.min && c.n === c.min ? "limite" : "ok";
  return `<td class="${ESTADO[e]}" data-d="${d}" title="${esc(rot)} · ${DS[wd(d)]} ${br(d)}: ${c.n} trabalhando${c.min ? `, mínimo ${c.min}` : ""}${c.falta ? ". Falta: " + esc(c.falta) : c.limite ? ". No limite: " + esc(c.limite) : ""}">${e === "falta" ? "⚠" : ""}${c.n}</td>`;
}
function mapaCobertura(y, m) {
  const ds = diasDoMes(y, m), cel = (nome, dia) => ds.map(d => R.dias[d] ? casaCobertura(dia(d), d, nome) : '<td class="c-fora"></td>').join("");
  const corpo = R.setores.filter(s => s.gente.length).map(s => {
    const regras = linhasCobertura(s), aberto = setoresAbertos.has(s.id) || R.setores.length === 1, nome = s.nome || S.loja.nome;
    const total = d => { const x = s.dias[d]; return x && x.loja === "Aberta" ? { n: x.n, min: x.min, falta: x.faltam.map(q => `${q.nome} com ${q.n} de ${q.min}`).join("; "), limite: regras.filter(r => { const c = r.dia(d); return c && c.min && c.n === c.min; }).map(r => r.nome).join("; ") } : null; };
    return `<tr class="grupo"><th class="nome">${regras.length && R.setores.length > 1 ? `<button class="link abre" aria-expanded="${aberto}" aria-label="${aberto ? "Esconder" : "Mostrar"} cargos e turnos de ${esc(nome)}" onclick="setoresAbertos.${aberto ? "delete" : "add"}('${s.id}');desenhar()">${aberto ? "▾" : "▸"}</button>` : ""}<button class="link" title="Ver a escala deste setor" onclick="verSetor('${s.id}')">${esc(nome)}</button></th>${cel(nome, total)}</tr>`
      + (aberto ? regras.map(r => `<tr><th class="nome sub" title="${esc(r.nome)}">${esc(r.nome)}</th>${cel(r.nome, r.dia)}</tr>`).join("") : "");
  }).join("");
  return `<div class="rola"><table class="matriz painel" onclick="const c=event.target.closest('td[data-d]');if(c){diaPainel=c.dataset.d;desenhar()}"><thead><tr><th class="nome">Setor</th>${ds.map(d => `<th class="${wd(d) >= 5 ? "fds" : ""}${d === diaDoPainel() ? " hoje" : ""}" onclick="diaPainel='${d}';desenhar()">${+d.slice(8)}<small>${DL[wd(d)]}</small></th>`).join("")}</tr></thead><tbody>${corpo}</tbody></table></div>
    <div class="leg-matriz"><span><b class="c-critico">⚠2</b> Falta gente</span><span><b class="c-limite">3</b> No limite: se alguém faltar, falta gente</span><span><b>5</b> Com folga</span><span><b class="c-fech">&nbsp;</b> Fechado</span></div>`;
}
function verSetor(id) { limparFiltro(); if (temSetores()) filtro.setor = id || "-"; irPara("escala"); }

// quantas pessoas há em cada hora do dia, contando quem virou a noite do dia anterior
function porHora(d) {
  const min = h => +h.slice(0, 2) + h.slice(3) / 60, h = Array(24).fill(0);
  for (const [dia, desloca] of [[d, 0], [R.dias[add(d, -1)] ? add(d, -1) : d, 24]]) for (const id of Object.values(R.dias[dia].turno)) {   // no 1º dia da escala, supõe a noite anterior igual
    const t = turnoPor(id); if (!t || !t.ini || !t.fim) continue;
    const a = min(t.ini) - desloca, b = min(t.fim) + (min(t.fim) <= min(t.ini) ? 24 : 0) - desloca;
    for (let i = 0; i < 24; i++) if (a <= i + .5 && b > i + .5) h[i]++;
  }
  return h;
}
function cartaoPorHora(d) {
  if (!listaTurnos().some(t => t.ini && t.fim)) return "";
  const h = porHora(d), max = Math.max(...h); if (!max) return "";
  return `<div class="card"><h2>Pessoas por hora em ${br(d)}</h2><p class="ajuda">Conta quem tem turno com horário, na empresa toda.</p>
    <div class="horas" role="img" aria-label="Pessoas trabalhando em cada hora: ${h.map((n, i) => `${i}h ${n}`).join(", ")}">${h.map((n, i) => `<div title="${i}h às ${i + 1}h: ${n} ${n === 1 ? "pessoa" : "pessoas"}"><span>${n !== h[i - 1] ? n : ""}</span><i style="height:${Math.round(n / max * 110)}px"></i><small>${i % 3 ? "" : i + "h"}</small></div>`).join("")}</div></div>`;
}
function cartaoDimensionamento() {
  const l = dimensionar(S, diaDoPainel() || S.loja.inicio);
  if (!l.length) return `<div class="card"><h2>Tamanho da equipe</h2><p class="ajuda">Informe na aba Regras o mínimo de pessoas, e aqui aparece quantas você precisa ter para cobrir folgas e férias.</p></div>`;
  return `<div class="card"><h2>Tamanho da equipe</h2><p class="ajuda">Quantas pessoas são necessárias para cumprir o mínimo e ainda dar todas as folgas. "Com férias" já conta um mês de férias por pessoa no ano. É uma estimativa para planejar contratações.</p>
    <table class="lista dim"><tr>${temSetores() ? "<th>Setor</th>" : ""}<th>Função</th><th>Tem</th><th>Precisa</th><th>Com férias</th><th>Situação</th></tr>${l.map(x => `<tr>${temSetores() ? `<td>${esc(x.nomeSetor)}</td>` : ""}<td>${esc(x.nome)}</td><td>${x.tem}</td><td>${x.precisa}</td><td>${x.comFerias}</td><td>${x.tem < x.precisa ? `<b class="sit falta">⚠ ${x.precisa - x.tem === 1 ? "falta 1" : "faltam " + (x.precisa - x.tem)}</b>` : x.tem < x.comFerias ? `<b class="sit limite">! aperta nas férias</b>` : `<span class="sit">✓ suficiente</span>`}</td></tr>`).join("")}</table></div>`;
}
function cartaoJustica() {
  const faixa = v => { const a = Math.min(...v), b = Math.max(...v); return a === b ? `${a}` : `${a} a ${b}`; };
  const linhas = R.setores.map(s => {
    const g = s.gente.map(funcPorId).filter(f => f && !f.admissao && !f.desligamento && R.stats[f.id]), st = g.map(f => R.stats[f.id]); if (g.length < 2) return "";
    const sem = st.some(x => x.ausencias) ? " *" : "";
    return `<tr><td>${esc(s.nome || "Equipe")}</td><td>${s.loja.abre[5] ? faixa(st.map(x => x.sabados)) : "fecha"}</td><td>${s.loja.abre[6] ? faixa(st.map(x => x.domingos)) : "fecha"}</td><td>${faixa(st.map(x => x.folgas))}${sem}</td><td>${faixa(st.map(x => x.trab))}${sem}</td></tr>`;
  }).join("");
  return linhas && `<div class="card"><h2>As folgas estão bem divididas?</h2><p class="ajuda">Por pessoa, no período todo: de quem tem menos até quem tem mais. Quanto mais perto os dois números, mais justa a escala.</p>
    <table class="lista"><tr><th>${temSetores() ? "Setor" : "Equipe"}</th><th>Sábados de folga</th><th>Domingos de folga</th><th>Total de folgas</th><th>Dias trabalhados</th></tr>${linhas}</table><p class="ajuda" style="margin:8px 0 0">* Há pessoas com férias, licença ou falta, o que aumenta a diferença.</p></div>`;
}
function cartaoAusencias(d) {
  const fim = add(d, 60), l = S.excecoes.filter(e => ["ferias", "licenca"].includes(e.tipo) && (e.ate || e.de) >= d && e.de <= fim && funcPorId(e.func)).sort((a, b) => a.de.localeCompare(b.de));
  return `<div class="card"><h2>Férias e licenças nos próximos 60 dias</h2>${l.length ? `<table class="lista"><tr><th>Quem</th>${temSetores() ? "<th>Setor</th>" : ""}<th>Tipo</th><th>De</th><th>Até</th></tr>${l.slice(0, 15).map(e => { const f = funcPorId(e.func); return `<tr><td><button class="link" onclick="abrirFicha('${f.id}')">${esc(f.nome)}</button></td>${temSetores() ? `<td>${esc((setorDe(f) || { nome: "Sem setor" }).nome)}</td>` : ""}<td>${TIPOS[e.tipo]}</td><td>${br(e.de)}</td><td>${br(e.ate || e.de)}</td></tr>`; }).join("")}</table>${l.length > 15 ? `<p class="ajuda" style="margin-top:8px">E mais ${l.length - 15}. Veja todas na aba Férias, faltas e trocas.</p>` : ""}` : '<p class="ajuda">Ninguém de férias ou licença.</p>'}</div>`;
}
function telaPainel() {
  if (!S.funcs.length) return boasVindas();
  const [y, m] = mesAtual.split("-").map(Number), d = diaDoPainel(), x = R.dias[d];
  const conta = s => x ? S.funcs.filter(f => s.includes(x.st[f.id])).length : 0, faltaDias = Object.keys(R.dias).filter(k => k.startsWith(mesAtual) && R.setores.some(s => s.dias[k] && s.gente.length && (s.dias[k].faltam.length || s.dias[k].n < s.dias[k].min)));
  const num = (n, t, cls = "") => `<div class="num-painel ${cls}"><b>${n}</b><span>${t}</span></div>`;
  return `<div class="card"><div class="linha" style="justify-content:space-between"><div class="nav"><button class="btn claro" aria-label="Mês anterior" onclick="mudaMes(-1)">◀</button><div class="mes">${NOMES_MES[m - 1]} ${y}</div><button class="btn claro" aria-label="Próximo mês" onclick="mudaMes(1)">▶</button></div>
      ${d ? `<label>Dia <input type="date" value="${d}" min="${S.loja.inicio}" max="${S.loja.fim}" onchange="if(R.dias[this.value]){diaPainel=this.value;mesAtual=this.value.slice(0,7);desenhar()}"></label>` : ""}</div>
    ${x ? `<div class="numeros">${num(conta(["Trabalha"]), `trabalhando ${DS[wd(d)]} ${br(d)}`)}${num(conta(["Folga"]), "de folga")}${num(conta(["Férias", "Licença", "Falta"]), "de férias, licença ou falta")}${num(faltaDias.length ? "⚠ " + faltaDias.length : "✓ 0", faltaDias.length === 1 ? "dia com falta de gente no mês" : "dias com falta de gente no mês", faltaDias.length ? "ruim" : "")}
      <button class="btn claro" onclick="abrirDia('${d}')">Ver quem está em ${br(d)}</button></div>` : '<p class="ajuda">Este mês está fora do período da escala.</p>'}</div>
  <div class="card"><h2>Cobertura do mês</h2><p class="ajuda">Pessoas trabalhando em cada dia. Toque num dia para ver os números dele acima${temSetores() ? ", ou no nome do setor para abrir a escala" : ""}.</p>${mapaCobertura(y, m)}</div>
  <div class="card">${painelAlertas()}</div>
  <div class="duas">${cartaoDimensionamento()}${cartaoJustica()}${d ? cartaoPorHora(d) : ""}${d ? cartaoAusencias(d) : ""}</div>`;
}

// ======================= FECHAR A ESCALA =======================
// O que já foi divulgado para a equipe não muda mais quando entra gente, férias ou regra nova.
function faixaFechada() {
  const p = S.publicado;
  return `<div class="linha fechar">${p ? `<span>🔒 Escala fechada até <b>${brAno(p.ate)}</b>. Mudanças valem depois dessa data.</span><button class="btn claro mini" onclick="abrirFechar()">Mudar data</button><button class="btn claro mini" onclick="reabrirEscala()">Reabrir</button>`
    : `<span class="fraco">Já divulgou a escala para a equipe?</span><button class="btn claro mini" onclick="abrirFechar()">🔒 Fechar a escala até uma data</button>`}</div>`;
}
function abrirFechar() {
  const [y, m] = mesAtual.split("-").map(Number), fimMes = diasDoMes(y, m).pop();
  document.getElementById("modal").innerHTML = `<div class="fundo" onclick="if(event.target===this)fecharModal()"><div class="janela"><h2>Fechar a escala</h2>
    <p class="ajuda">Use depois de divulgar a escala. Até a data escolhida, os dias ficam gravados: cadastrar gente, lançar férias ou mudar uma regra não mexe na folga de mais ninguém. Você ainda pode lançar faltas, folgas e trocas, que valem só para quem foi lançado.</p>
    <div class="linha">Fechar até <input type="date" id="fxData" value="${fimMes > S.loja.fim ? S.loja.fim : fimMes}" min="${S.loja.inicio}" max="${S.loja.fim}"> <span class="fraco">(vai até o domingo dessa semana)</span></div>
    <div class="linha" style="justify-content:flex-end;margin-top:14px"><button class="btn claro" onclick="fecharModal()">Cancelar</button><button class="btn" onclick="fecharAte(fxData.value)">🔒 Fechar</button></div></div></div>`;
}
function fecharAte(data) {
  if (!data || data < S.loja.inicio || data > S.loja.fim) { aviso("Escolha uma data dentro do período da escala."); return; }
  S.publicado = fecharEscala(S, R, data, Date.now());
  for (const t of S.trocas || []) t.publicada = t.semana <= S.publicado.ate;
  fecharModal(); salvar(); aviso(`Escala fechada até ${brAno(S.publicado.ate)}.`);
}
async function reabrirEscala() {
  if (!await perguntar("Reabrir a escala? Os dias já divulgados voltam a ser calculados e podem mudar se a equipe ou as regras mudaram.", "Reabrir")) return;
  delete S.publicado; for (const t of S.trocas || []) delete t.publicada; salvar();
}
// desfaz, nos dias gravados, uma troca que já estava fechada
function destrocarGravado(t) {
  const p = S.publicado; if (!p || !t.publicada) return;
  const a = p.ids.indexOf(t.a), b = p.ids.indexOf(t.b), ciclo = (R.setores.find(s => s.gente.includes(t.a)) || {}).metodo === "ciclo"; if (a < 0 || b < 0) return;
  for (let i = 0; i < 7; i++) { const l = p.dias[add(t.semana, i)]; if (!l) continue; const x = l[a], y = l[b], vira = (eu, outro) => ciclo ? outro : outro === "F" ? "F" : eu === "F" ? "T" : eu; l[a] = vira(x, y); l[b] = vira(y, x); }
  p.em = Date.now();
}
// tira dos dias gravados uma folga combinada que foi removida
function desfolgarGravado(e) {
  const p = S.publicado, i = p ? p.ids.indexOf(e.func) : -1; if (i < 0 || e.tipo !== "folga") return;
  for (const d of Object.keys(p.dias)) if (d >= e.de && d <= (e.ate || e.de) && p.dias[d][i] === "F") p.dias[d][i] = "T";
  p.em = Date.now();
}
