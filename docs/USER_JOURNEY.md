# Jornada do usuário — validação e roteiro de avaliação

## Objetivo
O Perene deve ser compreensível sem apresentação prévia. O visitante escolhe a intenção, conhece as proteções, executa ações autorizadas e entende o resultado. A página pública de evidências de engenharia foi removida; estes registros permanecem apenas na documentação do repositório.

## Entradas e resultados

| Intenção | Entrada | Resultado esperado |
| --- | --- | --- |
| Conhecer a solução | / | Proposta, cinco proteções e acesso livre ou guiado |
| Utilizar livremente | /?view=explore | Central de serviços; continuar sessão ou escolher uma família |
| Percorrer a sucessão | /?view=demo | Almeida (regular) ou Duarte (restrições); dicas opcionais |
| Testar uma proteção | /?view=experiences | Seis situações demonstráveis, sem atalhos que ignorem regras de domínio |
| Verificar integridade | /?view=verify | Correspondência/divergência do arquivo, sem exigir sessão para amostras públicas |
| Apresentar o produto | /?view=pitch | Problema, solução, demonstração e proteções |

O registro entrega uma instrução versionada; a revisão preventiva identifica possíveis impedimentos; a análise apresenta condições e fundamentos; o recebimento fornece cotação, destino, autorização e comprovante simulado; o dossiê preserva decisões conforme a autorização do perfil. A verificação de integridade não comprova a veracidade das informações ou validade jurídica.

## Regras de navegação
- Nenhuma sessão é criada ao abrir a home, a central ou o verificador público.
- A central detecta a sessão existente; retomar mantém a posição e a instrução.
- Sem sessão, o acesso a documentos ou recebimento conduz ao cenário preparado correspondente.
- Uma etapa que depende da abertura de um caso explica essa condição.
- Iniciar outra família ou cenário preparado substitui a sessão ativa somente após confirmação quando aplicável.
- Um personagem não titular que acessa o registro recebe orientação para voltar ao processo, sem reiniciar a sessão.
- Na cotação pendente, o atalho seleciona o autorizador financeiro no seletor, mas não troca o perfil, não autoriza e não executa automaticamente. A troca explícita conduz à seção de recebimento.
- A preparação de cenários usa as operações autorizadas da API, dados fictícios e revisão por papéis simulados. Não altera diretamente o banco.

## Certificação automatizada de 03/12/2026
Frontend integrado ao backend local com as correções de ordenação das provas, convites revogados e acesso autorizado a saldos supervisionados.

- 22/22 verificações de jornada no Edge/Playwright, incluindo sessão, integridade documental, teclado, retomada, confirmação/cancelamento, restrição de perfil e recebimento após autorização explícita.
- 33 inspeções de tela: 12 estados em desktop e 7 páginas em 720, 390 e 320 px. Sem overflow horizontal ou violações dos controles estruturais e de nomes acessíveis verificados. Sem erros JavaScript observados.
- 9/9 suítes dirigidas da API integrada: evidence_ordering, revoked_invitations, supervised_portability, supervised_redemption, settlement_smoke, human_authorization, authorization_matrix, document_contract, pdf_verification.
- Build TypeScript/Vite e .NET aprovados; inventário de licenças aprovado após remoção das fontes OFL-1.1 não previstas na lista de licenças admitidas pelo verificador do projeto. Utilizam-se fontes do sistema.
- Testes anteriores das duas famílias, das seis experiências, do núcleo e das outras suítes continuam registrados como rodadas anteriores, não como uma regressão integral da versão atual.

### Reproduzir a jornada
Com o Perene local disponível na porta 5080, execute na pasta frontend:

```powershell
$env:PERENE_CHROMIUM = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node browser-journey.mjs
```

Opcionalmente use PERENE_BROWSER_BASE e PERENE_JOURNEY_OUTPUT. O relatório JSON e as capturas são gravados por padrão em local-data/journey-audit, fora do controle de versão. O navegador usa um contexto isolado e dados fictícios. Os resultados de regressão desta rodada estão no diretório local-data/ux-regression-20261203-190924 da prévia.

## Teste com participantes reais — ainda não realizado
Não substituir avaliação humana por automação. Aplicar as tarefas sem indicar onde clicar, sem coletar dados patrimoniais reais, com consentimento para anotar resultados. Usar uma sessão nova por participante.

| Tarefa | Critério observável | Pergunta posterior |
| --- | --- | --- |
| Entender o produto | Explica o problema com as próprias palavras | Para que serve o Perene? |
| Planejar livremente | Encontra o planejamento e registra a vontade | O registro libera dinheiro? |
| Voltar ao processo | Retoma a sessão sem criar outra | Você perdeu o que fez? |
| Testar PDF modificado | Obtém resultado de divergência | O hash comprova validade jurídica? |
| Experimentar cotação | Identifica bloqueio e papel autorizador | Por que outra pessoa precisa autorizar? |
| Conhecer proteção de menor | Identifica destino supervisionado | Para quem pertence o patrimônio? |

Registrar conclusão sem ajuda, tempo observado, erros de navegação, dúvidas e explicação do resultado. Meta inicial: pelo menos 4 de 5 participantes concluírem cada tarefa sem ajuda, com interpretação correta das consequências de segurança. Não alegar resultados antes de executar a avaliação.

## Pendências
Reexecutar a regressão integral do runner com a versão integrada; revisar e atualizar os scripts legados de navegador que dependem de seletores anteriores; verificar teclado em todos os formulários e diálogos, zoom real de 200%, contraste em todos os estados e comportamento com leitor de tela; realizar validação humana. Confirmar instalação limpa, edital e submissão. O trabalho local não foi publicado nem integrado à main original.

## Simplificação da jornada (rodada posterior)
A home tem duas ações prioritárias: experimentar e utilizar livremente. A central agrupa planejamento, sucessão e verificação; as experiências específicas são complementares. A família Almeida é recomendada e Duarte permanece acessível nas opções avançadas. A antiga rota de pitch apresenta a mesma proposta da home. Após registrar a vontade, o titular vê o resultado, pode consultar as escolhas e o termo, revisar quando permitido ou continuar para a sucessão. A orientação apresenta uma próxima tarefa e restringe o seletor de papéis ao necessário quando usado por esse atalho, sem efetuar a troca automaticamente. O modo livre preserva as opções completas. Na área financeira, a cotação precede metadados e a contestação continua acessível em seção expansível.

Validação desta rodada: browser-simplified.mjs 21/21; browser-journey.mjs 22/22, com 33 inspeções estruturais e de responsividade sem violações dos critérios verificados. Home: 16 para 7 controles, central: 14 para 8. Registro: ação inicial de 1284 para 838 px no desktop de 1440 x 900. Não é um teste com participantes reais nem certificação WCAG completa. A cotação e o formulário ainda exigem rolagem no mobile; nenhuma regra de autorização foi alterada nesta rodada.

## Comunicação do valor: preservar, proteger e dar continuidade
A proposta da home relaciona o planejamento à necessidade de preservar as escolhas quando o titular não puder mais defendê-las. O resultado do registro apresenta a distribuição vigente, os valores estimados (não promessas de pagamento), a rede de confiança e a preparação preventiva antes da continuidade. Os detalhes preventivos são expansíveis e abrem diretamente no cenário preparado. A transição narrativa identifica a passagem fictícia do tempo. O bloqueio por contestação destaca a análise necessária, sem oferecer avanço do relógio nesse estado. A cotação supervisionada identifica o titular do patrimônio. O dossiê resume os comprovantes efetivamente emitidos e os impedimentos vigentes, limitado aos dados autorizados para cada perfil; não soma valores previstos a recebimentos executados.

A orientação identifica a pessoa pendente, não trata um único parecer como análise completa, distingue parecer impeditivo de operações elegíveis, encaminha ao representante vigente e prioriza a proposta revisada antes de avançar outro prazo. As trocas permanecem explícitas. Não foram alteradas regras financeiras, mecanismos de autorização nem o backend nesta rodada.

Validação: TypeScript/Vite aprovados; guide-checks.mjs 14/14 estados dirigidos; browser-simplified.mjs 23/23; browser-journey.mjs 22/22 e 33 inspeções estruturais/responsivas na rodada anterior ao ajuste final de layout; browser-value.mjs 3/3 cenários dirigidos; browser-dossier-outcome.mjs: 5 verificações (incluindo abertura da caixa do beneficiário correto, duas operações concluídas por meio da API e privacidade por perfil). A jornada simplificada foi reexecutada após o ajuste final. Os testes de navegador utilizam sessões fictícias isoladas. Não constituem avaliação com participantes reais ou certificação integral WCAG. O botão de continuidade do registro ainda ultrapassa parcialmente a dobra em 1440 x 900; a cotação exige rolagem. A regressão integral de entrega continua pendente.

## Ampliação de comunicação do valor (04/12)

A rota /?view=pitch é uma apresentação de oito slides, separada da demo; /?view=jurisdictions compara pareceres calculados pelo motor de domínio e uma mudança hipotética de política, exclusivamente em memória. A home conserva as duas ações principais. Ambas as famílias ficam visíveis e novos registros identificam as jurisdições de titulares e beneficiários. A experiência de contato usa a API existente para registrar a tentativa desatualizada de Miguel, sem enviar convite automaticamente. A sessão pode ser substituída apenas mediante confirmação. Não se alteram políticas globais, regras financeiras, permissões ou autenticação.
