/*
 * Escala de Folgas — compactador do link "só consulta"
 * https://github.com/marcosrossi-git/escala-de-folgas · Licença MIT.
 *
 * O link precisa ser curto (aplicativos de mensagem estragam os longos), só com letras e números, e abrir em
 * qualquer celular. Por isso não usa a compactação do navegador: prevê cada letra pelas anteriores e grava só a
 * surpresa (mistura de contextos + codificação aritmética). Um texto de treino já ensina nomes e palavras comuns.
 *
 * ATENÇÃO: mudar qualquer número, contexto ou o TREINO deste arquivo estraga os links já enviados.
 * Se precisar mudar, crie outro tipo em consulta.js e mantenha este para ler os antigos.
 */
"use strict";

const { compactar, descompactar } = (() => {
  const TREINO = `["Loja Centro","2027-01-01","2027-01-31","2027-01-02",[["M","Manhã","06:00","14:00"],["T","Tarde","14:00","22:00"],["N","Noite","22:00","06:00"]],["Vendas","Caixa","Estoque","Administração","Produção","Manutenção","Expedição","Escritório","Recepção","Enfermaria","Cozinha","Limpeza","Salão","Atendimento"],[[0,"Ano Novo"],[84,"Sexta-feira Santa"],[110,"Tiradentes"],[120,"Dia do Trabalho"],[249,"Independência"],[284,"Nossa Senhora Aparecida"],[305,"Finados"],[318,"Proclamação da República"],[323,"Consciência Negra"],[358,"Natal"],["Segunda de Carnaval"],["Corpus Christi"],["Quarta-feira de Cinzas"],["Aniversário da cidade"],["Feriado municipal"]],["Maria Silva","José Santos","Ana Paula Oliveira","João Souza","Antônio Pereira","Francisco Lima","Carlos Ferreira","Paulo Costa","Pedro Rodrigues","Lucas Almeida","Luiz Nascimento","Marcos Araújo","Gabriel Ribeiro","Rafael Carvalho","Daniel Gomes","Marcelo Martins","Bruno Rocha","Eduardo Barbosa","Felipe Alves","Rodrigo Lopes","Fernanda Soares","Juliana Fernandes","Adriana Vieira","Márcia Monteiro","Patrícia Mendes","Aline Cardoso","Camila Teixeira","Bruna Dias","Jéssica Moreira","Letícia Nunes","Amanda Ramos","Mariana Batista","Beatriz Campos","Larissa Freitas","Vanessa Barros","Sandra Pinto","Luciana Moura","Cristiane Castro","Carla Cavalcanti","Simone Andrade","Renata Machado","Débora Correia","Tatiane Farias","Rosângela Melo","Cláudia Azevedo","Vitória Duarte","Gustavo","Matheus","Thiago","Leonardo","Ricardo","Fábio","André","Diego","Vinícius","Rita","Vera","Helena","Alice","Laura","Sofia"],["Vendedora","Vendedor","Operador","Caixa","Gerente","Auxiliar","Técnico","Enfermeiro","Atendente","Recepcionista","Analista","Repositor","Motorista","Cozinheiro","Garçom","Líder","Líder","Líder","Fiscal","Fiscal","","","","",""],[0,0,0,0,0,1,1,1,1,2,2,2,3,3,3,-1,-1,-1,-1],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],["08h–18h","08h–17h","09h–18h","08:00–17:00","","","","","","","","","","",""]]\n`;
  const ABC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const SIMBOLOS = ".TFHXVAabcdefghijklmnopqrstuvwxyz0123456789";           // letras da grade (ver LETRAS em consulta.js)
  const ORDENS = 8, CASAS = 1 << 17;

  // curva logística por tabela, só com contas exatas: o resultado é idêntico em todo navegador
  const PONTOS = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];
  const curva = x => { if (x > 2047) x = 2047; if (x < -2047) x = -2047; const p = (x + 2048) / 128, i = Math.floor(p); return (PONTOS[i] + (PONTOS[i + 1] - PONTOS[i]) * (p - i)) / 4096; };
  const inversa = new Float64Array(4097); { let k = 0; for (let x = -2047; x <= 2047; x++) { const v = Math.floor(curva(x) * 4096); for (; k <= v; k++) inversa[k] = x; } for (; k <= 4096; k++) inversa[k] = 2047; }

  // modo: 0 = treina, 1 = grava, 2 = lê
  function maquina(bytes) {
    const prob = new Float64Array(ORDENS * CASAS).fill(.5), vezes = new Uint8Array(ORDENS * CASAS), pesos = [0, 1].map(() => new Float64Array(ORDENS).fill(.3));
    const casa = new Int32Array(ORDENS), forca = new Float64Array(ORDENS), saida = [];
    let x1 = 0, x2 = 0xffffffff, x = 0, pos = 0, modo = 0;
    const entra = () => bytes && pos < bytes.length ? bytes[pos++] : (pos++, 0);
    function bit(y, no, ctx, tipo) {
      const w = pesos[tipo]; let soma = 0;
      for (let i = 0; i < ORDENS; i++) {
        let h = Math.imul(ctx[i] ^ Math.imul(no + 1, 0x2F0B4C47), 0x9E3779B1); h = Math.imul(h ^ h >>> 15, 0x85EBCA6B);
        const c = casa[i] = i * CASAS + ((h ^ h >>> 13) >>> 15); forca[i] = vezes[c] ? inversa[Math.floor(prob[c] * 4096)] : 0; soma += w[i] * forca[i];
      }
      const p = curva(soma);
      if (modo) {
        const meio = x1 + Math.floor((x2 - x1) / 65536 * Math.floor(p * 65536));
        if (modo === 2) y = x <= meio ? 1 : 0;
        if (y) x2 = meio; else x1 = meio + 1;
        while (((x1 ^ x2) & 0xff000000) === 0) { if (modo === 1) saida.push(x2 >>> 24); else x = ((x << 8) | entra()) >>> 0; x1 = (x1 << 8) >>> 0; x2 = ((x2 << 8) | 255) >>> 0; }
      }
      const erro = (y - p) * .0015;
      for (let i = 0; i < ORDENS; i++) { const c = casa[i]; w[i] += erro * forca[i] / 8; prob[c] += (y - prob[c]) / (vezes[c] + 1.6); if (vezes[c] < (tipo ? 60 : 24)) vezes[c]++; }
      return y;
    }
    function simbolo(v, nbits, ctx, tipo) { let no = 1; for (let k = nbits - 1; k >= 0; k--) no = no * 2 + bit(v >> k & 1, no, ctx, tipo); return no - (1 << nbits); }

    const ctx = new Int32Array(ORDENS), m = (a, b) => Math.imul(a, 0x01000193) + b + 1 | 0;
    // texto: prevê pelas últimas letras e pelo pedaço de palavra
    function texto(b, max) {
      const feito = []; let palavra = 0;
      for (let i = 0; ; i++) {
        const u = k => feito[i - k] || 0; let h = 0; ctx[0] = 0;
        for (let k = 1; k <= 6; k++) { h = m(h, u(k)); ctx[k] = h + k; }
        ctx[6] = m(palavra, 77); ctx[5] = m(h, 5); ctx[7] = m(m(u(1) === 34 || u(1) === 44 ? 1 : 0, palavra), u(1));
        const v = simbolo(b ? b[i] : 0, 8, ctx, 0);
        if (v === 10) return feito;
        if (i >= max) throw new Error("tamanho");
        feito.push(v); palavra = v > 64 ? m(palavra, v) : 0;
      }
    }
    // grade: prevê pelos dias anteriores da pessoa, pela mesma posição nas semanas passadas e por quem está na linha de cima
    function grade(g, pessoas, dias) {
      const n = pessoas * dias, r = new Uint8Array(n);
      for (let j = 0; j < pessoas; j++) for (let d = 0; d < dias; d++) {
        const i = j * dias + d, a = k => d >= k ? r[i - k] + 1 : 0, c = (k, q = 0) => j >= k ? r[i - k * dias - q] + 1 : 0, cima = c(1), ant = d ? c(1, 1) : 0;
        ctx[0] = m(m(1, a(1)), cima); ctx[1] = m(m(2, a(1)), a(2)); ctx[2] = m(m(m(3, a(7)), a(14)), a(1)); ctx[3] = m(m(m(m(4, cima), ant), a(1)), c(2));
        let h = 5; for (let k = 1; k <= 8; k++) h = m(h, a(k)); ctx[4] = h; for (let k = 9; k <= 16; k++) h = m(h, a(k)); ctx[5] = h;
        ctx[6] = m(m(m(7, d % 7), a(7)), cima); let t = 0; for (let k = 1; k <= 6; k++) { if (a(k) === 3) t++; } ctx[7] = m(m(m(8, d), t), a(1));
        r[i] = simbolo(g ? g[i] : 0, 6, ctx, 1);
      }
      return r;
    }
    texto(new TextEncoder().encode(TREINO), 1e5);
    return {
      texto, grade,
      liga(md) { modo = md; if (md === 2) for (let i = 0; i < 4; i++) x = ((x << 8) | entra()) >>> 0; },
      fim() { saida.push((x1 >>> 24) + (x1 & 0xffffff ? 1 : 0)); while (saida.length && !saida[saida.length - 1]) saida.pop(); return saida; },
    };
  }

  // 32 bytes viram 43 letras ou números
  const letrasDe = n => Math.ceil(n * 8 / 5.9541963);
  function paraLetras(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 32) {
      const b = Array.from(bytes.slice(i, i + 32)), n = letrasDe(b.length); let r = "";
      for (let k = 0; k < n; k++) { let resto = 0; for (let j = 0; j < b.length; j++) { const v = resto * 256 + b[j]; b[j] = Math.floor(v / 62); resto = v % 62; } r = ABC[resto] + r; }
      s += r;
    }
    return s;
  }
  function deLetras(s) {
    const saida = [];
    for (let i = 0; i < s.length; i += 43) {
      const t = s.slice(i, i + 43); let n = 32; while (n && letrasDe(n) > t.length) n--;
      const b = new Array(n).fill(0);
      for (const c of t) { let v = ABC.indexOf(c); if (v < 0) throw new Error("formato"); for (let j = n - 1; j >= 0; j--) { v += b[j] * 62; b[j] = v & 255; v = Math.floor(v / 256); } }
      saida.push(...b);
    }
    return saida;
  }
  // três letras de conferência no fim: link cortado ou com letra trocada é recusado em vez de abrir errado
  const conferencia = s => { let h = 0x811C9DC5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); h = (h ^ h >>> 15) >>> 0; return ABC[h % 62] + ABC[Math.floor(h / 62) % 62] + ABC[Math.floor(h / 3844) % 62]; };
  const MAX_TEXTO = 3e5, MAX_GRADE = 5e5;

  // cabeçalho: qualquer valor JSON. linhas: uma string por pessoa, todas do mesmo tamanho
  function compactar(cabecalho, linhas) {
    const dias = linhas[0].length, g = new Uint8Array(linhas.length * dias);
    const t = new TextEncoder().encode(JSON.stringify(cabecalho) + "\n");
    if (t.length > MAX_TEXTO || g.length > MAX_GRADE) throw new Error("grande");
    linhas.forEach((l, j) => { for (let d = 0; d < dias; d++) g[j * dias + d] = Math.max(0, SIMBOLOS.indexOf(l[d])); });
    const q = maquina(); q.liga(1); q.texto(t, MAX_TEXTO); q.grade(g, linhas.length, dias);
    const s = paraLetras(q.fim()); return s + conferencia(s);
  }
  // tamanho(cabecalho) diz [pessoas, dias] da grade
  function descompactar(txt, tamanho) {
    const s = txt.slice(0, -3);
    if (!s || conferencia(s) !== txt.slice(-3)) throw new Error("cortado");
    const q = maquina(deLetras(s)); q.liga(2);
    const cabecalho = JSON.parse(new TextDecoder().decode(new Uint8Array(q.texto(null, MAX_TEXTO)))), [pessoas, dias] = tamanho(cabecalho);
    if (!(pessoas > 0 && dias > 0 && pessoas * dias <= MAX_GRADE)) throw new Error("tamanho");
    const g = q.grade(null, pessoas, dias), linhas = [];
    for (let j = 0; j < pessoas; j++) linhas.push(Array.from(g.subarray(j * dias, (j + 1) * dias), v => SIMBOLOS[v] || ".").join(""));
    return { cabecalho, linhas };
  }
  return { compactar, descompactar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { compactar, descompactar };
