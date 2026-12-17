# Como contribuir

Obrigado pelo interesse! Este projeto quer ajudar lojas e pequenas empresas a montar a escala de folgas sem dor de cabeça.

## Achou um problema ou tem uma ideia?

Abra uma [issue](https://github.com/marcosrossi-git/escala-de-folgas/issues). Se for um problema na escala, ajuda muito anexar um **backup** (aba Backup → Baixar backup) com **nomes trocados**, por exemplo "Pessoa 1", "Pessoa 2", e dizer qual resultado você esperava.

## Quer mexer no código?

1. Faça um fork e crie um branch.
2. Rode os testes: `npm test` (Node 18+). Não há outras dependências.
3. Mudou alguma regra da escala (`motor.js`)? **Escreva um teste** em `testes/motor.test.js` e atualize [docs/REGRAS.md](docs/REGRAS.md).
4. Mudou algum arquivo do programa? Aumente a `VERSAO` em `sw.js`, para os aparelhos baixarem a versão nova.
5. Abra um pull request explicando o que muda para quem usa.

### Combinados

- **Sem dependências e sem build:** o programa precisa continuar abrindo com dois cliques no `index.html`.
- **Os dados ficam no aparelho:** nada de enviar dados de quem usa para servidores.
- **Textos em português claro**, para quem não é da área de tecnologia.
- **Compatibilidade:** backups antigos precisam continuar abrindo. Campos novos devem ser opcionais, com um padrão que mantém o comportamento anterior.
- O teste de regressão `loja-3-pessoas` é uma escala real, conferida por uma contabilidade. Se uma mudança alterar o resultado dele, explique o motivo no pull request.
