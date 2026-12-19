// Testes do motor da escala. Rode com: npm test  (ou: node --test testes/)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { gerarEscala, add, wd } = require("../motor.js");

const ler = f => JSON.parse(fs.readFileSync(path.join(__dirname, "cenarios", f), "utf8"));

// loja seg–sáb, 3 pessoas, mínimo 2, 5x2 com rodízio de sábado
function lojaBase(extra = {}) {
  return {
    loja: { nome: "Teste", inicio: "2027-01-04", fim: "2027-12-31", abre: [true, true, true, true, true, true, false],
            minimo: 2, diasTrabalho: 5, rodizio: 5, feriadoExtra: true, limiteHoras: 44, ...extra.loja },
    funcs: extra.funcs || [
      { id: "a", nome: "Ana", horas: 8, seq: 0 },
      { id: "b", nome: "Bia", horas: 8, seq: 2 },
      { id: "c", nome: "Carla", horas: 8, seq: 4 },
    ],
    excecoes: extra.excecoes || [],
    dias: extra.dias || [],
    trocas: extra.trocas || [],
  };
}
const folgasDe = (R, id) => Object.keys(R.dias).filter(d => R.dias[d].st[id] === "Folga");

test("regressão: escala real de 3 pessoas (conferida por contabilidade) continua igual", () => {
  const cfg = ler("loja-3-pessoas.json");
  const esperado = ler("loja-3-pessoas.esperado.json");
  const R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  for (const [d, st] of Object.entries(esperado))
    assert.deepEqual(cfg.funcs.map(f => R.dias[d].st[f.id]), st, `dia ${d}`);
});

test("todo dia aberto tem o mínimo de pessoas e ninguém passa de 5 dias por semana", () => {
  const R = gerarEscala(lojaBase());
  assert.deepEqual(R.avisos, []);
  for (const [d, x] of Object.entries(R.dias)) if (x.loja === "Aberta") assert.ok(x.n >= 2, d);
  for (const s of R.semanas) for (const n of Object.values(s.trab)) assert.ok(n <= 5);
});

test("rodízio de sábado segue a ordem da equipe", () => {
  const R = gerarEscala(lojaBase());
  const quem = R.semanas.slice(0, 6).map(s => s.quem);
  assert.deepEqual(quem, ["a", "b", "c", "a", "b", "c"]);
});

test("a folga da semana avança um dia por semana e pausa na semana do sábado", () => {
  const R = gerarEscala(lojaBase());
  const diasB = R.semanas.slice(0, 5).map(s => s.folga.b.map(wd)[0]);
  // Bia: qua (seq), sáb (rodízio), qui, sex, sáb? não: rodízio é a cada 3 semanas
  assert.equal(diasB[0], 2);         // quarta
  assert.equal(diasB[1], 5);         // sábado (vez dela no rodízio)
  assert.equal(diasB[2], 3);         // quinta: continua de onde parou
});

test("feriado conta como folga extra: na semana com feriado cada um ainda folga", () => {
  const R = gerarEscala(lojaBase({ dias: [{ data: "2027-04-21", nome: "Tiradentes", tipo: "feriado" }] }));
  const s = R.semanas.find(x => x.seg === "2027-04-19");
  for (const id of ["a", "b", "c"]) assert.equal(s.folga[id].length, 1);
  assert.equal(R.dias["2027-04-21"].loja, "Feriado");
});

test("folgas só nos dias marcados, em revezamento", () => {
  const cfg = lojaBase({
    loja: { rodizio: -1, minimo: 1, diasFolga: [false, true, true, false, false, false, false] },
    funcs: [{ id: "r", nome: "R", horas: 8, seq: 1 }, { id: "l", nome: "L", horas: 8, seq: 2 }],
  });
  const R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  for (const d of [...folgasDe(R, "r"), ...folgasDe(R, "l")]) assert.ok([1, 2].includes(wd(d)) || R.avisosInfo.some(a => a.includes(d.slice(8, 10) + "/" + d.slice(5, 7))), d);
  const s1 = R.semanas[0].folga, s2 = R.semanas[1].folga;
  assert.equal(wd(s1.r[0]), 1); assert.equal(wd(s1.l[0]), 2);
  assert.equal(wd(s2.r[0]), 2); assert.equal(wd(s2.l[0]), 1);   // alternou
});

test("feriado no dia de folga vale como a folga da semana (opção ligada)", () => {
  const cfg = lojaBase({
    loja: { rodizio: -1, minimo: 1, diasFolga: [false, true, true, false, false, false, false], feriadoNaFolga: true, inicio: "2027-09-06", fim: "2027-09-19" },
    funcs: [{ id: "r", nome: "R", horas: 8, seq: 1 }, { id: "l", nome: "L", horas: 8, seq: 2 }],
    dias: [{ data: "2027-09-07", nome: "Independência", tipo: "feriado" }],
  });
  const R = gerarEscala(cfg);
  const s = R.semanas[0];
  assert.equal(s.folga.r.length, 0);           // o feriado de terça foi a folga dela
  assert.equal(s.folga.l[0], "2027-09-08");    // a outra folga normal
  assert.equal(wd(R.semanas[1].folga.r[0]), 2); // e o revezamento continua
});

test("troca de folga muda só aquela semana", () => {
  const sem = gerarEscala(lojaBase());
  const com = gerarEscala(lojaBase({ trocas: [{ id: "t", semana: "2027-01-11", a: "a", b: "c" }] }));
  const s0 = sem.semanas.find(x => x.seg === "2027-01-11"), s1 = com.semanas.find(x => x.seg === "2027-01-11");
  assert.deepEqual(s1.folga.a, s0.folga.c);
  assert.deepEqual(s1.folga.c, s0.folga.a);
  const depois = d => d >= "2027-01-18";
  for (const d of Object.keys(sem.dias).filter(depois)) assert.deepEqual(com.dias[d].st, sem.dias[d].st, d);
});

test("férias tiram a pessoa da escala e falta não substitui a folga", () => {
  const R = gerarEscala(lojaBase({ excecoes: [
    { id: 1, func: "a", tipo: "ferias", de: "2027-03-01", ate: "2027-03-14" },
    { id: 2, func: "b", tipo: "falta", de: "2027-03-17", ate: "2027-03-17" },
  ] }));
  assert.equal(R.dias["2027-03-03"].st.a, "Férias");
  assert.equal(R.dias["2027-03-17"].st.b, "Falta");
  const s = R.semanas.find(x => x.seg === "2027-03-15");
  assert.equal(s.folga.b.length, 1);
  assert.notEqual(s.folga.b[0], "2027-03-17");
});

test("loja aberta 7 dias com 4 pessoas: 2 folgas por semana e nunca 7 dias seguidos", () => {
  const R = gerarEscala(lojaBase({
    loja: { abre: [true, true, true, true, true, true, true], rodizio: 6 },
    funcs: ["a", "b", "c", "d"].map((id, i) => ({ id, nome: id, horas: 8, seq: i })),
  }));
  assert.deepEqual(R.avisos, []);
  for (const s of R.semanas.slice(1, -1)) for (const id of ["a", "b", "c", "d"]) assert.equal(s.folga[id].length, 2);
});

test("avisa quando não dá para cumprir o mínimo", () => {
  const R = gerarEscala(lojaBase({ funcs: [{ id: "a", nome: "Ana", horas: 8, seq: 0 }, { id: "b", nome: "Bia", horas: 8, seq: 1 }] }));
  assert.ok(R.avisos.length > 0);
});

test("datas: add e wd funcionam na virada de ano", () => {
  assert.equal(add("2026-12-31", 1), "2027-01-01");
  assert.equal(wd("2027-01-04"), 0);
});

// ---------- versão 2 ----------
const quatro = (extra = {}) => ["a", "b", "c", "d"].map((id, i) => ({ id, nome: id.toUpperCase(), horas: 8, seq: i, ...(extra[id] || {}) }));

test("v2 #1: mínimo diferente por dia da semana", () => {
  // sábado precisa de 3, os outros dias de 2
  const R = gerarEscala(lojaBase({ loja: { minimoDia: [null, null, null, null, null, 3, null] }, funcs: quatro() }));
  assert.deepEqual(R.avisos, []);
  for (const [d, x] of Object.entries(R.dias)) if (x.loja === "Aberta") assert.ok(x.n >= (wd(d) === 5 ? 3 : 2), d);
});

test("v2 #1: sem minimoDia vale o mínimo geral (backups antigos)", () => {
  const a = gerarEscala(lojaBase()), b = gerarEscala(lojaBase({ loja: { minimoDia: ["", "", "", "", "", "", ""] } }));
  assert.deepEqual(a.dias, b.dias);
});

test("v2 #2: duas pessoas por vez no rodízio de sábado", () => {
  const R = gerarEscala(lojaBase({ loja: { rodizioQtd: 2 }, funcs: quatro() }));
  assert.deepEqual(R.avisos, []);
  const rod = R.semanas.slice(1, 5).map(s => s.rodizio);
  assert.deepEqual(rod, [["c", "d"], ["a", "b"], ["c", "d"], ["a", "b"]]);
});

test("v2 #3: dias de trabalho por pessoa (meio período 4 dias)", () => {
  const R = gerarEscala(lojaBase({ funcs: quatro({ d: { diasTrabalho: 4 } }) }));
  assert.deepEqual(R.avisos, []);
  for (const s of R.semanas.slice(1, -1)) {
    assert.ok(s.trab.d <= 4, s.seg);
    assert.ok(s.trab.a <= 5, s.seg);
  }
  const s = R.semanas.find(x => x.seg === "2027-03-01");
  assert.equal(s.folga.d.length, 2);
  assert.equal(s.folga.a.length, 1);
});

test("v2 #4: pessoa que não pode folgar em certos dias", () => {
  const R = gerarEscala(lojaBase({ funcs: quatro({ b: { naoFolga: [true, false, false, false, false, true, false] } }) }));
  assert.deepEqual(R.avisos, []);
  const fb = folgasDe(R, "b");
  assert.ok(fb.length > 40);
  assert.ok(fb.every(d => wd(d) !== 0 && wd(d) !== 5), "B nunca folga segunda nem sábado");
  assert.ok(R.semanas.every(s => !s.rodizio.includes("b")));
});

test("v2 #5: loja aberta aos domingos, cada pessoa folga 1 domingo a cada 3", () => {
  const R = gerarEscala(lojaBase({
    loja: { abre: [true, true, true, true, true, true, true], rodizio: 5, domingoCada: 3 },
    funcs: quatro(),
  }));
  assert.deepEqual(R.avisos, []);
  const doms = Object.keys(R.dias).filter(d => wd(d) === 6).sort();
  for (const id of ["a", "b", "c", "d"]) {
    let seguidos = 0;
    for (const d of doms) {
      seguidos = R.dias[d].st[id] === "Trabalha" ? seguidos + 1 : 0;
      assert.ok(seguidos < 3, `${id} trabalhou 3 domingos seguidos até ${d}`);
    }
  }
});

// confere, pessoa por pessoa: nunca 7 dias seguidos e nunca N domingos trabalhados em sequência
function conferePessoas(cfg, R, nDom) {
  const ds = Object.keys(R.dias).sort();
  for (const f of cfg.funcs) {
    let run = 0, dom = 0;
    for (const d of ds) {
      const t = R.dias[d].st[f.id] === "Trabalha";
      run = t ? run + 1 : 0;
      assert.ok(run <= 6, `${f.id}: 7 dias seguidos até ${d}`);
      if (wd(d) === 6) { dom = t ? dom + 1 : 0; const n = f.domingoCada || nDom; if (n) assert.ok(dom < n, `${f.id}: ${dom} domingos seguidos até ${d}`); }
    }
  }
}
test("6x1 com 20 pessoas e loja aberta todo dia: domingo a cada 3 semanas (e a cada 2 para algumas), sem avisos", () => {
  const cfg = lojaBase({
    loja: { abre: Array(7).fill(true), rodizio: -1, diasTrabalho: 6, domingoCada: 3, minimo: 10 },
    funcs: Array.from({ length: 20 }, (_, i) => ({ id: "p" + i, nome: "P" + i, horas: 7.33, seq: i % 7, domingoCada: i < 10 ? 2 : "" })),
  });
  const R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  conferePessoas(cfg, R, 3);
  for (const s of R.semanas.slice(1, -1)) for (const f of cfg.funcs) assert.ok(s.folga[f.id].length >= 1);
});

test("equilibrada: respeita férias, folga combinada e mínimo, e as folgas de domingo não se acumulam", () => {
  const cfg = lojaBase({
    loja: { abre: Array(7).fill(true), rodizio: -1, metodo: "equilibrada", domingoCada: 3, minimo: 5 },
    funcs: Array.from({ length: 12 }, (_, i) => ({ id: "p" + i, nome: "P" + i, horas: 8, seq: i % 7 })),
    excecoes: [{ id: "1", func: "p0", tipo: "ferias", de: "2027-03-01", ate: "2027-03-30" }, { id: "2", func: "p1", tipo: "folga", de: "2027-03-10", ate: "2027-03-10" }],
  });
  const R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  conferePessoas(cfg, R, 3);
  assert.equal(R.dias["2027-03-10"].st.p1, "Folga");
  assert.equal(R.dias["2027-03-15"].st.p0, "Férias");
  for (const [d, x] of Object.entries(R.dias)) if (wd(d) === 6) assert.ok(x.n >= 7, `${d}: ${x.n}`);
});

test("equilibrada: quando não dá, avisa em vez de furar o mínimo", () => {
  const R = gerarEscala(lojaBase({ loja: { metodo: "equilibrada", minimo: 3 } }));
  assert.ok(R.avisos.some(a => a.includes("não coube")));
  for (const x of Object.values(R.dias)) if (x.loja === "Aberta") assert.equal(x.n, 3);
});
