// Testes do link "só consulta": o que entra no link, o que fica de fora e o que acontece com link estragado
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { gerarEscala } = require("../motor.js");
const { empacotar, lerPacote, codificar, decodificar } = require("../consulta.js");
const { compactar, descompactar } = require("../compacta.js");
const fs = require("node:fs"), path = require("node:path");

const TODOS = Array(7).fill(true);
const exemplo = () => ({
  loja: { nome: "Clínica Ação", inicio: "2027-01-04", fim: "2027-06-30", abre: TODOS, minimo: 0, diasTrabalho: 5, rodizio: -1, feriadoExtra: true, limiteHoras: 44,
    turnos: [{ id: "m", nome: "Manhã", sigla: "M", ini: "07:00", fim: "15:00" }, { id: "n", nome: "Noite", sigla: "N", ini: "19:00", fim: "07:00" }] },
  setores: [{ id: "a", nome: "Recepção", regras: {} }, { id: "b", nome: "Plantão", regras: { metodo: "ciclo", ciclo: ["T", "F"], feriadoAbre: true } }],
  funcs: Array.from({ length: 8 }, (_, i) => ({ id: "f" + i, nome: "Pessoa " + i, cor: "#0F7B6C", horas: 8, seq: i % 6, setor: i < 4 ? "a" : "b", turno: i % 2 ? "m" : "n", cargo: "Atendente" })),
  excecoes: [{ id: "1", func: "f0", tipo: "licenca", de: "2027-01-12", ate: "2027-01-14", obs: "cirurgia no joelho" }, { id: "2", func: "f1", tipo: "falta", de: "2027-01-13", ate: "2027-01-13", obs: "não avisou" }, { id: "3", func: "f2", tipo: "ferias", de: "2027-01-11", ate: "2027-01-20", obs: "viagem" }],
  trocas: [], dias: [{ data: "2027-01-20", nome: "Feriado municipal", tipo: "feriado" }],
});
const pacote = (cfg, R, gente = cfg.funcs) => empacotar(cfg, R, gente, "2027-01-01", "2027-02-28", "2027-01-02");

test("link: quem recebe vê a mesma escala", async () => {
  const cfg = exemplo(), R = gerarEscala(cfg), lido = lerPacote(await decodificar(codificar(pacote(cfg, R)))), idDe = {};
  lido.S.funcs.forEach((f, i) => idDe["f" + i] = f.id);
  const igual = { "Licença": "Ausente", "Falta": "Ausente", "Fechada": "Feriado" };
  assert.equal(lido.S.loja.nome, "Clínica Ação");
  assert.deepEqual(lido.S.setores.map(s => s.nome), ["Recepção", "Plantão"]);
  const dias = Object.keys(R.dias).filter(d => d <= "2027-02-28");
  assert.deepEqual(Object.keys(lido.R.dias), dias);
  for (const d of dias) for (const f of cfg.funcs) {
    const s = R.dias[d].st[f.id], q = cfg.loja.turnos.find(t => t.id === R.dias[d].turno[f.id]), q2 = lido.S.loja.turnos.find(t => t.id === lido.R.dias[d].turno[idDe[f.id]]);
    assert.equal(lido.R.dias[d].st[idDe[f.id]], igual[s] || s, `${d} ${f.id}`);
    assert.equal(q2 && q2.nome, s === "Trabalha" && q ? q.nome : undefined);
  }
  assert.equal(lido.R.dias["2027-01-20"].nome, "Feriado municipal");
});

test("link: motivo de licença, falta e observações não saem do aparelho", () => {
  const cfg = exemplo(), txt = JSON.stringify(pacote(cfg, gerarEscala(cfg)));
  assert.doesNotMatch(txt, /joelho|avisou|viagem|licen|falta/i);
});

test("link: só leva quem foi escolhido e tem escala no período", () => {
  const cfg = exemplo(); cfg.funcs[3].admissao = "2027-05-03";
  const R = gerarEscala(cfg);
  assert.deepEqual(pacote(cfg, R, [cfg.funcs[2]]).g.map(p => p[1]), ["Pessoa 2"]);
  assert.ok(!pacote(cfg, R).g.some(p => p[1] === "Pessoa 3"));
});

test("link: cortado, estragado ou malicioso não passa", async () => {
  const cfg = exemplo(), p = pacote(cfg, gerarEscala(cfg)), cod = codificar(p), abre = async x => lerPacote(await decodificar(x));
  assert.match(cod, /^[A-Za-z0-9]+$/);
  for (let n = 0; n < cod.length; n += 7) await assert.rejects(abre(cod.slice(0, n)), undefined, "cortado em " + n);
  for (const ruim of [cod.slice(0, -1), cod.slice(0, 50) + (cod[50] === "a" ? "b" : "a") + cod.slice(51), "1E", "0e30E", "9" + cod.slice(1), "2"]) await assert.rejects(abre(ruim));
  for (const sujo of [cod + ".", cod + "\n", cod + "&fbclid=1", cod.slice(0, 40) + "\n" + cod.slice(40)]) assert.equal((await abre(sujo)).S.funcs.length, 8);
  for (const muda of [{ v: 2 }, { g: [] }, { de: "ontem" }, { ate: "2099-12-31" }, { de: "2027-03-01", ate: "2027-01-01" }]) assert.throws(() => lerPacote({ ...p, ...muda }));
  const mau = lerPacote({ ...p, q: [["M", "Manhã", "<img>", "15:00"]], g: [["x');alert(1)//", "<b>Ana</b>", "red;background:url(x)", "", 99, "", "TF"], ["f1", "Bia", "#fff", "", 0, "", "T"], ["f1", "Cai", "#fff", "", 0, "", "T"]] });
  assert.equal(mau.S.loja.turnos[0].ini, "");
  assert.equal(mau.S.funcs[0].cor, "#374151");
  assert.equal(mau.S.funcs[0].setor, "");
  assert.ok(mau.S.funcs.every(f => /^[\w-]+$/.test(f.id)) && new Set(mau.S.funcs.map(f => f.id)).size === 3);
  assert.throws(() => descompactar(compactar([1], ["T"]), () => [1e6, 1e6]), /tamanho/);
});

test("link: duas pessoas com o mesmo nome não se misturam", async () => {
  const cfg = exemplo(); cfg.funcs[1].nome = cfg.funcs[0].nome = "Ana 🌻";
  const lido = lerPacote(await decodificar(codificar(pacote(cfg, gerarEscala(cfg)))));
  assert.equal(new Set(lido.S.funcs.map(f => f.id)).size, 8);
  assert.deepEqual(lido.S.funcs.slice(0, 2).map(f => f.nome), ["Ana 🌻", "Ana 🌻"]);
});

// se este teste falhar, os links que as pessoas já receberam pararam de abrir: não mude o esperado, crie outro tipo de link
test("link: os já enviados continuam abrindo", async () => {
  for (const { link, nome, pessoas, folgas } of JSON.parse(fs.readFileSync(path.join(__dirname, "cenarios", "links-enviados.json"), "utf8"))) {
    const { S, R } = lerPacote(await decodificar(link));
    assert.deepEqual([S.loja.nome, S.funcs.length, Object.values(R.dias).reduce((n, x) => n + Object.values(x.st).filter(s => s === "Folga").length, 0)], [nome, pessoas, folgas]);
  }
});

test("compactador: devolve sempre o que recebeu", () => {
  let s = 7; const r = n => (s = Math.imul(s, 1103515245) + 12345 & 0x7fffffff) % n, A = ".TFHXVAabcdefghijklmnopqrstuvwxyz0123456789";
  for (let k = 0; k < 60; k++) {
    const g = 1 + r(9), d = 1 + r(70), linhas = Array.from({ length: g }, () => Array.from({ length: d }, () => A[r(k % 2 ? 3 : A.length)]).join("")), cab = [String.fromCodePoint(...Array.from({ length: r(40) }, () => 32 + r(900))), r(1e6), null];
    assert.deepEqual(descompactar(compactar(cab, linhas), () => [g, d]), { cabecalho: cab, linhas });
  }
});

test("versão igual em todos os arquivos, e todos guardados para uso sem internet", () => {
  const ler = a => fs.readFileSync(path.join(__dirname, "..", a), "utf8"), v = JSON.parse(ler("package.json")).version, html = ler("index.html"), sw = ler("sw.js");
  const usados = [...html.matchAll(/(?:src|href)="([a-z]+\.(?:js|css))(?:\?v=([\d.]+))?"/g)];
  assert.ok(usados.length >= 10);
  for (const [, arq, versao] of usados) { assert.equal(versao, v, arq); assert.ok(sw.includes(`"${arq}"`), arq + " fora do sw.js"); }
  assert.ok(sw.includes(`"v${v}"`) && ler("CHANGELOG.md").match(new RegExp(`^## ${v.replaceAll(".", "\\.")}\\r?$`, "m")));
});
