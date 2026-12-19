# Escala de Folgas

Programa gratuito para montar a **escala de folgas e turnos** de uma empresa: de uma loja com 3 pessoas a uma indústria ou hospital com vários setores. Você informa as regras e a equipe, e ele monta a escala do ano todo. Ele também confere se **nunca falta gente**, por setor, cargo e turno.

Funciona no navegador, no computador e no celular (Android e iPhone), sem cadastro e sem instalar nada.

**👉 Usar agora: https://marcosrossi-git.github.io/escala-de-folgas/**

![Calendário de folgas do mês](docs/img/escala.png)

Com vários setores, a escala vira uma tabela, com o total de pessoas de cada setor em cada dia:

![Escala de um hospital com setores e turnos](docs/img/setores.png)

E o painel mostra onde falta gente:

![Painel gerencial](docs/img/painel.png)

A equipe recebe um link e cada um vê a sua escala:

<img src="docs/img/consulta.png" alt="Escala de uma pessoa, aberta pelo link" width="300">

## Para quem serve

| Situação | Como configurar |
|---|---|
| Loja pequena, 5x2, fecha domingo | Método **em sequência**, com rodízio no sábado |
| Supermercado ou shopping, 6x1, abre domingo | Método **equilibrado**, folga em 1 domingo a cada 3 semanas, mínimo por cargo e turno |
| Hospital, portaria, 12x36 | **Ciclo contínuo** 12x36, com turnos de dia e de noite |
| Indústria com 3 turnos | **Ciclo contínuo** 6x2 com revezamento de manhã, tarde e noite |
| Empresa com tudo isso junto | Um **setor** para cada caso, cada um com suas regras |

Todos esses casos têm um exemplo pronto na tela inicial.

## O que ele faz

- **Monta a escala sozinho:** 5x2, 6x1, 12x36, 6x2 e outras, com rodízio de sábado, de domingo e de turnos.
- **Setores, cargos e turnos:** cada setor com suas regras, e um mínimo de pessoas por cargo e por turno.
- **Painel gerencial:** cobertura do mês por setor, dias com falta de gente, tamanho ideal da equipe e divisão das folgas.
- **Fecha a escala divulgada:** depois de avisar a equipe, os dias não mudam mais sozinhos.
- **Equipes grandes:** importa a lista do Excel, filtra e muda várias pessoas de uma vez.
- **Confere as regras.** Avisa se falta gente em algum dia, cargo ou turno, ou se alguém trabalha dias ou horas demais, passa de 6 dias seguidos ou tem menos de 11 horas de descanso.
- **Lida com o dia a dia:** férias, licença ou atestado, faltas, folgas combinadas e **trocas de folga** entre duas pessoas.
- **Feriados.** Busca os nacionais com um clique e importa os da sua cidade por arquivo `.ics`. Você decide se a loja abre ou fecha em cada um.
- **Várias empresas** no mesmo programa, cada uma com suas regras, equipe e feriados.
- **Imprime** o calendário do mês (A4 deitado, colorido, para pendurar na loja) ou gera **PDF**.
- **Tabela para o mural:** pessoas nas linhas e dias nas colunas, ideal para equipes grandes.
- **Cartão de cada pessoa:** imagem ou texto só com a escala dela, para mandar no WhatsApp, ou cartões de papel para recortar.
- **Link para a equipe:** cada um abre no celular, escolhe o próprio nome e vê as suas folgas, sem poder mudar nada.
- **Copia a escala do mês em texto** para mandar no WhatsApp.
- **Folgas no calendário do celular:** gera um arquivo `.ics` com as folgas de cada pessoa.
- **Exporta para Excel** (`.csv`) e faz **backup** dos dados.
- **Funciona sem internet** depois de aberto uma vez e pode ser **instalado como app** na tela inicial do celular.

<img src="docs/img/celular.png" alt="Escala no celular" width="300">

## Como usar

1. Abra **https://marcosrossi-git.github.io/escala-de-folgas/**. Se quiser só conhecer o programa, abra um dos **exemplos prontos**.
2. **Regras e feriados:** coloque o nome da empresa, o período da escala, os dias em que abre e o mínimo de pessoas por dia. Se precisar, crie os **setores** e os **turnos**. Depois clique em **Buscar feriados nacionais** e importe os feriados da sua cidade. Para achar o arquivo, procure por "feriados *sua cidade* ics" na internet.
3. **Equipe:** cadastre as pessoas ou cole a lista do Excel. Toque num nome para abrir a ficha. A **ordem da lista** é a ordem do rodízio de sábado.
4. **Férias, faltas e trocas:** lance o que já sabe.
5. **Escala:** confira. Clique em qualquer dia para fazer ajustes. Depois imprima, mande o link para a equipe, copie para o WhatsApp ou exporte.
6. **Backup:** de vez em quando, baixe um backup.

### Instalar no celular

- **iPhone (Safari):** botão Compartilhar → **Adicionar à Tela de Início**.
- **Android (Chrome):** menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").

## Onde ficam os dados?

**Só no seu aparelho**, dentro do navegador. Nada é enviado para nenhum servidor. A única exceção é a busca de feriados nacionais, que consulta a [BrasilAPI](https://brasilapi.com.br) sem enviar nenhum dado seu.

Por isso:
- o que você lançar no computador **não aparece** no celular, e o contrário também vale. Para levar os dados de um aparelho para outro, use **Backup → Baixar** num e **Abrir arquivo de backup** no outro;
- se você limpar os dados do navegador, perde a escala. **Faça backup.**

**E o link para a equipe?** Ele também não usa servidor: a escala vai dentro do próprio link, depois do `#`, e o navegador não envia essa parte para o site. Mas preste atenção em três coisas:
- quem tiver o link vê os nomes, os cargos, os horários, as folgas e as férias. Mande só para a equipe;
- licenças e faltas aparecem como "ausente", sem o motivo;
- ele é uma foto da escala naquele momento. Se ela mudar, mande um novo. O antigo continua abrindo a versão antiga.

## As regras da escala

O resumo está abaixo. A explicação completa, com exemplos, está em **[docs/REGRAS.md](docs/REGRAS.md)**.

| Regra | Padrão | Pode mudar? |
|---|---|---|
| Dias em que a loja abre | seg a sáb | ✔ |
| Mínimo de pessoas por dia | 2 | ✔ (também um mínimo diferente por dia) |
| Dias de trabalho por semana | 5 (5x2) | ✔ (também por pessoa, ex.: meio período) |
| Limite de horas por semana (só confere) | 44h | ✔ |
| Como distribuir as folgas | automático | ✔ (em sequência, equilibrada ou ciclo contínuo) |
| Mínimo por cargo e turno | nenhum | ✔ (por dia da semana) |
| Descanso entre turnos | 11 horas | — |
| Dia de folga em rodízio | sábado, 1 pessoa por vez | ✔ (outro dia, mais pessoas por vez ou nenhum) |
| Folga no domingo a cada N semanas (loja que abre domingo) | desligado | ✔ (também por pessoa) |
| Dias em que uma pessoa não pode folgar | nenhum | ✔ (por pessoa) |
| Dias em que a folga da semana pode cair | todos os abertos | ✔ (ex.: só ter e qua) |
| Feriado conta como folga extra | sim | ✔ |
| Feriado no dia de folga vale como a folga | não | ✔ |
| Máximo de dias seguidos de trabalho | 6 | — |

<img src="docs/img/regras.png" alt="Regras da empresa" width="700">

> ⚖️ **Aviso:** este programa ajuda a organizar a escala, mas **não é orientação jurídica**. Leis, convenções coletivas e acordos mudam de uma categoria e de uma cidade para outra. Confira as regras com a sua contabilidade ou o sindicato.

## Para quem programa

Não tem build, framework nem dependência: são arquivos estáticos.

| Arquivo | O que é |
|---|---|
| `index.html` | A página |
| `equipe.js` | A aba Equipe: lista, ficha, filtros e importação |
| `regras.js` | A aba Regras: setores, turnos, cobertura, ciclos e feriados |
| `painel.js` | A aba Painel e o fechamento da escala |
| `compacta.js` | Encurta o link "só consulta" |
| `consulta.js` | O link "só consulta" e a tela de quem recebe |
| `exemplos.js` | Os exemplos prontos, com nomes inventados |
| `visoes.js` | A tabela, o cartão individual e a impressão deles |
| `motor.js` | **O motor da escala.** Recebe a configuração e devolve a escala. Não usa o navegador, por isso roda no Node também |
| `app.js` | A interface: abas, calendário, impressão, backup e importação |
| `estilo.css` | Estilo da tela, do celular e da impressão |
| `sw.js`, `manifest.webmanifest` | Funcionamento sem internet e instalação como app (PWA) |
| `exemplos/loja-exemplo.json` | Os dados do exemplo, que também servem como backup de exemplo |
| `testes/` | Testes do motor, incluindo uma escala real conferida por uma contabilidade (anônima) |

Para rodar localmente, basta abrir o `index.html` no navegador. O modo sem internet só funciona em `https`.

Para rodar os testes (precisa do Node 18 ou mais novo):

```bash
npm test
```

O formato dos dados (empresa, equipe, exceções, feriados e trocas) está descrito em [docs/REGRAS.md](docs/REGRAS.md#formato-dos-dados).

## Contribuir

Sugestões, problemas e melhorias são bem-vindos. Veja **[CONTRIBUTING.md](CONTRIBUTING.md)** e a lista de [próximos passos](https://github.com/marcosrossi-git/escala-de-folgas/issues).

## Licença

[MIT](LICENSE): pode usar, copiar, modificar e distribuir à vontade.
