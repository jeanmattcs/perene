# Kit de submissao - HackLab Glina D-6

## Nome e resumo
Perene - cartorio digital para continuidade patrimonial.
Organize a vontade do titular, localize beneficiarios, valide documentos ficticios, coordene revisao humana e regras jurisdicionais e registre cada decisao ate portabilidade ou resgate simulado. Duas familias e tres jurisdicoes ficticias demonstram tanto o caminho elegivel quanto impedimentos e protecao de menor. Os atos tem trilha de auditoria e integridade verificavel no navegador; nao substituem a lei, cartorios, KYC ou custodia real.

## Apresentação externa
A apresentacao deve ser publicada separadamente da aplicacao. A pagina interna de pitch foi retirada na V4; use o roteiro abaixo para produzir slides ou video externos.

## Roteiro de pitch (ate 3 minutos; texto para gravacao, nao video produzido)
0:00-0:25 - O problema. Quando uma familia perde o titular, a vontade, a identidade de beneficiarios e as regras de diferentes paises precisam ser reunidas sem transferir o patrimonio prematuramente.
0:25-0:55 - Na Perene o titular publica uma instrucao versionada, define beneficiarios e pessoas de confianca, e abre seu termo verificavel. Mostre o termo e a versao vigente, com consulta do PDF no navegador.
0:55-1:30 - Familia Almeida. O assessor comunica o evento, o operador revisa o documento e identifica um exemplo adulterado. Convite privado e recuperacao de contato. Mostre a conferencia do PDF no navegador e o bloqueio de uma prova invalida.
1:30-2:00 - Familia Duarte. Mostre menor, representacao supervisionada, jurisdicao impeditiva, parecer explicavel e contestacao. Nenhuma transferencia automatica indevida.
2:00-2:30 - Escolha portabilidade ou resgate, confira penalidade e autorizacao independente antes da confirmacao. Mostre o comprovante, as autorizacoes e o dossie.
2:30-3:00 - Valor: continuidade com rastreabilidade e controle humano. Sem dinheiro, dados reais, cadastro, wallet ou IA no runtime. Convide o avaliador a testar. Mencione apenas numeros de teste observados em BUILD_STATUS.md; nao prometer validade juridica.

## Detalhes do projeto (base para o campo oficial)
Tecnologia: .NET 10/C#, PostgreSQL 17, React/TypeScript/Vite, Docker Linux/Caddy no laboratorio de entrega. Monolito modular e worker de ancora EVM local opcional. Regras puras e declarativas, isolamento por workspace, revisao humana, quatro olhos, ledger e auditoria atomica. Documentos ficticios assinados ECDSA P-256, SHA-256 e verificados com WebCrypto. Consulte [README](../README.md), [produto](PRODUCT.md), [arquitetura](ARCHITECTURE_CURRENT.md), [estado de entrega](RELEASE_READINESS.md) e [inventario](THIRD_PARTY_INVENTORY.md). Testes automatizados nao equivalem a auditoria externa ou validacao humana.

## Declaração de uso de IA

O desenvolvimento da Perene contou com assistência do ChatGPT, inclusive na geração, implementação e revisão de código, além do apoio à pesquisa, às decisões de arquitetura, à documentação e aos testes. A aplicação não utiliza modelos ou serviços de IA em execução.

Texto de referência para o campo oficial do item 9.2(vii). Antes de submeter, o participante deve confirmar se houve outras ferramentas, complementar a declaração quando necessário e revisar os termos de uso, titularidade e condições de cessão/licenciamento aplicáveis (itens 9.4 e 13 do edital).

## Checklist eliminatorio (edital 9.2/9.2-A)
- [ ] Nome e resumo preenchidos.
- [x] Repositorio publico autorizado: https://github.com/jeanmattcs/perene (main). Inventario revisado; varredura heuristica de segredos sem credenciais identificadas. Revalidar o commit de submissao.
- [ ] Link publico da demo HTTPS, funcional sem registro, login, download ou instalacao.
- [ ] Link publico do video pitch de ate 3 min ou slides; produzir e publicar a apresentacao separadamente da aplicacao.
- [ ] Todos os links testados em aba anonima, disponiveis ate divulgacao do resultado.
- [ ] Detalhes tecnicos, testes observados, dados ficticios, limites e componentes/licencas declarados.
- [ ] Declaracao de IA e revisao de admissibilidade/cessao, inclusive escopo das ferramentas externas.
- [ ] Submissao na aba Meu projeto, confirmar selo Projeto enviado e prazo oficial.
- [ ] Piloto humano: registrar resultados reais, sem inventar participantes; nao e substituido pelo browser automatizado.

## Referencias de engenharia e revisao

[Rastreabilidade D-6](EDICT_TRACEABILITY.md) distingue requisitos eliminatorios, nivel medio, extensoes e limites. [Plano definitivo](FINAL_DELIVERY_PLAN.md) define aceite. O participante optou por nao enviar consulta formal de licenciamento; manter declaracao de terceiros e risco residual documentados, sem presumir aprovacao da organizacao. Nao exigir instalacao, download, cadastro ou blockchain do avaliador. Piloto humano e medida de validacao, nao item eliminatorio expresso do 9.2-A.

## Criticos antes de publicar
Remote origin configurado para https://github.com/jeanmattcs/perene.git. O primeiro push foi concluido em 30/11/2026. Nao publicar outro projeto, usar conta/infraestrutura de terceiros, nem colocar arquivos .env, *.local, local-data, dumps ou chaves no repositorio. Repositorio e host devem ser escolhidos/autorizados pelo participante. Laboratorio 127.0.0.1:5443 nao e endereco publico. Confirmar edital revisado 27/11 e eventuais comunicados oficiais.
