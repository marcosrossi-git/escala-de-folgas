# Escala de Folgas

Programa gratuito para montar a **escala de folgas** de lojas e pequenas empresas. Você informa as regras da loja e a equipe, e ele monta o calendário de folgas do ano todo. Ele também confere se a loja **nunca fica com menos gente do que o necessário**.

Funciona no navegador, no computador e no celular (Android e iPhone), sem cadastro e sem instalar nada.

**👉 Usar agora: https://marcosrossi-git.github.io/escala-de-folgas/**

![Calendário de folgas do mês](docs/img/escala.png)

## O que ele faz

- **Monta a escala sozinho.** Aplica 5x2 (ou outro número de dias de trabalho), folga em rodízio no sábado e folga da semana que avança um dia por semana.
- **Confere as regras.** Avisa se algum dia aberto fica abaixo do mínimo de pessoas ou se alguém trabalha mais dias, mais horas ou mais de 6 dias seguidos.
- **Lida com o dia a dia:** férias, licença ou atestado, faltas, folgas combinadas e **trocas de folga** entre duas pessoas.
- **Feriados.** Busca os nacionais com um clique e importa os da sua cidade por arquivo `.ics`. Você decide se a loja abre ou fecha em cada um.
- **Várias empresas** no mesmo programa, cada uma com suas regras, equipe e feriados.
- **Imprime** o calendário do mês (A4 deitado, colorido, para pendurar na loja) ou gera **PDF**.
- **Tabela para o mural:** pessoas nas linhas e dias nas colunas, ideal para equipes grandes.
- **Cartão de cada pessoa:** imagem ou texto só com a escala dela, para mandar no WhatsApp, ou cartões de papel para recortar.
- **Copia a escala do mês em texto** para mandar no WhatsApp.
- **Folgas no calendário do celular:** gera um arquivo `.ics` com as folgas de cada pessoa.
- **Exporta para Excel** (`.csv`) e faz **backup** dos dados.
- **Funciona sem internet** depois de aberto uma vez e pode ser **instalado como app** na tela inicial do celular.

<img src="docs/img/celular.png" alt="Escala no celular" width="300">

## Como usar

1. Abra **https://marcosrossi-git.github.io/escala-de-folgas/**. Se quiser só conhecer o programa, clique em **"Ver um exemplo pronto"**.
2. **Loja e feriados:** coloque o nome da loja, o período da escala, os dias em que a loja abre e o mínimo de pessoas por dia. Depois clique em **Buscar feriados nacionais** e importe os feriados da sua cidade. Para achar o arquivo, procure por "feriados *sua cidade* ics" na internet.
3. **Equipe:** cadastre as pessoas. A **ordem da lista** é a ordem do rodízio de sábado, e **"Sequência começa em"** é o dia da primeira folga da semana de cada pessoa.
4. **Férias, faltas e trocas:** lance o que já sabe.
5. **Escala:** confira. Clique em qualquer dia para fazer ajustes. Depois imprima, copie para o WhatsApp ou exporte.
6. **Backup:** de vez em quando, baixe um backup.

### Instalar no celular

- **iPhone (Safari):** botão Compartilhar → **Adicionar à Tela de Início**.
- **Android (Chrome):** menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").

## Onde ficam os dados?

**Só no seu aparelho**, dentro do navegador. Nada é enviado para nenhum servidor. A única exceção é a busca de feriados nacionais, que consulta a [BrasilAPI](https://brasilapi.com.br) sem enviar nenhum dado seu.

Por isso:
- o que você lançar no computador **não aparece** no celular, e o contrário também vale. Para levar os dados de um aparelho para outro, use **Backup → Baixar** num e **Abrir arquivo de backup** no outro;
- se você limpar os dados do navegador, perde a escala. **Faça backup.**

## As regras da escala

O resumo está abaixo. A explicação completa, com exemplos, está em **[docs/REGRAS.md](docs/REGRAS.md)**.

| Regra | Padrão | Pode mudar? |
|---|---|---|
| Dias em que a loja abre | seg a sáb | ✔ |
| Mínimo de pessoas por dia | 2 | ✔ (também um mínimo diferente por dia) |
| Dias de trabalho por semana | 5 (5x2) | ✔ (também por pessoa, ex.: meio período) |
| Limite de horas por semana (só confere) | 44h | ✔ |
| Como distribuir as folgas | automático | ✔ (em sequência ou equilibrada) |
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
