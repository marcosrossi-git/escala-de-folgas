# Como o programa monta a escala

Este documento explica, passo a passo, o que o motor (`motor.js`) faz. Se a escala sair diferente do que você esperava, a explicação provavelmente está aqui.

## Visão geral

A escala é montada **semana a semana**, de segunda a domingo. Em cada semana o motor faz cinco coisas, nesta ordem:

1. Calcula **quantas folgas** cada pessoa precisa ter em dias de loja aberta.
2. Coloca as **folgas combinadas** que foram lançadas e a **folga de domingo** de quem chegou na vez (só em loja que abre aos domingos).
3. Escolhe quem folga no **dia de rodízio** (normalmente o sábado).
4. Distribui as **folgas da semana** das outras pessoas, em sequência.
5. Aplica as **trocas de folga** e confere tudo.

## 1. Quantas folgas por semana

```
folgas = (dias abertos na semana − feriados − dias fechados) − (dias de trabalho − feriados*)
```

\* Só se a opção **"Feriado conta como folga extra"** estiver ligada. Ela vem ligada por padrão.

**Exemplos** (loja de segunda a sábado, 5x2):

| Semana | Conta | Folgas por pessoa |
|---|---|---|
| Normal | 6 − 5 | **1** (além do domingo) |
| Com feriado na quarta | (6 − 1) − (5 − 1) | **1**: o feriado é folga extra e cada pessoa trabalha 4 dias |
| Com feriado na sexta e loja fechada no sábado | (6 − 1 − 1) − (5 − 1) | **0**: os dois dias já são descanso |
| Loja aberta 7 dias | 7 − 5 | **2** |

- **Dia fechado** (opção "Loja fechada", por exemplo um inventário) conta como a folga da semana.
- **Feriado** conta como folga **extra**.
- **Semana incompleta**, no começo ou no fim do período: o número de folgas é proporcional aos dias que estão dentro da escala.
- **Dias de trabalho por pessoa:** se alguém tem um número próprio (por exemplo, 4 dias por semana em meio período), a conta usa o número dessa pessoa.

## 1b. Mínimo por dia

O **mínimo de pessoas** vale para todos os dias. Em **"Mínimo diferente em algum dia?"** dá para pedir mais (ou menos) gente num dia específico, por exemplo 3 pessoas no sábado. Em branco, vale o mínimo geral.

## 2b. Folga no domingo a cada N semanas

Para loja que **abre aos domingos**. Com "cada pessoa folga 1 domingo a cada **3** semanas", ninguém trabalha 3 domingos seguidos: quando a pessoa já trabalhou 2 domingos em sequência, o domingo da semana seguinte vira a folga dela. Esse domingo conta como uma das folgas da semana.

- Dá para mudar o número por pessoa na aba Equipe (**Regras próprias**). Use 0 para desligar a regra para aquela pessoa.
- Se a folga deixar a loja abaixo do mínimo, o programa avisa em vermelho.

## 2. Folgas combinadas

Uma **folga combinada** lançada num dia vira a folga daquela semana para aquela pessoa. A sequência dela (passo 4) **não anda**.

## 3. Dia de rodízio (sábado)

O dia mais disputado, normalmente o sábado, fica com **uma pessoa por vez**, na **ordem da lista da equipe**. Em equipes grandes dá para ter **mais de uma pessoa por vez** (campo "pessoas por vez"): com 2, folgam as duas próximas da fila.

- Quem está de **férias ou licença** em algum dia da semana pula a vez.
- Se alguém tem **folga combinada no sábado fora da vez**, ela usa a vez de quem seria. A pessoa que perdeu o sábado fica com a **próxima vez** de quem pegou. Depois o rodízio segue normal.
- Se o sábado é **feriado ou loja fechada**, ninguém folga no sábado e a vez passa para o sábado seguinte.
- Se a folga deixar a loja com menos gente que o mínimo, tenta a próxima pessoa da fila.
- Quem **não pode folgar no sábado** (regra própria) nunca entra no rodízio.
- Quem já vem de muitos dias de trabalho e precisaria folgar antes do sábado para não passar de 6 dias seguidos pula a vez naquela semana.

Se não quiser rodízio, escolha **"Nenhum"**.

## 4. Folga da semana em sequência

Quem não folgou no dia de rodízio folga num dia da semana. Esse dia **avança um dia por semana**:

```
segunda → terça → quarta → quinta → sexta → segunda → ...
```

- Cada pessoa começa num dia diferente: é o campo **"Sequência começa em"**, na aba Equipe.
- Na semana em que a pessoa folga no **sábado**, a sequência dela **fica parada** e continua na semana seguinte.
- Se o dia da vez não servir (é feriado, outra pessoa já folga nele, ela tem falta nesse dia ou a loja ficaria abaixo do mínimo), a folga vai para o **próximo dia livre**, dando a volta na semana. A sequência continua avançando normalmente.
- **"Folgas da semana só nestes dias":** se você marcar, por exemplo, só terça e quarta, a sequência gira só entre esses dias. Assim as pessoas se revezam: numa semana uma folga na terça e a outra na quarta, e na semana seguinte inverte. Quando nenhum dia marcado serve, a folga vai para o primeiro dia **depois** deles, e o programa mostra isso em "Observações da escala".
- **"Feriado no dia de folga vale como a folga"** (opção): se o feriado cair justamente no dia da vez da pessoa, ele é a folga dela naquela semana e ela não ganha outro dia. A outra pessoa folga normalmente.
- **Dias em que a pessoa não pode folgar** (regra própria, na aba Equipe): a folga dela nunca cai nesses dias. Só se não couber em nenhum outro dia é que o programa usa um deles, e avisa em "Observações da escala".
- **Limite de 6 dias seguidos:** se a pessoa já vem de vários dias de trabalho, a folga é puxada para mais cedo, para ela nunca trabalhar 7 dias seguidos.

Quem tem a vez mais cedo na semana escolhe primeiro.

## 4b. Método equilibrado

O passo 3 (rodízio) e o passo 4 (sequência) são o método **"Em sequência"**. Existe um segundo, o **"Equilibrada"**, melhor para equipes grandes e para loja aberta todo dia.

Ele testa, para cada pessoa, todas as combinações de dias da semana e fica com a melhor, nesta ordem de importância:

1. não deixar a loja abaixo do **mínimo**;
2. dar **todas as folgas** da semana;
3. ninguém trabalhar mais de **6 dias seguidos**;
4. cumprir a **folga de domingo**;
5. preferências: dias em que a pessoa não pode folgar, espalhar as folgas, dividir os fins de semana por igual e juntar as folgas.

**Automático** usa a sequência, menos em loja **aberta 7 dias com 6 dias de trabalho**. Nesse caso, avançar a folga um dia por semana daria sempre 7 dias seguidos de trabalho.

**Folgas extras no 6x1:** com domingo de folga a cada 3 semanas, uma folga por semana não basta. Entre a folga da semana anterior e o domingo haveria 7 ou mais dias de trabalho. O programa inclui uma folga a mais nessa semana e mostra o total em "Observações da escala".

## 5. Trocas e conferência

**Troca de folga:** duas pessoas trocam os dias de folga **naquela semana**. As semanas seguintes não mudam.

Depois de tudo, o programa confere e avisa em vermelho quando:
- algum dia aberto tem **menos pessoas que o mínimo**;
- alguém trabalha **mais dias** do que o permitido na semana;
- alguém passa do **limite de horas** (dias trabalhados × horas por dia);
- alguém trabalha **7 dias seguidos**;
- uma troca não é possível (por exemplo, quando a pessoa estaria de férias no dia).

## Tipos de lançamento

| Tipo | A pessoa trabalha? | Ainda tem folga na semana? |
|---|---|---|
| **Férias** | Não | Só se voltar no meio da semana |
| **Licença / atestado** | Não | Só se voltar no meio da semana |
| **Falta** | Não | **Sim**, em outro dia |
| **Folga combinada** | Não | Essa é a folga da semana |

## Super folga

Quando alguém folga no **sábado** e também no **próximo dia aberto** (normalmente a segunda), o resumo conta uma "super folga". Ela não é planejada: acontece quando a sequência cai assim.

## Formato dos dados

O backup (`.json`) tem todas as empresas:

```jsonc
{
  "versao": 1,
  "atual": "emp1",                 // empresa aberta
  "empresas": {
    "emp1": {
      "versao": 1,
      "loja": {
        "nome": "Minha loja",
        "inicio": "2027-01-04", "fim": "2027-12-31",
        "abre": [true, true, true, true, true, true, false],   // seg..dom
        "minimo": 2,               // pessoas por dia
        "minimoDia": [null, null, null, null, null, 3, null], // opcional: mínimo de cada dia (null = geral)
        "diasTrabalho": 5,         // por semana
        "rodizio": 5,              // 0=seg ... 6=dom, -1 = sem rodízio
        "rodizioQtd": 1,           // opcional: pessoas por vez no rodízio
        "domingoCada": 0,          // opcional: folga 1 domingo a cada N semanas (0 = desligado)
        "diasFolga": [true, true, true, true, true, true, true], // opcional
        "feriadoExtra": true,
        "feriadoNaFolga": false,   // opcional
        "limiteHoras": 44
      },
      "funcs": [
        { "id": "f1", "nome": "Ana", "cor": "#0F7B6C", "horas": 8, "horario": "08h–18h",
          "seq": 0,                // dia em que começa a sequência (0=seg)
          "diasTrabalho": "",      // opcional: dias por semana só desta pessoa ("" = o da empresa)
          "naoFolga": [false, false, false, false, false, true, false], // opcional: dias em que não pode folgar
          "domingoCada": "",       // opcional: só desta pessoa ("" = o da empresa, 0 = sem regra)
          "admissao": "", "desligamento": "" }
      ],
      "excecoes": [
        { "id": "e1", "func": "f1", "tipo": "ferias", "de": "2027-03-01", "ate": "2027-03-15", "obs": "" }
        // tipo: ferias | licenca | falta | folga
      ],
      "trocas": [
        { "id": "t1", "semana": "2027-01-11", "a": "f1", "b": "f2", "obs": "" }  // semana = segunda-feira
      ],
      "dias": [
        { "data": "2027-04-21", "nome": "Tiradentes", "tipo": "feriado" }
        // tipo: feriado (loja fecha) | fechada (loja fecha, conta como folga) | aberta (só anotação)
      ]
    }
  }
}
```

No Node, o motor é usado assim:

```js
const { gerarEscala } = require("./motor.js");
const r = gerarEscala(empresa);   // empresa = um item de "empresas"
r.dias["2027-01-05"].st.f1;      // "Trabalha" | "Folga" | "Férias" | "Licença" | "Falta" | "Feriado" | "Fechada" | ...
r.semanas;                       // folgas e dias trabalhados de cada semana
r.avisos;                        // problemas (vazio = escala ok)
r.avisosInfo;                    // observações (folga fora dos dias escolhidos etc.)
r.stats;                         // folgas no sábado, super folgas, totais
```
