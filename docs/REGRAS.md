# Como o programa monta a escala

Este documento explica, passo a passo, o que o motor (`motor.js`) faz. Se a escala sair diferente do que você esperava, a explicação provavelmente está aqui.

## Setores

Uma empresa pode ter vários setores. **Cada setor é calculado sozinho**, com a sua equipe e as suas regras. Uma regra que o setor não mudou vale a da empresa, menos o mínimo por cargo e turno, que é sempre de cada setor. Quem não está em nenhum setor aparece em "Sem setor" e segue as regras da empresa.

Sem setores, a empresa toda funciona como um setor só.

Cada setor usa um de três métodos: **em sequência** (passos 1 a 4), **equilibrada** (4b) ou **ciclo contínuo** (4c).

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

**Automático** usa a sequência, menos em dois casos, em que usa a equilibrada: quando há **mínimo por cargo ou turno** e quando a loja **abre 7 dias com 6 dias de trabalho**. Nesse último, avançar a folga um dia por semana daria sempre 7 dias seguidos de trabalho.

Quem volta de férias no meio da semana recebe folga **proporcional** aos dias que faltam.

**Folgas extras no 6x1:** com domingo de folga a cada 3 semanas, uma folga por semana não basta. Entre a folga da semana anterior e o domingo haveria 7 ou mais dias de trabalho. O programa inclui uma folga a mais nessa semana e mostra o total em "Observações da escala".

## 4c. Ciclo contínuo

Para quem não segue a semana: 12x36, 5x1, 6x2, revezamento de turnos. O ciclo é uma lista de dias que se repete, sem parar:

| Escala | Ciclo |
|---|---|
| 12x36 | T F |
| 5x1 | T T T T T F |
| 6x2 com três turnos | M M T T N N F F |

- **T** é trabalho no turno da pessoa, **F** é folga, e a sigla de um turno (M, T, N...) fixa o turno daquele dia.
- Cada pessoa começa num **dia diferente do ciclo**, para sempre haver gente. O programa espalha as pessoas de um mesmo cargo e turno, e dá para mudar na ficha ("Começa no dia do ciclo").
- O ciclo não leva em conta o mínimo na hora de montar. Se faltar gente, o programa avisa, e a solução é mudar o ciclo, o dia de início de alguém ou a equipe.
- O limite de horas confere a **média** por semana, porque numa 12x36 uma semana tem 36 horas e a outra 48.
- Marque **"Funciona também nos feriados"** se o setor não para.

## 4d. Cargos e turnos

- **Mínimo por cargo e turno:** linhas como "Caixa, manhã, 2 pessoas", com um número diferente por dia da semana, se precisar. Nos métodos em sequência e equilibrado, a folga não cai num dia em que deixaria o cargo ou o turno sem gente.
- **Rodízio de turnos:** com "mudam de turno a cada 2 semanas", todos passam para o turno seguinte da lista, sempre numa segunda-feira. Quem tem "turno fixo" na ficha não muda.
- **Descanso de 11 horas:** se os turnos têm horário, o programa confere o tempo entre o fim de um dia e o começo do outro.

## 5. Trocas e conferência

**Troca de folga:** duas pessoas do mesmo setor trocam os dias de folga **naquela semana**. As semanas seguintes não mudam.

Depois de tudo, o programa confere e avisa em vermelho quando:
- algum dia aberto tem **menos pessoas que o mínimo**;
- alguém trabalha **mais dias** do que o permitido na semana;
- alguém passa do **limite de horas** (dias trabalhados × horas por dia);
- alguém trabalha **7 dias seguidos**;
- falta gente em algum **cargo ou turno**;
- alguém tem menos de **11 horas de descanso** entre dois turnos;
- uma regra pede mais gente do que existe na equipe;
- uma troca não é possível (por exemplo, quando a pessoa estaria de férias no dia).

## Escala fechada

Em **"Fechar a escala até uma data"**, o programa grava a folga e o turno de cada pessoa até o domingo daquela semana. Nesses dias:

- cadastrar gente, lançar férias ou mudar uma regra **não mexe na folga de mais ninguém**;
- faltas, folgas combinadas, trabalhos combinados e trocas lançados depois **ainda valem**, só para quem foi lançado;
- quem entra na equipe num período fechado recebe as folgas em volta das que já existem.

Depois da data, o cálculo continua de onde parou. Fechar a escala, por si só, não muda nenhum dia.

## Tamanho da equipe (Painel)

Para cada mínimo, o programa calcula quantas pessoas são necessárias:

- **Por semana:** soma do mínimo dos 7 dias ÷ dias de trabalho por pessoa. Exemplo: 10 por dia, loja aberta 7 dias, 5x2: 70 ÷ 5 = **14 pessoas**.
- **Folga de domingo a cada N semanas:** o domingo precisa de mínimo × N ÷ (N − 1). Vale o maior dos dois números.
- **Ciclo contínuo:** mínimo × dias do ciclo ÷ dias de trabalho do ciclo. Exemplo: 3 por dia em 12x36: 3 × 2 = **6 pessoas**.
- **Com férias:** acrescenta 1 pessoa a cada 11, para cobrir um mês de férias por ano. No ciclo, essa reserva é por grupo, porque quem folga num dia não cobre o colega sem quebrar o próprio ciclo.

É uma estimativa: não conta faltas, licenças nem várias férias ao mesmo tempo.

## Tipos de lançamento

| Tipo | A pessoa trabalha? | Ainda tem folga na semana? |
|---|---|---|
| **Férias** | Não | Só se voltar no meio da semana |
| **Licença / atestado** | Não | Só se voltar no meio da semana |
| **Falta** | Não | **Sim**, em outro dia |
| **Folga combinada** | Não | Essa é a folga da semana |
| **Trabalho combinado** | Sim | Sim, em outro dia. No ciclo contínuo, é um dia de trabalho a mais |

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
        "limiteHoras": 44,
        "metodo": "auto",          // opcional: auto | sequencia | equilibrada | ciclo
        "ciclo": ["T", "F"],       // opcional: "T", "F" ou o id de um turno
        "abreFeriado": false,      // opcional
        "turnoSemanas": 0,         // opcional: rodízio de turnos a cada N semanas
        "turnos": [{ "id": "m", "nome": "Manhã", "sigla": "M", "ini": "06:00", "fim": "14:00" }],  // opcional
        "minimos": [{ "cargo": "Caixa", "turno": "m", "qtd": 2, "dia": [null, null, null, null, null, 3, null] }]  // opcional
      },
      "publicado": {               // opcional: escala fechada. "dias" segue a ordem de "ids"; F = folga, T = trabalha, id de turno ou "-"
        "ate": "2027-01-31", "ids": ["f1"], "dias": { "2027-01-04": ["F"] }, "estado": {}
      },
      "setores": [                 // opcional. "regras" aceita os mesmos campos de "loja"
        { "id": "s1", "nome": "Vendas", "regras": { "minimo": 3 } }
      ],
      "funcs": [
        { "id": "f1", "nome": "Ana", "cor": "#0F7B6C", "horas": 8, "horario": "08h–18h",
          "seq": 0,                // dia em que começa a sequência (0=seg)
          "diasTrabalho": "",      // opcional: dias por semana só desta pessoa ("" = o da empresa)
          "naoFolga": [false, false, false, false, false, true, false], // opcional: dias em que não pode folgar
          "domingoCada": "",       // opcional: só desta pessoa ("" = o da empresa, 0 = sem regra)
          "setor": "s1", "cargo": "Caixa", "turno": "m",   // opcionais
          "fase": 0,               // opcional: em que dia do ciclo começa (0 = primeiro)
          "vezDomingo": 0,         // opcional: ponto no rodízio de domingos
          "turnoFixo": false,      // opcional: fica fora do rodízio de turnos
          "admissao": "", "desligamento": "" }
      ],
      "excecoes": [
        { "id": "e1", "func": "f1", "tipo": "ferias", "de": "2027-03-01", "ate": "2027-03-15", "obs": "" }
        // tipo: ferias | licenca | falta | folga | trabalho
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
