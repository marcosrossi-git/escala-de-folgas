// Testes do link "só consulta": o que entra no link, o que fica de fora e o que acontece com link estragado
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { gerarEscala } = require("../motor.js");
const { empacotar, lerPacote, codificar, decodificar } = require("../consulta.js");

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
  const cfg = exemplo(), R = gerarEscala(cfg), lido = lerPacote(await decodificar(await codificar(pacote(cfg, R))));
  const igual = { "Licença": "Ausente", "Falta": "Ausente", "Fechada": "Feriado" };
  assert.equal(lido.S.loja.nome, "Clínica Ação");
  assert.deepEqual(lido.S.setores.map(s => s.nome), ["Recepção", "Plantão"]);
  const dias = Object.keys(R.dias).filter(d => d <= "2027-02-28");
  assert.deepEqual(Object.keys(lido.R.dias), dias);
  for (const d of dias) for (const f of cfg.funcs) {
    const s = R.dias[d].st[f.id], q = cfg.loja.turnos.find(t => t.id === R.dias[d].turno[f.id]), q2 = lido.S.loja.turnos.find(t => t.id === lido.R.dias[d].turno[f.id]);
    assert.equal(lido.R.dias[d].st[f.id], igual[s] || s, `${d} ${f.id}`);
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
  const cfg = exemplo(), p = pacote(cfg, gerarEscala(cfg)), cod = await codificar(p);
  assert.match(cod, /^[\w-]+$/);
  for (const ruim of [cod.slice(0, -1), cod.slice(0, 80), "", "1E", "0e30E", "9" + cod.slice(1)]) await assert.rejects(async () => lerPacote(await decodificar(ruim)), undefined, ruim.slice(0, 20));
  for (const muda of [{ v: 2 }, { g: [] }, { de: "ontem" }, { ate: "2099-12-31" }, { de: "2027-03-01", ate: "2027-01-01" }]) assert.throws(() => lerPacote({ ...p, ...muda }));
  const mau = lerPacote({ ...p, q: [["M", "Manhã", "<img>", "15:00"]], g: [["x');alert(1)//", "<b>Ana</b>", "red;background:url(x)", "", 99, "", "TF"], ["f1", "Bia", "#fff", "", 0, "", "T"], ["f1", "Cai", "#fff", "", 0, "", "T"]] });
  assert.equal(mau.S.loja.turnos[0].ini, "");
  assert.equal(mau.S.funcs[0].cor, "#374151");
  assert.equal(mau.S.funcs[0].setor, "");
  assert.ok(mau.S.funcs.every(f => /^[\w-]+$/.test(f.id)) && new Set(mau.S.funcs.map(f => f.id)).size === 3);
  // link pequeno que abre num texto gigante
  const bomba = await codificar("a".repeat(2e7));
  if (bomba[0] === "1") { assert.ok(bomba.length < 1e5); await assert.rejects(decodificar(bomba), /tamanho/); }
});
