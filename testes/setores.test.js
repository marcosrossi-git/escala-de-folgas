// Testes da versão 3: setores, cargos, turnos e escalas contínuas (ciclos)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { gerarEscala, fecharEscala, dimensionar, wd, add } = require("../motor.js");

const TODOS = Array(7).fill(true);
const gente = (n, setor, extra = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: `${setor}${i}`, nome: `${setor} ${i}`, horas: 8, seq: i % 6, setor, ...extra(i) }));
const empresa = (loja, setores, funcs, x = {}) => ({
  loja: { nome: "Empresa", inicio: "2027-01-04", fim: "2027-12-31", abre: TODOS, minimo: 0, diasTrabalho: 5, rodizio: -1, feriadoExtra: true, limiteHoras: 44, ...loja },
  setores, funcs, excecoes: [], trocas: [], dias: [], ...x });
const T3 = [{ id: "m", nome: "Manhã", sigla: "M", ini: "06:00", fim: "14:00" }, { id: "t", nome: "Tarde", sigla: "T", ini: "14:00", fim: "22:00" }, { id: "n", nome: "Noite", sigla: "N", ini: "22:00", fim: "06:00" }];
const conta = (R, cfg, d, teste) => cfg.funcs.filter(f => R.dias[d].st[f.id] === "Trabalha" && teste(f, R.dias[d].turno[f.id])).length;

test("setores: cada um tem suas regras, e um não interfere no outro", () => {
  const vendas = gente(4, "v"), escritorio = gente(3, "e");
  const setores = [{ id: "v", nome: "Vendas", regras: { abre: [true, true, true, true, true, true, false], rodizio: 5, minimo: 2 } },
    { id: "e", nome: "Escritório", regras: { abre: [true, true, true, true, true, false, false], minimo: 2 } }];
  const cfg = empresa({}, setores, [...vendas, ...escritorio]), R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  assert.equal(R.dias["2027-01-09"].st.e0, "Fechada regular");
  assert.equal(R.dias["2027-01-09"].loja, "Aberta");
  // igual a calcular o setor sozinho
  const so = gerarEscala({ ...cfg, setores: [setores[0]], funcs: vendas });
  for (const d in so.dias) for (const f of vendas) assert.equal(R.dias[d].st[f.id], so.dias[d].st[f.id]);
});

test("setores: rodízio de sábado separado em cada setor", () => {
  const abre = [true, true, true, true, true, true, false], regras = { abre, rodizio: 5, minimo: 2 };
  const R = gerarEscala(empresa({}, [{ id: "a", nome: "A", regras }, { id: "b", nome: "B", regras }], [...gente(3, "a"), ...gente(3, "b")]));
  assert.deepEqual(R.avisos, []);
  assert.deepEqual(R.semanas.slice(0, 3).map(s => s.rodizio), [["a0", "b0"], ["a1", "b1"], ["a2", "b2"]]);
});

test("quem não tem setor entra em 'Sem setor', com as regras da empresa", () => {
  const R = gerarEscala(empresa({ minimo: 1 }, [{ id: "a", nome: "A", regras: {} }], [...gente(3, "a"), { id: "x", nome: "X", horas: 8, seq: 0 }, { id: "y", nome: "Y", horas: 8, seq: 2, setor: "apagado" }]));
  assert.equal(R.setores.length, 2);
  assert.equal(R.setores[1].nome, "Sem setor");
  assert.deepEqual(R.setores[1].gente, ["x", "y"]);
});

test("mínimo por cargo e turno: supermercado de 20 pessoas, 6x1, domingo a cada 3", () => {
  const cargos = ["Caixa", "Vendedor", "Estoque"];
  const funcs = gente(20, "s", i => ({ cargo: cargos[i < 9 ? 0 : i < 15 ? 1 : 2], turno: i % 2 ? "t" : "m", horas: 7.33 }));
  const minimos = [{ cargo: "Caixa", turno: "m", qtd: 2 }, { cargo: "Caixa", turno: "t", qtd: 2 }, { cargo: "Vendedor", turno: "", qtd: 3 }, { cargo: "Estoque", turno: "", qtd: 2 }, { cargo: "Vendedor", turno: "", qtd: 0, dia: [null, null, null, null, null, 4, null] }];
  const cfg = empresa({ diasTrabalho: 6, domingoCada: 3, turnos: T3, minimo: 10 }, [{ id: "s", nome: "Loja", regras: { minimos } }], funcs), R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  for (const d in R.dias) {
    for (const t of ["m", "t"]) assert.ok(conta(R, cfg, d, (f, q) => f.cargo === "Caixa" && q === t) >= 2, d);
    assert.ok(conta(R, cfg, d, f => f.cargo === "Vendedor") >= (wd(d) === 5 ? 4 : 3), d);
    assert.ok(conta(R, cfg, d, f => f.cargo === "Estoque") >= 2, d);
  }
});

test("mínimo por cargo também vale no método em sequência", () => {
  const cfg = empresa({ metodo: "sequencia", minimo: 3, rodizio: 5, abre: [true, true, true, true, true, true, false], minimos: [{ cargo: "Gerente", turno: "", qtd: 1 }] },
    [], gente(6, "x", i => ({ cargo: i < 2 ? "Gerente" : "Vendedor", seq: i < 2 ? 0 : i })));
  const R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  for (const d in R.dias) if (R.dias[d].loja === "Aberta") assert.ok(conta(R, cfg, d, f => f.cargo === "Gerente") >= 1, d);
});

test("cobertura impossível é avisada", () => {
  const R = gerarEscala(empresa({ minimos: [{ cargo: "Caixa", turno: "", qtd: 3 }] }, [], gente(4, "x", i => ({ cargo: i < 2 ? "Caixa" : "Outro" }))));
  assert.ok(R.avisos.some(a => a.includes("Cobertura impossível")));
  assert.ok(R.dias["2027-01-04"].faltam[0].min === 3);
});

test("hospital 12x36: dia sim, dia não, com dia e noite cobertos e aberto em feriado", () => {
  const turnos = [{ id: "d", nome: "Dia", sigla: "D", ini: "07:00", fim: "19:00" }, { id: "n", nome: "Noite", sigla: "N", ini: "19:00", fim: "07:00" }];
  const funcs = gente(16, "h", i => ({ horas: 12, turno: i % 2 ? "n" : "d", cargo: i < 4 ? "Enfermeiro" : "Técnico" }));
  const minimos = [{ cargo: "Enfermeiro", turno: "d", qtd: 1 }, { cargo: "Enfermeiro", turno: "n", qtd: 1 }, { cargo: "Técnico", turno: "d", qtd: 3 }, { cargo: "Técnico", turno: "n", qtd: 3 }];
  const cfg = empresa({ turnos }, [{ id: "h", nome: "UTI", regras: { metodo: "ciclo", ciclo: ["T", "F"], abreFeriado: true, minimos } }], funcs, { dias: [{ data: "2027-12-25", nome: "Natal", tipo: "feriado" }] });
  const R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  assert.equal(R.dias["2027-12-25"].loja, "Aberta");
  for (const f of funcs) for (const d in R.dias) { const a = R.dias[add(d, 1)]; if (a) assert.notEqual(R.dias[d].st[f.id], a.st[f.id], `${f.id} ${d}`); }
});

test("indústria: 4 turmas em 6x2 com turno rotativo cobrem manhã, tarde e noite todo dia", () => {
  const ciclo = ["m", "m", "t", "t", "n", "n", "F", "F"];
  const cfg = empresa({ turnos: T3 }, [{ id: "p", nome: "Produção", regras: { metodo: "ciclo", ciclo, abreFeriado: true, limiteHoras: 44, minimos: T3.map(x => ({ cargo: "", turno: x.id, qtd: 3 })) } }], gente(12, "p", () => ({ horas: 8 })));
  const R = gerarEscala(cfg);
  assert.deepEqual(R.avisos, []);
  for (const d in R.dias) for (const t of ["m", "t", "n"]) assert.equal(conta(R, cfg, d, (f, q) => q === t), 3, `${d} ${t}`);
});

test("ciclo: cadastrar mais gente com a fase gravada não muda a escala de quem já estava", () => {
  const base = gente(4, "p", i => ({ fase: i * 2 })), regras = { metodo: "ciclo", ciclo: ["T", "T", "T", "T", "F", "F", "F", "F"] };
  const a = gerarEscala(empresa({}, [{ id: "p", nome: "P", regras }], base)), b = gerarEscala(empresa({}, [{ id: "p", nome: "P", regras }], [...gente(1, "q", () => ({ setor: "p", fase: 3 })), ...base]));
  for (const d in a.dias) for (const f of base) assert.equal(a.dias[d].st[f.id], b.dias[d].st[f.id]);
});

test("descanso de 11 horas: avisa quando o turno seguinte começa cedo demais", () => {
  const R = gerarEscala(empresa({ turnos: T3 }, [{ id: "p", nome: "P", regras: { metodo: "ciclo", ciclo: ["t", "m", "F"] } }], gente(3, "p")));
  assert.ok(R.alertas.some(a => a.tipo === "descanso" && a.msg.includes("8h de descanso")));
});

test("turno em rodízio: a pessoa muda de turno a cada N semanas e a cobertura se mantém", () => {
  const cfg = empresa({ turnos: T3.slice(0, 2), turnoSemanas: 2, abre: [true, true, true, true, true, true, false], minimos: [{ cargo: "", turno: "m", qtd: 2 }, { cargo: "", turno: "t", qtd: 2 }] }, [], gente(8, "x", i => ({ turno: i % 2 ? "t" : "m" })));
  const R = gerarEscala(cfg), q = ds => ds.map(d => R.dias[d].turno.x0 || "").filter(Boolean);
  assert.deepEqual(R.avisos, []);
  assert.ok(q(["2027-01-04", "2027-01-05", "2027-01-12"]).every(t => t === "m"));
  assert.ok(q(["2027-01-18", "2027-01-19", "2027-01-26"]).every(t => t === "t"));
});

test("trabalho combinado: a folga não cai naquele dia", () => {
  const base = empresa({ metodo: "equilibrada", minimo: 2 }, [], gente(6, "x")), antes = gerarEscala(base);
  const d = Object.keys(antes.dias).find(d => antes.dias[d].st.x0 === "Folga");
  for (const loja of [{}, { metodo: "sequencia" }, { metodo: "ciclo", ciclo: ["T", "T", "F"] }]) {
    const st = { ...base, loja: { ...base.loja, ...loja }, excecoes: [{ id: "1", func: "x0", tipo: "trabalho", de: d, ate: d }] };
    assert.equal(gerarEscala(st).dias[d].st.x0, "Trabalha", JSON.stringify(loja));
  }
});

test("troca entre setores diferentes é recusada com aviso", () => {
  const R = gerarEscala(empresa({}, [{ id: "a", nome: "A", regras: {} }, { id: "b", nome: "B", regras: {} }], [...gente(3, "a"), ...gente(3, "b")], { trocas: [{ id: "t", semana: "2027-02-01", a: "a0", b: "b0" }] }));
  assert.ok(R.alertas.some(a => a.tipo === "troca" && a.msg.includes("setores diferentes")));
});

test("empresa grande: 400 pessoas em 10 setores calcula rápido, e o cache devolve o mesmo resultado", () => {
  const setores = Array.from({ length: 10 }, (_, k) => ({ id: "s" + k, nome: "Setor " + k, regras: k % 2 ? { metodo: "ciclo", ciclo: ["T", "F"] } : { metodo: "equilibrada", minimo: 20, domingoCada: 3 } }));
  const st = empresa({}, setores, setores.flatMap(s => gente(40, s.id))), cache = new Map();
  const t = Date.now(), a = gerarEscala(st, cache), ms = Date.now() - t;
  assert.ok(ms < 15000, ms + "ms");
  assert.deepEqual(a.avisos, []);
  assert.deepEqual(gerarEscala(st, cache).dias, a.dias);
  st.funcs[0].nome = "Outro"; assert.deepEqual(gerarEscala(st, cache).dias, a.dias);
});

test("exemplos prontos: abrem sem regra impossível e com todo mundo em algum setor", () => {
  const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
  const ctx = vm.createContext({ add });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "exemplos.js"), "utf8") + ";this.E = EXEMPLOS;", ctx);
  for (const k of ["mercado", "hospital", "industria"]) {
    const R = gerarEscala(ctx.E[k].fazer()), tipos = new Set(R.alertas.filter(a => a.nivel === "erro").map(a => a.tipo));
    assert.ok(!R.setores.some(s => s.id === ""), k);
    for (const t of tipos) assert.equal(t, "cobertura", `${k}: ${t}`);      // no hospital, as férias de propósito deixam alguns dias com falta
    if (k !== "hospital") assert.equal(tipos.size, 0, k);
  }
});

test("equilibrada: quem volta das férias no domingo não recebe duas folgas num dia só", () => {
  const R = gerarEscala(empresa({ metodo: "equilibrada", minimo: 2 }, [], gente(6, "x"), { excecoes: [{ id: "1", func: "x0", tipo: "ferias", de: "2027-03-01", ate: "2027-03-20" }] }));
  assert.deepEqual(R.avisos, []);
});

// ---------- versão 3.1 ----------
const iguais = (a, b, quem, filtro = () => true) => { for (const d in a.dias) if (filtro(d)) for (const id of quem) assert.equal(`${a.dias[d].st[id]} ${a.dias[d].turno[id] || ""}`, `${b.dias[d].st[id]} ${b.dias[d].turno[id] || ""}`, `${id} ${d}`); };
const METODOS = {
  sequencia: { abre: [true, true, true, true, true, true, false], rodizio: 5, minimo: 2 }, "sequencia-feriado": { metodo: "sequencia", rodizio: 6, minimo: 2, feriadoNaFolga: true },
  equilibrada: { metodo: "equilibrada", minimo: 3, domingoCada: 3, diasTrabalho: 6 }, ciclo: { metodo: "ciclo", ciclo: ["m", "m", "t", "t", "n", "n", "F", "F"] }, turnos: { metodo: "equilibrada", minimo: 2, turnoSemanas: 2 } };

for (const [nome, regras] of Object.entries(METODOS)) test(`escala fechada (${nome}): fechar não muda nada, nem antes nem depois da data`, () => {
  const funcs = gente(6, "x", i => ({ turno: ["m", "t", "n"][i % 3], horas: 7 }));
  const cfg = empresa({ turnos: T3 }, [{ id: "x", nome: "X", regras }], funcs, { dias: [{ data: "2027-04-21", nome: "Tiradentes", tipo: "feriado" }], trocas: [{ id: "t", semana: "2027-02-01", a: "x0", b: "x1" }],
    excecoes: [{ id: "1", func: "x2", tipo: "ferias", de: "2027-03-01", ate: "2027-03-15" }, { id: "2", func: "x3", tipo: "folga", de: "2027-01-23", ate: "2027-01-23" }] });
  const antes = gerarEscala(cfg), ids = funcs.map(f => f.id);
  for (const data of ["2027-01-20", "2027-03-10", "2027-06-30", "2027-12-31"]) {
    const pub = fecharEscala(cfg, antes, data, 1);
    assert.equal(wd(pub.ate), 6);
    const depois = gerarEscala({ ...cfg, publicado: JSON.parse(JSON.stringify(pub)), trocas: cfg.trocas.map(t => ({ ...t, publicada: t.semana <= pub.ate })) });
    iguais(antes, depois, ids);
  }
});

test("escala fechada: gente nova, férias e regra nova não mexem no que já foi divulgado", () => {
  for (const [nome, regras] of Object.entries(METODOS)) {
    const funcs = gente(6, "x", i => ({ turno: ["m", "t", "n"][i % 3], horas: 7, fase: i }));
    const cfg = empresa({ turnos: T3 }, [{ id: "x", nome: "X", regras }], funcs), antes = gerarEscala(cfg), pub = fecharEscala(cfg, antes, "2027-06-30", 1);
    const outra = { ...cfg, publicado: pub, setores: [{ id: "x", nome: "X", regras: { ...regras, minimo: 1, ciclo: regras.ciclo && ["m", "F"] } }], funcs: [{ id: "n", nome: "Nova", horas: 8, seq: 0, setor: "x", admissao: "2027-05-03" }, ...funcs], excecoes: [{ id: "1", func: "x2", tipo: "ferias", de: "2027-06-07", ate: "2027-06-20" }] };
    const depois = gerarEscala(outra);
    iguais(antes, depois, ["x0", "x1", "x3", "x4", "x5"], d => d <= pub.ate);
    assert.equal(depois.dias["2027-06-10"].st.x2, "Férias", nome);
    assert.ok(Object.keys(depois.dias).some(d => d >= "2027-05-03" && d <= pub.ate && depois.dias[d].st.n === "Folga"), `${nome}: quem entrou também tem folga`);
  }
});

test("escala fechada: troca e folga combinada lançadas depois ainda valem", () => {
  const cfg = empresa({ abre: [true, true, true, true, true, true, false], rodizio: 5, minimo: 2 }, [], gente(4, "x")), antes = gerarEscala(cfg), pub = fecharEscala(cfg, antes, "2027-06-30", 1);
  const w = antes.semanas[5], R = gerarEscala({ ...cfg, publicado: pub, trocas: [{ id: "t", semana: w.seg, a: "x0", b: "x1" }] });
  assert.deepEqual(R.semanas[5].folga.x0, w.folga.x1);
  assert.deepEqual(R.semanas[5].folga.x1, w.folga.x0);
});

test("dimensionamento: contas conhecidas", () => {
  const por = (loja, setores, funcs) => dimensionar(empresa(loja, setores, funcs), "2027-01-04");
  // 5x2 aberto 7 dias, 10 pessoas por dia: 70 / 5 = 14
  assert.equal(por({ minimo: 10 }, [], gente(3, "x"))[0].precisa, 14);
  // com 1 domingo de folga a cada 2 semanas, o domingo manda: 10 × 2 = 20
  assert.equal(por({ minimo: 10, domingoCada: 2 }, [], gente(3, "x"))[0].precisa, 20);
  // 12x36 com 3 técnicos de dia e 3 de noite: 6 em cada turno
  const T = [{ id: "d", nome: "Dia" }, { id: "n", nome: "Noite" }], h = por({ turnos: T }, [{ id: "h", nome: "H", regras: { metodo: "ciclo", ciclo: ["T", "F"], minimos: [{ cargo: "Técnico", turno: "d", qtd: 3 }, { cargo: "Técnico", turno: "n", qtd: 3 }] } }], gente(10, "h", i => ({ cargo: "Técnico", turno: i < 4 ? "d" : "n" })));
  assert.deepEqual(h.map(l => [l.tem, l.precisa, l.comFerias]), [[4, 6, 8], [6, 6, 8]]);
  // revezamento MMTTNNFF, 12 por turno: 12 × 8 / 2 = 48, e todos contam para os três turnos
  const p = por({ turnos: T3 }, [{ id: "p", nome: "P", regras: { metodo: "ciclo", ciclo: ["m", "m", "t", "t", "n", "n", "F", "F"], minimos: T3.map(t => ({ cargo: "", turno: t.id, qtd: 12 })) } }], gente(48, "p"));
  assert.deepEqual(p.map(l => [l.tem, l.precisa]), [[48, 48], [48, 48], [48, 48]]);
});

test("dimensionamento: a quantidade indicada é suficiente para a escala sair sem falta", () => {
  for (const [dt, dom, minimo] of [[5, 0, 4], [5, 3, 6], [6, 3, 6], [6, 2, 5], [5, 2, 8]]) {
    const loja = { metodo: "equilibrada", diasTrabalho: dt, domingoCada: dom, minimo }, n = dimensionar(empresa(loja, [], gente(minimo, "x")), "2027-01-04")[0].precisa;
    assert.deepEqual(gerarEscala(empresa(loja, [], gente(n, "x", () => ({ horas: 7 })))).avisos, [], `${dt} dias, domingo ${dom}, mínimo ${minimo}: ${n} pessoas`);
  }
});
