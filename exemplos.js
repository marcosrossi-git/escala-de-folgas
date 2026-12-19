/*
 * Escala de Folgas — exemplos prontos, com nomes fictícios
 * https://github.com/marcosrossi-git/escala-de-folgas · Licença MIT.
 */
"use strict";

const NOMES_EX = "Ana Bia Caio Duda Eva Fábio Gabi Hugo Iris João Karen Leo Mara Nilo Olga Paulo Rosa Rui Sara Tito Alice Breno Célia Davi Elisa Flávio Glória Heitor Inês Jonas Kelly Lucas Marta Nina Otávio Pedro Rita Samuel Tânia Ugo Vera Wagner Yara Zeca Aldo Berta Ciro Dora Enzo Fátima".split(" ");
const SOBRENOMES_EX = "Almeida Barros Cardoso Dias Esteves Farias Gomes Lopes Martins Nunes Oliveira Pires Queiroz Ramos Souza Teixeira Vieira".split(" ");
const FERIADOS_EX = [["01-01", "Ano Novo"], ["03-26", "Sexta-feira Santa"], ["04-21", "Tiradentes"], ["05-01", "Dia do Trabalho"], ["09-07", "Independência"], ["10-12", "Nossa Senhora Aparecida"], ["11-02", "Finados"], ["11-15", "Proclamação da República"], ["11-20", "Consciência Negra"], ["12-25", "Natal"]];
const CORES_EX = ["#0F7B6C", "#C2410C", "#6D28D9", "#1D4ED8", "#BE185D", "#4D7C0F", "#B45309", "#0E7490", "#7C2D12", "#374151"];
const T_EX = { m: { id: "m", nome: "Manhã", sigla: "M", ini: "06:00", fim: "14:00" }, t: { id: "t", nome: "Tarde", sigla: "T", ini: "14:00", fim: "22:00" }, n: { id: "n", nome: "Noite", sigla: "N", ini: "22:00", fim: "06:00" },
  d: { id: "d", nome: "Dia", sigla: "D", ini: "07:00", fim: "19:00" }, o: { id: "o", nome: "Noite", sigla: "N", ini: "19:00", fim: "07:00" } };

// grupos: [setor, cargo, turnos alternados, quantidade, horas por dia]
function montarExemplo(nome, loja, setores, grupos) {
  const funcs = [];
  for (const [setor, cargo, turnos, n, horas] of grupos) for (let k = 0; k < n; k++) {
    const i = funcs.length;
    funcs.push({ id: "f" + i, nome: `${NOMES_EX[i % NOMES_EX.length]} ${SOBRENOMES_EX[(i * 5 + Math.floor(i / NOMES_EX.length)) % SOBRENOMES_EX.length]}`, cor: CORES_EX[i % CORES_EX.length], horas, horario: "", seq: k % 6, setor, cargo, turno: turnos ? turnos[k % turnos.length] : "", admissao: "", desligamento: "" });
  }
  // umas férias espalhadas pelo ano, para o exemplo ficar mais real
  const excecoes = funcs.filter((f, i) => i % 9 === 4).map((f, i) => ({ id: "e" + i, func: f.id, tipo: "ferias", de: add("2027-01-11", (i * 35) % 330), ate: add("2027-01-11", (i * 35) % 330 + 19), obs: "Férias" }));
  return { versao: 3, loja: { nome, inicio: "2027-01-04", fim: "2027-12-31", abre: Array(7).fill(true), minimo: 0, diasTrabalho: 5, rodizio: -1, feriadoExtra: true, limiteHoras: 44, ...loja },
    setores, funcs, excecoes, trocas: [], dias: FERIADOS_EX.map(([d, n]) => ({ data: "2027-" + d, nome: n, tipo: "feriado", cat: "NACIONAL" })) };
}
const SEG_SEX = [true, true, true, true, true, false, false], SEG_SAB = [true, true, true, true, true, true, false];
const q = (cargo, turno, qtd, dia) => ({ cargo, turno, qtd, dia: dia || Array(7).fill(null) });

const EXEMPLOS = {
  loja: { nome: "Loja pequena", desc: "4 pessoas, 5x2, rodízio no sábado", fazer: () => JSON.parse(JSON.stringify(EXEMPLO)) },
  mercado: { nome: "Supermercado", desc: "24 pessoas, 6x1, abre aos domingos, caixas por turno", fazer: () => montarExemplo("Supermercado exemplo", { diasTrabalho: 6, domingoCada: 3, turnos: [T_EX.m, T_EX.t] },
    [{ id: "frente", nome: "Frente de caixa", regras: { minimos: [q("Caixa", "m", 2, [null, null, null, null, null, 3, null]), q("Caixa", "t", 2), q("Fiscal", "", 1)] } }, { id: "loja", nome: "Salão e estoque", regras: { minimos: [q("Repositor", "m", 2), q("Repositor", "t", 2)] } }],
    [["frente", "Caixa", "mt", 10, 7.33], ["frente", "Fiscal", "mt", 3, 7.33], ["loja", "Repositor", "mt", 8, 7.33], ["loja", "Estoquista", "mt", 3, 7.33]]) },
  hospital: { nome: "Hospital", desc: "46 pessoas, 12x36 dia e noite, mais recepção e administração", fazer: () => montarExemplo("Hospital exemplo", { turnos: [T_EX.d, T_EX.o] },
    [{ id: "enf", nome: "Enfermaria", regras: { metodo: "ciclo", ciclo: ["T", "F"], abreFeriado: true, minimos: [q("Enfermeiro", "d", 1), q("Enfermeiro", "o", 1), q("Técnico", "d", 3), q("Técnico", "o", 3)] } },
      { id: "uti", nome: "UTI", regras: { metodo: "ciclo", ciclo: ["T", "F"], abreFeriado: true, minimos: [q("Enfermeiro", "d", 1), q("Enfermeiro", "o", 1), q("Técnico", "d", 2), q("Técnico", "o", 2)] } },
      { id: "rec", nome: "Recepção", regras: { metodo: "equilibrada", abreFeriado: true, minimo: 2, domingoCada: 3 } }, { id: "adm", nome: "Administração", regras: { abre: SEG_SEX, minimo: 2 } }],
    [["enf", "Enfermeiro", "do", 6, 12], ["enf", "Técnico", "do", 14, 12], ["uti", "Enfermeiro", "do", 6, 12], ["uti", "Técnico", "do", 10, 12], ["rec", "Recepcionista", "", 5, 8], ["adm", "Analista", "", 5, 8]]) },
  industria: { nome: "Indústria", desc: "120 pessoas, 4 turmas em revezamento 6x2, manutenção e escritório", fazer: () => montarExemplo("Indústria exemplo", { turnos: [T_EX.m, T_EX.t, T_EX.n] },
    [{ id: "prod", nome: "Produção", regras: { metodo: "ciclo", ciclo: ["m", "m", "t", "t", "n", "n", "F", "F"], abreFeriado: true, minimos: [q("Operador", "m", 12), q("Operador", "t", 12), q("Operador", "n", 12), q("Líder", "m", 1), q("Líder", "t", 1), q("Líder", "n", 1)] } },
      { id: "man", nome: "Manutenção", regras: { metodo: "equilibrada", abreFeriado: true, domingoCada: 3, minimos: [q("Mecânico", "m", 2), q("Mecânico", "t", 2), q("Eletricista", "", 2)] } },
      { id: "exp", nome: "Expedição", regras: { abre: SEG_SAB, rodizio: 5, rodizioQtd: 4, minimo: 8 } }, { id: "esc", nome: "Escritório", regras: { abre: SEG_SEX, minimo: 5 } }],
    [["prod", "Operador", "", 64, 7.33], ["prod", "Líder", "", 8, 7.33], ["man", "Mecânico", "mt", 12, 8], ["man", "Eletricista", "mt", 6, 8], ["exp", "Conferente", "", 16, 8], ["esc", "Analista", "", 14, 8]]) },
};
