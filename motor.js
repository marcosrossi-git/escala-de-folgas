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

  function gerarEscala(st) {
    const L = st.loja, F = st.funcs;
    const prio = { feriado: 3, fechada: 2, aberta: 1 }, mapa = {};
    for (const x of st.dias) { const c = mapa[x.data]; if (!c || prio[x.tipo] > prio[c.tipo]) mapa[x.data] = x; }
    const sit = d => {
      if (!L.abre[wd(d)]) return { s: "Fechada regular", nome: "" };
      const e = mapa[d];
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
    const podeFolgar = w => !L.diasFolga || !!L.diasFolga[w];
    // versão 2: mínimo por dia, regras por pessoa, várias pessoas no rodízio, domingo a cada N semanas
    const vazio = v => v === undefined || v === null || v === "";
    const minimo = d => { const v = L.minimoDia ? L.minimoDia[wd(d)] : null; return vazio(v) ? +L.minimo : +v; };
    const pessoas = n => `${n} ${n == 1 ? "pessoa" : "pessoas"}`;
    const naoPode = (f, d) => !!(f.naoFolga && f.naoFolga[wd(d)]);
    const diasTrab = f => vazio(f.diasTrabalho) ? +L.diasTrabalho : +f.diasTrabalho;
    const qtdRod = Math.max(1, +L.rodizioQtd || 1);
    const domCada = f => vazio(f.domingoCada) ? (+L.domingoCada || 0) : +f.domingoCada;
    // domingos trabalhados em sequência. Cada pessoa começa num ponto do ciclo, para as folgas não caírem todas no mesmo domingo
    const domSeguidos = {}, vezDom = {};
    F.forEach(f => { const n = domCada(f); domSeguidos[f.id] = n ? n - 1 - (vezDom[n] = (vezDom[n] ?? -1) + 1) % n : 0; });
    // "sequencia": a folga avança um dia por semana. "equilibrada": escolhe os dias com mais gente sobrando.
    // Loja aberta 7 dias com 6 de trabalho: avançar um dia daria sempre 7 dias seguidos, por isso o automático usa a equilibrada.
    const metodo = L.metodo || (L.abre.every(Boolean) && +L.diasTrabalho >= 6 ? "equilibrada" : "sequencia");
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
    const dias = {}, semanas = [], avisos = [], avisosInfo = [];
    const nomeDe = id => (F.find(f => f.id === id) || {}).nome;

    if (!L.inicio || !L.fim || L.inicio > L.fim) return { dias, semanas, avisos: ["Período da escala inválido (veja a aba Loja e feriados)."], avisosInfo, stats: {} };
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
      const usado = new Set();
      const presentes = (d, exceto) => F.filter(g => g.id !== exceto && !fora(g, d) && !falta(g, d) && !folga[g.id].includes(d)).length;
      const disp = f => abertos.some(d => !fora(f, d));
      const credito = {};                                  // folga "gasta" num feriado que caiu no dia dela
      const falt = f => disp(f) ? Math.max(0, precisaDe(f) - folga[f.id].length - (credito[f.id] || 0)) : 0;

      // 1) folgas fixas (exceções do tipo "Folga combinada")
      for (const f of F) for (const d of val) if (fixa(f, d) && !fora(f, d) && S[wd(d)].s === "Aberta") { folga[f.id].push(d); usado.add(d); }

      if (metodo === "equilibrada") distribuir();

      // 1b) folga no domingo a cada N semanas (quando a loja abre aos domingos)
      const domRegra = new Set(), dom = sem[6];
      if (metodo !== "equilibrada" && abertos.includes(dom)) {
        for (const f of F.slice().sort((a, b) => domSeguidos[b.id] - domSeguidos[a.id])) {
          const n = domCada(f);
          if (!n || folga[f.id].includes(dom) || fora(f, dom) || falta(f, dom) || domSeguidos[f.id] < n - 1) continue;
          if (presentes(dom, f.id) >= minimo(dom)) { folga[f.id].push(dom); usado.add(dom); domRegra.add(f.id); }
          else avisos.push(`Semana de ${brAno(seg)}: ${f.nome} precisava folgar no domingo ${br(dom)} (folga no domingo a cada ${n} semanas), mas a loja ficaria com menos de ${pessoas(minimo(dom))}.`);
        }
      }

      // 2) dia de rodízio (sábado): uma pessoa por vez (ou mais, se configurado), na ordem da equipe
      const dr = +L.rodizio >= 0 ? sem[+L.rodizio] : null;
      if (metodo !== "equilibrada" && dr && abertos.includes(dr) && F.some(f => precisaDe(f) > 0)) {
        const forcados = F.filter(f => folga[f.id].includes(dr) && !domRegra.has(f.id));
        // não pega o rodízio se isso empurrar a outra folga para depois de 6 dias seguidos de trabalho
        const cabe = f => { const prazo = add(ultimoDescanso[f.id], 7);
          return dr <= prazo || falt(f) >= 2 || val.some(d => d <= prazo && (!abertos.includes(d) || folga[f.id].includes(d))); };
        const eleg = f => val.every(d => !fora(f, d)) && !falta(f, dr) && !naoPode(f, dr) && cabe(f);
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
          for (const f of tent) if (presentes(dr, f.id) >= minimo(dr)) { quem = f; break; }
          if (quem) { folga[quem.id].push(dr); usado.add(dr); ja.add(quem.id); }
          else { avisos.push(`Semana de ${brAno(seg)}: ninguém ${vez ? "mais " : ""}pôde folgar no ${DIAS_SEM[+L.rodizio].toLowerCase()} sem deixar a loja com menos de ${pessoas(minimo(dr))}.`); break; }
        }
      }

      // 3) folga da semana em sequência (seg → ter → qua → qui → sex → seg ...)
      const rest = metodo === "equilibrada" ? [] : F.filter(f => falt(f) > 0).sort((a, b) => SEQ[a.id] - SEQ[b.id] || F.indexOf(a) - F.indexOf(b));
      for (const f of rest) {
        if (L.feriadoNaFolga) {                            // feriado no dia da vez: vale como a folga da semana
          const d0 = sem[seqDias[SEQ[f.id] % NS]];
          if (val.includes(d0) && S[wd(d0)].s === "Feriado" && !fora(f, d0)) {
            credito[f.id] = (credito[f.id] || 0) + 1;
            SEQ[f.id] = (SEQ[f.id] + 1) % NS;
            avisosInfo.push(`Semana de ${brAno(seg)}: o feriado de ${br(d0)} (${S[wd(d0)].nome}) caiu no dia de folga de ${f.nome} e vale como a folga da semana.`);
          }
        }
        while (falt(f) > 0) {
          const ok = (d, respeita = true) => abertos.includes(d) && !fora(f, d) && !falta(f, d) && !folga[f.id].includes(d)
            && presentes(d, f.id) >= minimo(d) && !(respeita && naoPode(f, d));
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
            if (esc) avisosInfo.push(`Semana de ${brAno(seg)}: ${f.nome} folga ${DIAS_SEM[wd(esc)].toLowerCase()} ${br(esc)}, um dia em que não deveria folgar, porque não coube em outro.`);
          }
          if (!esc) { avisos.push(`Semana de ${brAno(seg)}: não coube a folga de ${f.nome} sem deixar a loja com menos de ${pessoas(minimo(abertos[0] || seg))}.`); break; }
          folga[f.id].push(esc); usado.add(esc);
          if (esc !== dr) SEQ[f.id] = (SEQ[f.id] + 1) % NS;
          if (!seqDias.includes(wd(esc)) && esc !== dr) avisosInfo.push(`Semana de ${brAno(seg)}: ${f.nome} folga ${DIAS_SEM[wd(esc)].toLowerCase()} ${br(esc)} (não coube nos dias de folga escolhidos).`);
        }
      }

      // Método equilibrado: para cada pessoa, testa todas as combinações de dias da semana e fica com a de menor "custo".
      // A ordem de importância é: mínimo de pessoas > folga da semana > 6 dias seguidos > domingo > preferências.
      function distribuir() {
        const dom = sem[6];
        // grupos que precisam de cobertura (por enquanto só um: a loja toda), com contagem por dia da semana (0 = seg)
        const loja = { f: new Set(F), gente: Array(7).fill(0), presente: Array(7).fill(0), min: sem.map(minimo) };
        const grupos = [loja];
        const aberto = sem.map(d => abertos.includes(d)), noPeriodo = sem.map(d => val.includes(d));
        const media = F.reduce((s, f) => s + fds[f.id], 0) / Math.max(1, F.length);
        const pessoa = [];
        for (const f of F) {
          const fixas = folga[f.id], meus = grupos.filter(g => g.f.has(f));
          let livres = 0, descansa = 0;
          for (let i = 0; i < 7; i++) {
            if (!aberto[i] || fora(f, sem[i]) || falta(f, sem[i])) { descansa |= 1 << i; continue; }
            for (const g of meus) g.gente[i]++;
            if (fixas.includes(sem[i])) { descansa |= 1 << i; continue; }
            for (const g of meus) g.presente[i]++;
            livres |= 1 << i;
          }
          if (!disp(f)) continue;
          const corrida = Math.max(0, Math.round((toD(val[0]) - toD(ultimoDescanso[f.id])) / 864e5) - 1);   // dias seguidos até ontem
          const n = domCada(f), querDom = !!n && !!(livres >> 6 & 1) && domSeguidos[f.id] >= n - 1;
          // custo que não depende dos colegas: preferências de cada dia
          const gosto = sem.map((d, i) => (naoPode(f, d) ? 800 : 0) + (podeFolgar(i) ? 0 : 100) + (i >= 5 ? 5 * (fds[f.id] - media) : 0) + (ultimosDias[f.id].includes(i) ? 2 : 0));
          pessoa.push({ f, ordem: pessoa.length, meus, livres, descansa, corrida, querDom, n, gosto, k: Math.max(0, precisaDe(f) - fixas.length), sub: 0 });
        }
        const conta = b => { let n = 0; while (b) { b &= b - 1; n++; } return n; };
        const escolher = p => {
          for (let i = 0; i < 7; i++) if (p.sub >> i & 1) for (const g of p.meus) g.presente[i]++;
          const peso = p.gosto.map((c, i) => {
            for (const g of p.meus) {
              if (g.presente[i] - 1 < g.min[i]) c += 4000;
              c += 90 * (g.gente[i] - g.presente[i] + 1) / Math.max(1, g.gente[i] - g.min[i]);
            }
            return c;
          });
          let melhor = 0, mc = Infinity;
          for (let b = 0; b < 128; b++) {
            if (b & ~p.livres) continue;
            const dif = conta(b) - p.k;
            if (dif > 1) continue;
            let c = dif < 0 ? -3000 * dif : 60 * dif, run = p.corrida;
            for (let i = 0; i < 7; i++) {
              if (!noPeriodo[i]) continue;
              if ((p.descansa | b) >> i & 1) run = 0; else if (++run > 6) c += 2500;
              if (b >> i & 1) c += peso[i];
            }
            c += run * run * 0.25;                                      // deixa margem para a semana que vem
            if (p.querDom && !(b >> 6 & 1)) c += 1500;
            c -= 6 * conta(b & b >> 1);                                 // prefere folgas juntas
            if (c < mc - 1e-9) { mc = c; melhor = b; }
          }
          const mudou = melhor !== p.sub;
          p.sub = melhor;
          for (let i = 0; i < 7; i++) if (melhor >> i & 1) for (const g of p.meus) g.presente[i]--;
          return mudou;
        };
        // quem tem menos opção escolhe primeiro; depois todos revisam a escolha até ninguém querer mudar
        pessoa.sort((a, b) => b.querDom - a.querDom || b.corrida - a.corrida || a.ordem - b.ordem);
        for (let volta = 0; volta < 5; volta++) if (!pessoa.map(escolher).some(Boolean)) break;
        for (const p of pessoa) {
          const n = conta(p.sub);
          folga[p.f.id].push(...sem.filter((d, i) => p.sub >> i & 1)); folga[p.f.id].sort();
          if (n > p.k) extras += n - p.k;
          if (n < p.k) avisos.push(`Semana de ${brAno(seg)}: não coube a folga de ${p.f.nome} sem deixar a loja com menos gente que o mínimo.`);
          if (p.querDom && !(p.sub >> 6 & 1)) avisos.push(`Semana de ${brAno(seg)}: ${p.f.nome} precisava folgar no domingo ${br(dom)} (folga no domingo a cada ${p.n} semanas), mas a loja ficaria com menos de ${pessoas(minimo(dom))}.`);
        }
      }

      // 3b) trocas de folga combinadas: só esta semana muda, a sequência segue igual
      const trocados = {};
      for (const t of (st.trocas || []).filter(t => t.semana === seg)) {
        const A = F.find(f => f.id === t.a), B = F.find(f => f.id === t.b);
        if (!A || !B || A === B) continue;
        [folga[A.id], folga[B.id]] = [folga[B.id], folga[A.id]];
        for (const [P, Q] of [[A, B], [B, A]]) for (const d of folga[P.id]) {
          (trocados[d] = trocados[d] || []).push(P.id);
          if (fora(P, d) || falta(P, d)) avisos.push(`Troca de ${A.nome} com ${B.nome} (semana de ${brAno(seg)}): ${P.nome} não pode folgar em ${br(d)}, porque já está de férias ou com falta nesse dia.`);
        }
        if (!folga[A.id].length && !folga[B.id].length) avisos.push(`Troca de ${A.nome} com ${B.nome} (semana de ${brAno(seg)}): nenhuma das pessoas tem folga nessa semana para trocar.`);
      }
      const noRodizio = dr ? F.filter(f => folga[f.id].includes(dr)).map(f => f.id) : [];

      // 4) situação de cada dia
      const trab = {}; F.forEach(f => trab[f.id] = 0);
      for (const d of val) {
        const s = S[wd(d)], stt = {};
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
          if (x === "Trabalha") trab[f.id]++; else ultimoDescanso[f.id] = d;
        }
        const obs = (st.excecoes.filter(e => e.obs && e.de <= d && d <= (e.ate || e.de)).map(e => e.obs))
          .concat((trocados[d] || []).map(id => `${nomeDe(id)} folga por troca`));
        dias[d] = { loja: s.s, nome: s.nome, st: stt, obs, troca: trocados[d] || [] };
        if (s.s === "Aberta") {
          const n = F.filter(f => stt[f.id] === "Trabalha").length;
          dias[d].n = n; dias[d].min = minimo(d);
          if (n < minimo(d)) avisos.push(`${DIAS_SEM[wd(d)]} ${brAno(d)}: só ${n} pessoa(s) trabalhando (mínimo ${minimo(d)}).`);
        }
      }
      for (const f of F) {
        if (trab[f.id] > diasTrab(f)) avisos.push(`Semana de ${brAno(seg)}: ${f.nome} trabalha ${trab[f.id]} dias (máximo ${diasTrab(f)}).`);
        if (val.includes(dom) && contratada(f, dom)) domSeguidos[f.id] = dias[dom].st[f.id] === "Trabalha" ? domSeguidos[f.id] + 1 : 0;
        ultimosDias[f.id] = folga[f.id].map(wd);
        fds[f.id] += folga[f.id].filter(d => wd(d) >= 5).length;
        const h = trab[f.id] * (+f.horas || 0);
        if (L.limiteHoras && h > L.limiteHoras) avisos.push(`Semana de ${brAno(seg)}: ${f.nome} faz ${h}h (limite ${L.limiteHoras}h).`);
      }
      const precisa = {}; F.forEach(f => precisa[f.id] = precisaDe(f));
      if (val.length) semanas.push({ seg, fim: add(seg, 6), quem: noRodizio[0] || null, rodizio: noRodizio, folga, trab, precisa });
      seg = add(seg, 7);
    }

    if (extras) avisosInfo.push(`Foram incluídas ${extras} folgas extras no período, para cumprir o domingo de folga sem ninguém trabalhar 7 dias seguidos.`);

    // dias seguidos de trabalho
    const ordem = Object.keys(dias).sort();
    for (const f of F) {
      let c = 0;
      for (const d of ordem) {
        c = dias[d].st[f.id] === "Trabalha" ? c + 1 : 0;
        if (c === 7) avisos.push(`${f.nome}: 7 dias seguidos de trabalho até ${brAno(d)}.`);
      }
    }

    // estatísticas
    const stats = {};
    for (const f of F) {
      const s = { rodizio: 0, superFolga: 0, folgas: 0, trab: 0, superDatas: [] };
      for (const d of ordem) {
        const x = dias[d].st[f.id];
        if (x === "Folga") s.folgas++;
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
    return { dias, semanas, avisos, avisosInfo, stats };
  }

const Motor = { gerarEscala, DIAS_SEM, DS, toD, iso, add, wd, br, brAno };
if (typeof module !== "undefined" && module.exports) module.exports = Motor;
else Object.assign(raiz, Motor);
})(typeof globalThis !== "undefined" ? globalThis : this);
