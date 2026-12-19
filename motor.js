/*
 * Escala de Folgas — motor da escala
 * https://github.com/marcosrossi-git/escala-de-folgas
 *
 * Recebe a configuração de uma empresa (regras, equipe, exceções, feriados e trocas)
 * e devolve a escala dia a dia, um resumo por semana, avisos e estatísticas.
 * Não depende de navegador: roda também no Node (usado pelos testes).
 * As regras estão explicadas em docs/REGRAS.md.
 *
 * Licença MIT.
 */
(function (raiz) {
"use strict";

  const DIAS_SEM = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
  const DS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
  const toD = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const iso = D => D.toISOString().slice(0, 10);
  const add = (s, n) => iso(new Date(toD(s).getTime() + n * 864e5));
  const memoWd = new Map();
  const wd = s => {                                       // 0 = segunda ... 6 = domingo
    let w = memoWd.get(s);
    if (w === undefined) memoWd.set(s, w = (toD(s).getUTCDay() + 6) % 7);
    return w;
  };
  const br = s => s.slice(8, 10) + "/" + s.slice(5, 7);
  const brAno = s => br(s) + "/" + s.slice(0, 4);

  // ---------- um setor (ou a empresa toda, quando não há setores) ----------
  function gerarSetor(st, L, F) {
    const prio = { feriado: 3, fechada: 2, aberta: 1 }, mapa = {};
    for (const x of st.dias) { const c = mapa[x.data]; if (!c || prio[x.tipo] > prio[c.tipo]) mapa[x.data] = x; }
    const sit = d => {
      if (!L.abre[wd(d)]) return { s: "Fechada regular", nome: "" };
      const e = mapa[d];
      if (e && e.tipo === "feriado" && L.abreFeriado) return { s: "Aberta", nome: e.nome };
      if (e && e.tipo === "feriado") return { s: "Feriado", nome: e.nome };
      if (e && e.tipo === "fechada") return { s: "Fechada", nome: e.nome || "Loja fechada" };
      return { s: "Aberta", nome: e && e.tipo === "aberta" ? e.nome : "" };
    };
    const excDe = {}; F.forEach(f => excDe[f.id] = []); for (const e of st.excecoes) if (excDe[e.func]) excDe[e.func].push(e);
    const exc = (f, d, tipos) => excDe[f.id].find(e => tipos.includes(e.tipo) && e.de <= d && d <= (e.ate || e.de));
    const contratada = (f, d) => (!f.admissao || d >= f.admissao) && (!f.desligamento || d <= f.desligamento);
    const fora = (f, d) => !contratada(f, d) || !!exc(f, d, ["ferias", "licenca"]);
    const falta = (f, d) => !!exc(f, d, ["falta"]);
    const fixa = (f, d) => !!exc(f, d, ["folga"]);
    const obrigado = (f, d) => !!exc(f, d, ["trabalho"]);             // "trabalho combinado": nesse dia a folga não pode cair
    const podeFolgar = w => !L.diasFolga || !!L.diasFolga[w];
    // versão 2: mínimo por dia, regras por pessoa, várias pessoas no rodízio, domingo a cada N semanas
    const vazio = v => v === undefined || v === null || v === "";
    const minimo = d => { if (!F.length) return 0; const v = L.minimoDia ? L.minimoDia[wd(d)] : null; return vazio(v) ? +L.minimo : +v; };
    const pessoas = n => `${n} ${n == 1 ? "pessoa" : "pessoas"}`;
    const naoPode = (f, d) => !!(f.naoFolga && f.naoFolga[wd(d)]);
    const diasTrab = f => vazio(f.diasTrabalho) ? +L.diasTrabalho : +f.diasTrabalho;
    const qtdRod = Math.max(1, +L.rodizioQtd || 1);
    const domCada = f => vazio(f.domingoCada) ? (+L.domingoCada || 0) : +f.domingoCada;
    // domingos trabalhados em sequência. Cada pessoa começa num ponto do ciclo, para as folgas não caírem todas no mesmo domingo
    const domSeguidos = {}, vezDom = {};
    const porFuncao = F.slice().sort((a, b) => ((a.cargo || "") + "|" + (a.turno || "")).localeCompare((b.cargo || "") + "|" + (b.turno || "")));   // colegas de mesmo cargo e turno folgam em domingos diferentes
    porFuncao.forEach(f => { const n = domCada(f); domSeguidos[f.id] = !n ? 0 : n - 1 - (vazio(f.vezDomingo) ? (vezDom[n] = (vezDom[n] ?? -1) + 1) : +f.vezDomingo) % n; });
    // "sequencia": a folga avança um dia por semana. "equilibrada": escolhe os dias com mais gente sobrando.
    // Loja aberta 7 dias com 6 de trabalho: avançar um dia daria sempre 7 dias seguidos, por isso o automático usa a equilibrada.
    const regrasCob = (F.length ? L.minimos || [] : []).filter(r => +r.qtd > 0 || (r.dia || []).some(v => +v > 0));
    const metodo = (L.metodo !== "auto" && L.metodo) || (regrasCob.length || (L.abre.every(Boolean) && +L.diasTrabalho >= 6) ? "equilibrada" : "sequencia");
    // turnos: fixo por pessoa, em rodízio a cada N semanas ou definido pelo ciclo
    const turnos = L.turnos || [], turnoPorId = Object.fromEntries(turnos.map(x => [x.id, x]));
    const ciclo = metodo === "ciclo" && L.ciclo && L.ciclo.length ? L.ciclo : null;
    const roda = (L.turnosRodizio && L.turnosRodizio.length ? L.turnosRodizio : turnos.map(x => x.id)).filter(id => turnoPorId[id]);
    const seg0 = L.inicio && L.fim ? add(L.inicio, -wd(L.inicio)) : "";
    const entre = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
    const fases = ciclo ? fasesAuto(F, ciclo.length) : {};
    const codigoCiclo = (f, d) => ciclo[((entre(L.inicio, d) + fases[f.id]) % ciclo.length + ciclo.length) % ciclo.length];
    const turnoDe = (f, d) => {
      if (ciclo) { const c = codigoCiclo(f, d); if (turnoPorId[c]) return c; if (c === "F") return turnoPorId[f.turno] ? f.turno : ciclo.find(x => turnoPorId[x]) || ""; }
      if (!turnoPorId[f.turno]) return "";
      const n = +L.turnoSemanas || 0, i = roda.indexOf(f.turno);
      return n && i >= 0 && !f.turnoFixo ? roda[(i + Math.floor(entre(seg0, d) / 7 / n)) % roda.length] : f.turno;
    };
    const minRegra = (r, d) => { const v = r.dia ? r.dia[wd(d)] : null; return vazio(v) ? +r.qtd || 0 : +v; };
    const serve = (r, f, d) => (!r.cargo || f.cargo === r.cargo) && (!r.turno || turnoDe(f, d) === r.turno);
    const nomeRegra = r => [r.cargo, r.turno && turnoPorId[r.turno] ? "turno " + turnoPorId[r.turno].nome : ""].filter(Boolean).join(", ") || "total";
    const fds = {}, ultimosDias = {}; F.forEach(f => { fds[f.id] = 0; ultimosDias[f.id] = []; });
    let extras = 0;
    const seqDias = [0, 1, 2, 3, 4, 5, 6].filter(w => L.abre[w] && w !== +L.rodizio && podeFolgar(w));
    const ultimoPermitido = seqDias.length ? Math.max(...seqDias) : 6;   // fora dos dias escolhidos: começa pelo dia seguinte a eles
    const outrosDias = [0, 1, 2, 3, 4, 5, 6].filter(w => L.abre[w] && w !== +L.rodizio && !podeFolgar(w))
      .sort((x, y) => (x - ultimoPermitido + 7) % 7 - (y - ultimoPermitido + 7) % 7);
    const NS = Math.max(1, seqDias.length);
    const SEQ = {};
    F.forEach(f => { const i = seqDias.indexOf(+f.seq); SEQ[f.id] = i < 0 ? 0 : i; });
    let rot = 0;
    const ultimoDescanso = {}; F.forEach(f => ultimoDescanso[f.id] = add(L.inicio, -1));
    const trocas = {};                 // trocas[a] = b: na próxima vez de a no sábado, quem folga é b
    const dias = {}, semanas = [], alertas = [];
    // cada alerta tem o tipo (para agrupar na tela), a data, a pessoa e o texto
    const erro = (tipo, msg, data = "", func = "") => alertas.push({ nivel: "erro", tipo, msg, data, func });
    const info = (tipo, msg, data = "", func = "") => alertas.push({ nivel: "info", tipo, msg, data, func });
    const nomeDe = id => (F.find(f => f.id === id) || {}).nome;

    if (!L.inicio || !L.fim || L.inicio > L.fim) { erro("regra", "Período da escala inválido (veja a aba Regras)."); return { dias, semanas, alertas, stats: {} }; }
    // escala fechada: até "ate" valem os dias gravados, e só depois dele a escala é calculada
    const pub = st.publicado || null, naPub = new Set(pub ? pub.ids : []), posPub = pub ? Object.fromEntries(pub.ids.map((id, i) => [id, i])) : {};
    const gravado = (f, d) => pub && pub.dias[d] && naPub.has(f.id) ? pub.dias[d][posPub[f.id]] : undefined;
    let seg = add(L.inicio, -wd(L.inicio));
    while (seg <= L.fim) {
      const sem = [0, 1, 2, 3, 4, 5, 6].map(i => add(seg, i));
      const val = sem.filter(d => d >= L.inicio && d <= L.fim);
      const S = sem.map(sit);
      let N = 0, H = 0, C = 0;
      sem.forEach((d, i) => { if (L.abre[i]) { N++; if (S[i].s === "Feriado") H++; else if (S[i].s === "Fechada") C++; } });
      const abertos = val.filter(d => S[wd(d)].s === "Aberta");
      const abertosSem = sem.filter(d => S[wd(d)].s === "Aberta").length;
      // folgas em dia de loja aberta que cada pessoa precisa ter nesta semana
      const precisaDe = f => {
        let p = Math.max(0, (N - H - C) - (diasTrab(f) - (L.feriadoExtra ? H : 0)));
        if (val.length < 7 && abertosSem) p = Math.round(p * abertos.length / abertosSem);   // semana incompleta: proporcional
        return p;
      };
      const folga = {}; F.forEach(f => folga[f.id] = []);
      const usado = new Set(), fechada = !!pub && sem[6] <= pub.ate, jaTem = f => fechada && naPub.has(f.id);
      const presentes = (d, exceto) => F.filter(g => g.id !== exceto && !fora(g, d) && !falta(g, d) && !folga[g.id].includes(d)).length;
      // a pessoa pode folgar nesse dia sem furar o mínimo do setor nem o de cada cargo e turno?
      const podeSair = (f, d) => presentes(d, f.id) >= minimo(d) && regrasCob.every(r => !serve(r, f, d)
        || F.filter(g => g !== f && serve(r, g, d) && !fora(g, d) && !falta(g, d) && !folga[g.id].includes(d)).length >= minRegra(r, d));
      const disp = f => abertos.some(d => !fora(f, d));
      const credito = {};                                  // folga "gasta" num feriado que caiu no dia dela
      const falt = f => disp(f) ? Math.max(0, precisaDe(f) - folga[f.id].length - (credito[f.id] || 0)) : 0;

      // 1) folgas fixas (exceções do tipo "Folga combinada")
      for (const f of F) for (const d of val) if (fixa(f, d) && !fora(f, d) && S[wd(d)].s === "Aberta") { folga[f.id].push(d); usado.add(d); }

      if (fechada) for (const f of F) for (const d of abertos) {
        if (obrigado(f, d)) folga[f.id] = folga[f.id].filter(x => x !== d);
        else if (gravado(f, d) === "F" && !fora(f, d) && !falta(f, d) && !folga[f.id].includes(d)) folga[f.id].push(d);
      }
      if (ciclo) for (const f of F) for (const d of abertos) if (!jaTem(f) && codigoCiclo(f, d) === "F" && !fora(f, d) && !obrigado(f, d) && !folga[f.id].includes(d)) folga[f.id].push(d);
      if (metodo === "equilibrada") distribuir();

      // 1b) folga no domingo a cada N semanas (quando a loja abre aos domingos)
      const domRegra = new Set(), dom = sem[6];
      if (metodo === "sequencia" && !fechada && abertos.includes(dom)) {
        for (const f of F.slice().sort((a, b) => domSeguidos[b.id] - domSeguidos[a.id])) {
          const n = domCada(f);
          if (!n || folga[f.id].includes(dom) || fora(f, dom) || falta(f, dom) || obrigado(f, dom) || domSeguidos[f.id] < n - 1) continue;
          if (podeSair(f, dom)) { folga[f.id].push(dom); usado.add(dom); domRegra.add(f.id); }
          else erro("domingo", `Semana de ${brAno(seg)}: ${f.nome} precisava folgar no domingo ${br(dom)} (folga no domingo a cada ${n} semanas), mas a loja ficaria com menos de ${pessoas(minimo(dom))}.`, dom, f.id);
        }
      }

      // 2) dia de rodízio (sábado): uma pessoa por vez (ou mais, se configurado), na ordem da equipe
      const dr = +L.rodizio >= 0 ? sem[+L.rodizio] : null;
      if (metodo === "sequencia" && !fechada && dr && abertos.includes(dr) && F.some(f => precisaDe(f) > 0)) {
        const forcados = F.filter(f => folga[f.id].includes(dr) && !domRegra.has(f.id));
        // não pega o rodízio se isso empurrar a outra folga para depois de 6 dias seguidos de trabalho
        const cabe = f => { const prazo = add(ultimoDescanso[f.id], 7);
          return dr <= prazo || falt(f) >= 2 || val.some(d => d <= prazo && (!abertos.includes(d) || folga[f.id].includes(d))); };
        const eleg = f => val.every(d => !fora(f, d)) && !falta(f, dr) && !naoPode(f, dr) && !obrigado(f, dr) && cabe(f);
        const ja = new Set(F.filter(f => folga[f.id].includes(dr)).map(f => f.id));
        for (let vez = 0; vez < qtdRod; vez++) {
          const forc = forcados[vez] || null;
          let nat = null;
          for (let k = 0; k < F.length; k++) {
            const f = F[(rot + k) % F.length];
            if (f !== forc && ja.has(f.id)) continue;
            if (eleg(f) && (forc || falt(f) > 0)) { nat = f; break; }
          }
          if (nat) rot = (F.indexOf(nat) + 1) % F.length;
          if (forc) {
            if (nat && nat !== forc) trocas[forc.id] = nat.id;   // quem perdeu a vez fica com a próxima vez de quem pegou
            continue;
          }
          if (!nat) break;
          let p = nat, quem = null;
          const t = trocas[nat.id];
          if (t) { delete trocas[nat.id]; const r = F.find(f => f.id === t); if (r && !ja.has(r.id) && eleg(r) && falt(r) > 0) p = r; }
          const i0 = F.indexOf(p);
          const tent = [p, ...F.slice(i0 + 1), ...F.slice(0, i0)].filter((f, i) => i === 0 || (!ja.has(f.id) && eleg(f) && falt(f) > 0));
          for (const f of tent) if (podeSair(f, dr)) { quem = f; break; }
          if (quem) { folga[quem.id].push(dr); usado.add(dr); ja.add(quem.id); }
          else { erro("folga", `Semana de ${brAno(seg)}: ninguém ${vez ? "mais " : ""}pôde folgar no ${DIAS_SEM[+L.rodizio].toLowerCase()} sem deixar a loja com menos de ${pessoas(minimo(dr))}.`, dr); break; }
        }
      }

      // 3) folga da semana em sequência (seg → ter → qua → qui → sex → seg ...)
      const rest = metodo !== "sequencia" ? [] : F.filter(f => !jaTem(f) && falt(f) > 0).sort((a, b) => SEQ[a.id] - SEQ[b.id] || F.indexOf(a) - F.indexOf(b));
      for (const f of rest) {
        if (L.feriadoNaFolga) {                            // feriado no dia da vez: vale como a folga da semana
          const d0 = sem[seqDias[SEQ[f.id] % NS]];
          if (val.includes(d0) && S[wd(d0)].s === "Feriado" && !fora(f, d0)) {
            credito[f.id] = (credito[f.id] || 0) + 1;
            SEQ[f.id] = (SEQ[f.id] + 1) % NS;
            info("obs", `Semana de ${brAno(seg)}: o feriado de ${br(d0)} (${S[wd(d0)].nome}) caiu no dia de folga de ${f.nome} e vale como a folga da semana.`, d0, f.id);
          }
        }
        while (falt(f) > 0) {
          const ok = (d, respeita = true) => abertos.includes(d) && !fora(f, d) && !falta(f, d) && !folga[f.id].includes(d)
            && !obrigado(f, d) && podeSair(f, d) && !(respeita && naoPode(f, d));
          // limite de 6 dias seguidos: se não houver outro descanso antes, a folga não pode passar do prazo
          const descansa = d => !abertos.includes(d) || fora(f, d) || falta(f, d) || folga[f.id].includes(d);
          const prazo = add(ultimoDescanso[f.id], 7);
          const limite = val.some(d => d <= prazo && descansa(d)) ? "9999" : prazo;
          let esc = null;
          for (const [livre, lim] of [[true, limite], [false, limite], [true, "9999"], [false, "9999"]]) {
            for (let k = 0; k < seqDias.length && !esc; k++) {
              const d = sem[seqDias[(SEQ[f.id] + k) % NS]];
              if (ok(d) && d <= lim && (!livre || !usado.has(d))) esc = d;
            }
            if (esc) break;
          }
          // nenhum dia permitido serviu (ex.: feriado na segunda): usa o próximo dia aberto da semana
          for (const livre of [true, false]) {
            for (const w of outrosDias) { const d = sem[w]; if (!esc && ok(d) && (!livre || !usado.has(d))) esc = d; }
            if (esc) break;
          }
          if (!esc && dr && ok(dr)) esc = dr;
          if (!esc) {   // último recurso: um dia em que a pessoa preferia não folgar
            esc = [...seqDias, ...outrosDias].map(w => sem[w]).find(d => ok(d, false)) || null;
            if (esc) info("obs", `Semana de ${brAno(seg)}: ${f.nome} folga ${DIAS_SEM[wd(esc)].toLowerCase()} ${br(esc)}, um dia em que não deveria folgar, porque não coube em outro.`, esc, f.id);
          }
          if (!esc) { erro("folga", `Semana de ${brAno(seg)}: não coube a folga de ${f.nome} sem deixar a loja com menos de ${pessoas(minimo(abertos[0] || seg))}.`, seg, f.id); break; }
          folga[f.id].push(esc); usado.add(esc);
          if (esc !== dr) SEQ[f.id] = (SEQ[f.id] + 1) % NS;
          if (!seqDias.includes(wd(esc)) && esc !== dr) info("obs", `Semana de ${brAno(seg)}: ${f.nome} folga ${DIAS_SEM[wd(esc)].toLowerCase()} ${br(esc)} (não coube nos dias de folga escolhidos).`, esc, f.id);
        }
      }

      // Método equilibrado: para cada pessoa, testa todas as combinações de dias da semana e fica com a de menor "custo".
      // A ordem de importância é: mínimo de pessoas > folga da semana > 6 dias seguidos > domingo > preferências.
      function distribuir() {
        const dom = sem[6];
        // grupos que precisam de cobertura: o setor todo, cada regra de cargo/turno e, para espalhar bem as folgas, cada cargo e cada turno
        const grupo = (f, min) => ({ f: new Set(f), gente: Array(7).fill(0), presente: Array(7).fill(0), min });
        const grupos = [grupo(F, sem.map(minimo)), ...regrasCob.map(r => grupo(F.filter(f => serve(r, f, seg < L.inicio ? L.inicio : seg)), sem.map(d => minRegra(r, d))))];
        for (const chave of [f => f.cargo, f => turnoDe(f, seg)]) {
          const g = {}; for (const f of F) { const k = chave(f); if (k) (g[k] = g[k] || []).push(f); }
          if (Object.keys(g).length > 1) for (const l of Object.values(g)) if (l.length > 1) grupos.push(grupo(l, Array(7).fill(0)));
        }
        const aberto = sem.map(d => abertos.includes(d)), noPeriodo = sem.map(d => val.includes(d));
        const media = F.reduce((s, f) => s + fds[f.id], 0) / Math.max(1, F.length);
        const pessoa = [];
        // quem volta de férias (ou entra) no meio da semana tem folga proporcional aos dias que faltam
        const precisaF = f => Math.round(precisaDe(f) * abertos.filter(d => !fora(f, d)).length / Math.max(1, abertos.length));
        for (const f of F) {
          const fixas = folga[f.id], meus = grupos.filter(g => g.f.has(f));
          let livres = 0, descansa = 0;
          for (let i = 0; i < 7; i++) {
            if (!aberto[i] || fora(f, sem[i]) || falta(f, sem[i])) { descansa |= 1 << i; continue; }
            for (const g of meus) g.gente[i]++;
            if (fixas.includes(sem[i])) { descansa |= 1 << i; continue; }
            for (const g of meus) g.presente[i]++;
            if (!obrigado(f, sem[i])) livres |= 1 << i;
          }
          if (!disp(f) || jaTem(f)) continue;
          const corrida = Math.max(0, Math.round((toD(val[0]) - toD(ultimoDescanso[f.id])) / 864e5) - 1);   // dias seguidos até ontem
          const n = domCada(f), querDom = !!n && !!(livres >> 6 & 1) && domSeguidos[f.id] >= n - 1;
          // custo que não depende dos colegas: preferências de cada dia
          const gosto = sem.map((d, i) => (naoPode(f, d) ? 800 : 0) + (podeFolgar(i) ? 0 : 100) + (i >= 5 ? 5 * (fds[f.id] - media) : 0) + (ultimosDias[f.id].includes(i) ? 2 : 0));
          pessoa.push({ f, ordem: pessoa.length, meus, livres, descansa, corrida, querDom, n, gosto, k: Math.max(0, precisaF(f) - fixas.length), sub: 0 });
        }
        const conta = b => { let n = 0; while (b) { b &= b - 1; n++; } return n; };
        const tirar = (p, n) => { for (let i = 0; i < 7; i++) if (p.sub >> i & 1) for (const g of p.meus) g.presente[i] += n; };
        // custo de folgar em cada dia (sem contar a folga da própria pessoa) e custo de uma combinação de dias
        const pesos = p => p.gosto.map((c, i) => {
          for (const g of p.meus) {
            if (g.presente[i] - 1 < g.min[i]) c += 4000;
            c += 90 * (g.gente[i] - g.presente[i] + 1) / Math.max(1, g.gente[i] - g.min[i]);
          }
          return c;
        });
        const custo = (p, b, peso) => {
          const dif = conta(b) - p.k;
          let c = dif < 0 ? -3000 * dif : 60 * dif, run = p.corrida;
          for (let i = 0; i < 7; i++) {
            if (!noPeriodo[i]) continue;
            if ((p.descansa | b) >> i & 1) run = 0; else if (++run > 6) c += 2500;
            if (b >> i & 1) c += peso[i];
          }
          c += run * run * 0.25;                                        // deixa margem para a semana que vem
          if (p.querDom && !(b >> 6 & 1)) c += 1500;
          return c - 6 * conta(b & b >> 1);                             // prefere folgas juntas
        };
        const escolher = p => {
          tirar(p, 1);
          const peso = pesos(p);
          let melhor = 0, mc = Infinity;
          for (let b = 0; b < 128; b++) {
            if (b & ~p.livres || conta(b) > p.k + 1) continue;
            const c = custo(p, b, peso);
            if (c < mc - 1e-9) { mc = c; melhor = b; }
          }
          const mudou = melhor !== p.sub;
          p.sub = melhor; p.c = mc;
          tirar(p, -1);
          return mudou;
        };
        const avaliar = p => { tirar(p, 1); const c = custo(p, p.sub, pesos(p)); tirar(p, -1); return c; };
        // quem tem menos opção escolhe primeiro; depois todos revisam a escolha até ninguém querer mudar
        pessoa.sort((a, b) => b.querDom - a.querDom || b.corrida - a.corrida || a.ordem - b.ordem);
        for (let volta = 0; volta < 5; volta++) if (!pessoa.map(escolher).some(Boolean)) break;
        // alguém ficou com uma regra quebrada: tenta mudar também a folga de um colega
        let tentativas = 400;
        for (const p of pessoa) {
          if (avaliar(p) < 1000) continue;
          for (const q of pessoa) {
            if (q === p || !q.sub || tentativas-- <= 0) continue;
            const antes = [p.sub, q.sub], era = avaliar(p) + avaliar(q);
            tirar(q, 1); q.sub = 0;
            escolher(p); escolher(q);
            if (avaliar(p) + avaliar(q) < era - 1) { if (avaliar(p) < 1000) break; continue; }
            tirar(p, 1); tirar(q, 1); [p.sub, q.sub] = antes; tirar(p, -1); tirar(q, -1);
          }
        }
        for (const p of pessoa) {
          const n = conta(p.sub);
          folga[p.f.id].push(...sem.filter((d, i) => p.sub >> i & 1)); folga[p.f.id].sort();
          if (n > p.k) extras += n - p.k;
          if (n < p.k) erro("folga", `Semana de ${brAno(seg)}: não coube a folga de ${p.f.nome} sem deixar a loja com menos gente que o mínimo.`, seg, p.f.id);
          if (p.querDom && !(p.sub >> 6 & 1)) erro("domingo", `Semana de ${brAno(seg)}: ${p.f.nome} precisava folgar no domingo ${br(dom)} (folga no domingo a cada ${p.n} semanas), mas a loja ficaria com menos de ${pessoas(minimo(dom))}.`, dom, p.f.id);
        }
      }

      // 3b) trocas de folga combinadas: só esta semana muda, a sequência segue igual
      const trocados = {}, turnoTroca = {};
      for (const t of (st.trocas || []).filter(t => t.semana === seg)) {
        const A = F.find(f => f.id === t.a), B = F.find(f => f.id === t.b);
        if (!A || !B || A === B) continue;
        if (fechada && t.publicada) { for (const P of [A, B]) for (const d of folga[P.id]) (trocados[d] = trocados[d] || []).push(P.id); continue; }   // a troca já está nos dias gravados
        [folga[A.id], folga[B.id]] = [folga[B.id], folga[A.id]];
        if (ciclo) { turnoTroca[A.id] = B; turnoTroca[B.id] = A; }        // no ciclo, troca também os turnos da semana
        for (const [P, Q] of [[A, B], [B, A]]) for (const d of folga[P.id]) {
          (trocados[d] = trocados[d] || []).push(P.id);
          if (fora(P, d) || falta(P, d)) erro("troca", `Troca de ${A.nome} com ${B.nome} (semana de ${brAno(seg)}): ${P.nome} não pode folgar em ${br(d)}, porque já está de férias ou com falta nesse dia.`, d, P.id);
        }
        if (!folga[A.id].length && !folga[B.id].length) erro("troca", `Troca de ${A.nome} com ${B.nome} (semana de ${brAno(seg)}): nenhuma das pessoas tem folga nessa semana para trocar.`, seg, A.id);
      }
      const noRodizio = dr ? F.filter(f => folga[f.id].includes(dr)).map(f => f.id) : [];

      // 4) situação de cada dia
      const trab = {}; F.forEach(f => trab[f.id] = 0);
      for (const d of val) {
        const s = S[wd(d)], stt = {}, tur = {};
        for (const f of F) {
          let x;
          if (!contratada(f, d)) x = "—";
          else if (exc(f, d, ["ferias"])) x = "Férias";
          else if (exc(f, d, ["licenca"])) x = "Licença";
          else if (s.s !== "Aberta") x = s.s;
          else if (folga[f.id].includes(d)) x = "Folga";
          else if (falta(f, d)) x = "Falta";
          else x = "Trabalha";
          stt[f.id] = x;
          if (x === "Trabalha" && turnos.length) { const g = fechada ? gravado(f, d) : undefined, q = turnoPorId[g] ? g : turnoDe(turnoTroca[f.id] || f, d); if (q) tur[f.id] = q; }
          if (x === "Trabalha") trab[f.id]++; else ultimoDescanso[f.id] = d;
        }
        const obs = (st.excecoes.filter(e => e.obs && e.de <= d && d <= (e.ate || e.de)).map(e => e.obs))
          .concat((trocados[d] || []).map(id => `${nomeDe(id)} folga por troca`));
        dias[d] = { loja: s.s, nome: s.nome, st: stt, obs, troca: trocados[d] || [], turno: tur, n: 0, min: 0, faltam: [] };
        if (s.s === "Aberta") {
          const n = F.filter(f => stt[f.id] === "Trabalha").length;
          dias[d].n = n; dias[d].min = minimo(d);
          if (n < minimo(d)) erro("minimo", `${DIAS_SEM[wd(d)]} ${brAno(d)}: só ${n} pessoa(s) trabalhando (mínimo ${minimo(d)}).`, d);
          for (const r of regrasCob) {
            const q = F.filter(f => stt[f.id] === "Trabalha" && (!r.cargo || f.cargo === r.cargo) && (!r.turno || tur[f.id] === r.turno)).length, m = minRegra(r, d);
            if (q < m) { dias[d].faltam.push({ nome: nomeRegra(r), n: q, min: m }); erro("cobertura", `${DIAS_SEM[wd(d)]} ${brAno(d)}: ${nomeRegra(r)} com ${q} de ${m}.`, d); }
          }
        }
      }
      for (const f of F) {
        if (!ciclo && trab[f.id] > diasTrab(f)) erro("dias", `Semana de ${brAno(seg)}: ${f.nome} trabalha ${trab[f.id]} dias (máximo ${diasTrab(f)}).`, seg, f.id);
        if (val.includes(dom) && contratada(f, dom)) domSeguidos[f.id] = dias[dom].st[f.id] === "Trabalha" ? domSeguidos[f.id] + 1 : 0;
        ultimosDias[f.id] = folga[f.id].map(wd);
        fds[f.id] += folga[f.id].filter(d => wd(d) >= 5).length;
        const h = trab[f.id] * (+f.horas || 0);
        if (!ciclo && L.limiteHoras && h > L.limiteHoras) erro("horas", `Semana de ${brAno(seg)}: ${f.nome} faz ${h}h (limite ${L.limiteHoras}h).`, seg, f.id);
      }
      const precisa = {}; F.forEach(f => precisa[f.id] = precisaDe(f));
      if (val.length) semanas.push({ seg, fim: add(seg, 6), quem: noRodizio[0] || null, rodizio: noRodizio, folga, trab, precisa });
      // onde cada um parou na sequência: gravado junto quando a escala é fechada, para continuar do mesmo ponto
      if (fechada && add(seg, 7) > pub.ate && pub.estado) {
        F.forEach(f => { if (pub.estado.seq[f.id] !== undefined) SEQ[f.id] = pub.estado.seq[f.id] % NS; });
        rot = F.length ? pub.estado.rot % F.length : 0; Object.assign(trocas, pub.estado.trocas);
      }
      if (val.length) semanas[semanas.length - 1].estado = { seq: { ...SEQ }, rot, trocas: { ...trocas } };
      seg = add(seg, 7);
    }

    if (extras) info("obs", `Foram incluídas ${extras} folgas extras no período, para cumprir o domingo de folga sem ninguém trabalhar 7 dias seguidos.`);

    // dias seguidos de trabalho
    const ordem = Object.keys(dias).sort();
    for (const f of F) {
      let c = 0;
      for (const d of ordem) {
        c = dias[d].st[f.id] === "Trabalha" ? c + 1 : 0;
        if (c === 7) erro("seguidos", `${f.nome}: 7 dias seguidos de trabalho até ${brAno(d)}.`, d, f.id);
      }
    }

    // descanso entre um dia e o outro (11 horas, quando os turnos têm horário)
    const min = h => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
    for (const f of turnos.length ? F : []) for (let i = 1; i < ordem.length; i++) {
      const a = turnoPorId[dias[ordem[i - 1]].turno[f.id]], b = turnoPorId[dias[ordem[i]].turno[f.id]];
      if (!a || !b || a === b || !a.ini || !a.fim || !b.ini) continue;
      const livre = 1440 + min(b.ini) - min(a.fim) - (min(a.fim) <= min(a.ini) ? 1440 : 0);
      if (livre < 660) erro("descanso", `${f.nome}: só ${(livre / 60).toFixed(1).replace(".0", "").replace(".", ",")}h de descanso entre ${a.nome} de ${br(ordem[i - 1])} e ${b.nome} de ${br(ordem[i])} (mínimo 11h).`, ordem[i], f.id);
    }
    // no ciclo a carga varia de semana para semana: confere a média
    if (ciclo && L.limiteHoras) {
      const media = h => 7 * h * ciclo.filter(c => c !== "F").length / ciclo.length;
      const acima = F.filter(f => media(+f.horas || 0) > +L.limiteHoras + 0.01);
      if (acima.length) erro("horas", `Média de ${media(+acima[0].horas).toFixed(1).replace(".", ",")}h por semana neste ciclo (limite ${L.limiteHoras}h) para ${acima.length === 1 ? acima[0].nome : acima.length + " pessoas"}.`);
    }
    // regra impossível: pede mais gente do que existe
    for (const r of regrasCob) {
      const tem = F.filter(f => (!r.cargo || f.cargo === r.cargo) && (!r.turno || ciclo || +L.turnoSemanas || f.turno === r.turno)).length, quer = Math.max(...[0, 1, 2, 3, 4, 5, 6].filter(w => L.abre[w]).map(w => minRegra(r, add(seg0, w))));
      if (tem < quer) erro("regra", `Cobertura impossível: ${nomeRegra(r)} pede ${quer}, mas só há ${tem} na equipe.`);
    }

    // estatísticas
    const stats = {};
    for (const f of F) {
      const s = { rodizio: 0, superFolga: 0, folgas: 0, trab: 0, domingos: 0, sabados: 0, ausencias: 0, superDatas: [] };
      for (const d of ordem) {
        const x = dias[d].st[f.id];
        if (x === "Folga") { s.folgas++; if (wd(d) === 6) s.domingos++; if (wd(d) === 5) s.sabados++; }
        if (x === "Férias" || x === "Licença" || x === "Falta") s.ausencias++;
        if (x === "Trabalha") s.trab++;
        if (x === "Folga" && +L.rodizio >= 0 && wd(d) === +L.rodizio) {
          s.rodizio++;
          for (let k = 1; k <= 3; k++) {              // próximo dia de loja aberta
            const p = dias[add(d, k)];
            if (!p) break;
            if (p.loja === "Aberta") { if (p.st[f.id] === "Folga") { s.superFolga++; s.superDatas.push(d); } break; }
          }
        }
      }
      stats[f.id] = s;
    }
    return { dias, semanas, alertas, stats, metodo };
  }

  // ---------- fase de cada pessoa no ciclo ----------
  // f.fase diz em que dia do ciclo a pessoa começa. Quem não tem recebe uma automática, espalhada para cobrir todos os turnos por igual.
  function fasesAuto(F, n) {
    const r = {}, grupos = {};
    for (const f of F) {
      if (f.fase !== undefined && f.fase !== null && f.fase !== "") { r[f.id] = +f.fase; continue; }
      const k = (f.cargo || "") + "|" + (f.turno || "");
      (grupos[k] = grupos[k] || []).push(f);
    }
    const mdc = (a, b) => b ? mdc(b, a % b) : a;
    let passo = Math.max(1, Math.round(n * 0.618)); while (mdc(passo, n) > 1) passo++;   // grupos pequenos também começam em pontos diferentes
    Object.values(grupos).forEach((g, k) => {
      const cheios = Math.floor(g.length / n) * n, resto = g.length - cheios;
      g.forEach((f, i) => r[f.id] = ((i < cheios ? i : Math.floor((i - cheios) * n / resto)) + k * passo) % n);
    });
    return r;
  }

  // ---------- empresa: junta todos os setores ----------
  const regrasDoSetor = (st, s) => {
    const r = { ...st.loja };
    for (const [k, v] of Object.entries((s && s.regras) || {})) if (v !== undefined && v !== null && v !== "") r[k] = v;
    if (s) r.minimos = (s.regras && s.regras.minimos) || [];           // cobertura por cargo e turno é de cada setor, não se herda
    return r;
  };
  // "cache" (opcional, um Map) evita recalcular os setores que não mudaram
  function gerarEscala(st, cache) {
    const cadastrados = st.setores || [], ids = new Set(cadastrados.map(s => s.id));
    const semSetor = st.funcs.filter(f => !ids.has(f.setor));
    const lista = cadastrados.length ? [...cadastrados, ...(semSetor.length ? [{ id: "", nome: "Sem setor" }] : [])] : [{ id: "", nome: "" }];
    const partes = lista.map(s => {
      const F = s.id ? st.funcs.filter(f => f.setor === s.id) : semSetor, tem = new Set(F.map(f => f.id));
      const L = regrasDoSetor(st, cadastrados.length ? s : null);
      const pub = st.publicado && st.publicado.ate >= st.loja.inicio ? st.publicado : null;
      const sub = { excecoes: st.excecoes.filter(e => tem.has(e.func)), trocas: (st.trocas || []).filter(t => tem.has(t.a) && tem.has(t.b)), dias: st.dias };
      const chave = cache ? JSON.stringify([L, F, sub, pub && [pub.ate, pub.em]]) : "", c = cache && cache.get(s.id);
      const r = c && c.chave === chave ? c.r : gerarSetor(pub ? { ...sub, publicado: { ...pub, estado: (pub.estado || {})[s.id] } } : sub, L, F);
      if (cache) cache.set(s.id, { chave, r });
      return { s, L, F, r };
    });
    const res = { dias: {}, semanas: [], alertas: [], stats: {}, setores: partes.map(p => ({ id: p.s.id, nome: p.s.nome, loja: p.L, metodo: p.r.metodo, dias: p.r.dias, semanas: p.r.semanas, gente: p.F.map(f => f.id) })) };
    if (partes.length === 1 && !cadastrados.length) { const r = partes[0].r; res.dias = r.dias; res.semanas = r.semanas; res.stats = r.stats; res.alertas = r.alertas.map(a => ({ ...a, setor: "" })); }
    else for (const { s, r } of partes) {
      for (const [d, x] of Object.entries(r.dias)) {
        const y = res.dias[d];
        if (!y) { res.dias[d] = { ...x, st: { ...x.st }, turno: { ...x.turno }, obs: x.obs.slice(), troca: x.troca.slice(), faltam: x.faltam.map(q => ({ ...q, setor: s.nome })) }; continue; }
        if (x.loja === "Aberta") y.loja = "Aberta";
        y.nome = y.nome || x.nome; Object.assign(y.st, x.st); Object.assign(y.turno, x.turno);
        y.obs.push(...x.obs); y.troca.push(...x.troca); y.faltam.push(...x.faltam.map(q => ({ ...q, setor: s.nome }))); y.n += x.n; y.min += x.min;
      }
      r.semanas.forEach((x, i) => {
        const y = res.semanas[i];
        if (!y) { res.semanas.push({ ...x, folga: { ...x.folga }, trab: { ...x.trab }, precisa: { ...x.precisa }, rodizio: x.rodizio.slice() }); return; }
        Object.assign(y.folga, x.folga); Object.assign(y.trab, x.trab); Object.assign(y.precisa, x.precisa); y.rodizio.push(...x.rodizio); y.quem = y.quem || x.quem;
      });
      Object.assign(res.stats, r.stats);
      res.alertas.push(...r.alertas.map(a => ({ ...a, setor: s.id, msg: `${s.nome}: ${a.msg}` })));
    }
    for (const t of st.trocas || []) {
      const a = st.funcs.find(f => f.id === t.a), b = st.funcs.find(f => f.id === t.b);
      if (a && b && cadastrados.length && (ids.has(a.setor) ? a.setor : "") !== (ids.has(b.setor) ? b.setor : "")) res.alertas.push({ nivel: "erro", tipo: "troca", data: t.semana, func: a.id, setor: a.setor, msg: `Troca de ${a.nome} com ${b.nome}: são de setores diferentes, por isso não foi feita.` });
    }
    res.avisos = res.alertas.filter(a => a.nivel === "erro").map(a => a.msg);
    res.avisosInfo = res.alertas.filter(a => a.nivel === "info").map(a => a.msg);
    return res;
  }

  // ---------- fechar a escala ----------
  // Grava a escala como está até o fim da semana de "data". Devolve o objeto para st.publicado.
  function fecharEscala(st, R, data, em) {
    let ate = add(data, 6 - wd(data)); if (ate > st.loja.fim) ate = add(st.loja.fim, 6 - wd(st.loja.fim));
    const ids = st.funcs.map(f => f.id), dias = {}, estado = {};
    for (const d of Object.keys(R.dias)) if (d <= ate) {
      const x = R.dias[d]; dias[d] = ids.map(id => x.st[id] === "Folga" ? "F" : x.st[id] === "Trabalha" ? x.turno[id] || "T" : "-");
    }
    for (const s of R.setores) { const w = (s.semanas || []).filter(x => x.fim <= ate).pop(); if (w) estado[s.id] = w.estado; }
    return { ate, em, ids, dias, estado };
  }

  // ---------- dimensionamento: quantas pessoas cada setor, cargo e turno precisa ter ----------
  function dimensionar(st, ref) {
    const teto = x => Math.ceil(x - 1e-9), linhas = [], cad = st.setores || [], ids = new Set(cad.map(s => s.id));
    const lista = cad.length ? [...cad, { id: "", nome: "Sem setor" }] : [{ id: "", nome: "" }];
    for (const s of lista) {
      const L = regrasDoSetor(st, cad.length ? s : null), F = st.funcs.filter(f => (!cad.length || (s.id ? f.setor === s.id : !ids.has(f.setor))) && (!f.desligamento || f.desligamento >= ref) && (!f.admissao || f.admissao <= ref));
      if (!F.length) continue;
      const turnos = L.turnos || [], ciclo = L.metodo === "ciclo" && L.ciclo && L.ciclo.length ? L.ciclo : null, abre = [0, 1, 2, 3, 4, 5, 6].filter(w => L.abre[w]);
      const vale = (base, dia) => abre.map(w => { const v = (dia || [])[w]; return v === null || v === undefined || v === "" ? +base || 0 : +v; });
      const regras = [{ nome: "Setor todo", min: vale(L.minimo, L.minimoDia), serve: () => true, turno: "" }, ...(L.minimos || []).map(r => ({ nome: [r.cargo, (turnos.find(t => t.id === r.turno) || {}).nome].filter(Boolean).join(" · ") || "Setor todo", min: vale(r.qtd, r.dia), turno: r.turno, serve: f => (!r.cargo || f.cargo === r.cargo) }))];
      for (const r of regras) {
        const pico = Math.max(0, ...r.min); if (!pico) continue;
        const noCiclo = ciclo && r.turno && ciclo.includes(r.turno);                     // o próprio ciclo passa pelo turno
        const gente = F.filter(f => r.serve(f) && (!r.turno || noCiclo || f.turno === r.turno)); let precisa, comFerias;
        if (ciclo) {                                                                     // no ciclo cada grupo de dias se cobre sozinho: a reserva das férias é por grupo
          const vezes = ciclo.length / Math.max(1, ciclo.filter(c => noCiclo ? c === r.turno : c !== "F").length);
          precisa = teto(pico * vezes); comFerias = teto((pico + teto(pico / 11)) * vezes);
        }
        else {
          const dt = gente.length ? gente.reduce((t, f) => t + (+f.diasTrabalho || +L.diasTrabalho), 0) / gente.length : +L.diasTrabalho, n = L.abre[6] ? +L.domingoCada || 0 : 0;
          const dias = Math.min(abre.length, dt >= 6 && n ? dt - 1 / n : dt), dom = L.abre[6] ? r.min[abre.indexOf(6)] : 0;   // 6x1 com domingo tem uma folga a mais a cada n semanas
          precisa = Math.max(pico, teto(r.min.reduce((a, b) => a + b, 0) / Math.max(1, dias)), n > 1 ? teto(dom * n / (n - 1)) : 0);
        }
        linhas.push({ setor: s.id, nomeSetor: s.nome, nome: r.nome, pico, tem: gente.length, precisa, comFerias: comFerias || teto(precisa * 12 / 11) });
      }
    }
    return linhas;
  }

const Motor = { gerarEscala, fecharEscala, dimensionar, regrasDoSetor, fasesAuto, DIAS_SEM, DS, toD, iso, add, wd, br, brAno };
if (typeof module !== "undefined" && module.exports) module.exports = Motor;
else Object.assign(raiz, Motor);
})(typeof globalThis !== "undefined" ? globalThis : this);
