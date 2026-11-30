# Dossiê sucessório verificável — V1 (29/11/2026)

> Registro do incremento de 29/11; o aceite do candidato atual está em [estado de entrega](RELEASE_READINESS.md).

## Finalidade de produto
O D-6 exige histórico do cadastro, comunicação do evento, verificação do beneficiário, parecer fundamentado de múltiplas jurisdições, portabilidade/resgate e auditoria. O documento é evidência de uma decisão e não a decisão em si. O dossiê reúne os registros autorizados por finalidade, no próprio produto. O PDF pode transportar a evidência para fora do sistema, mas o download não é necessário para avaliar a demo (edital 9.2-A).

## Experiência
- Registro patrimonial: instrução vigente e histórico de versões, sem misturar documentos posteriores.
- Documentos: revisar evidências e consultar atos emitidos; navegar diretamente para a evidência autorizada selecionada no dossiê. A revisão atualiza a apresentação sem conservar uma confirmação visual antiga.
- Análise do caso: resultado, razões, regras fictícias e link ao parecer assinado correspondente.
- Histórico: dossiê em construção/concluído/bloqueado/revogado, pendências, cinco grupos (vontade, abertura, conferência, decisões, recebimentos), comunicações e comprovantes. O acesso permanece limitado ao personagem. Um grupo vazio indica ausência de documento disponível, não prova de ausência global.
- Abrir ato: verificar assinatura do conteúdo, digest, vínculo de auditoria, fundamentos históricos e, no caso de recebimento, autorizações. Conferir PDF registrado lê os bytes pelo navegador e calcula SHA-256 real; consulta a API sem salvar arquivo no dispositivo. Upload e exportação são opcionais.
- Exemplo público: mesmo mecanismo, alteração explícita de um byte de uma cópia na memória. Não modifica o registro ou retorna um resultado mockado.

## Contratos e decisões
PolicyEndpoints captura no ato assinado, dentro da transação já bloqueada, a instrução selecionada, jurisdições, data de avaliação, confirmações e cada evidência considerada: id, tipo, status efetivo, uso como aprovada, digest, motivo, sequência/hash do evento de revisão (quando existente). O motor, snapshot e digest de entrada permanecem os mesmos: a extensão é documental. Não se reconstitui fundamento histórico a partir do estado atual. A fonte de uma prova e sua decisão de revisão são conceitos distintos. A revisão continua no audit_event EVIDENCE_REVIEWED e na evidência; não foi criado um quinto tipo de ato assinado independente.
SettlementWriter captura as autorizações efetivamente usadas pela cotação executada: parecer, encerramento do prazo, revisão institucional, autorização financeira e nomes fictícios dos responsáveis. A captura integra a mesma transação de execução; falha resulta em rollback. Não se cria outro gate de recebimento, nem se altera o cálculo financeiro.
RegisteredPdf apresenta razões, regras, documentos e autorizações na exportação. Arquivos já registrados e atos anteriores não são reemitidos ou reescritos. O ato antigo pode não conter os fundamentos detalhados, identificado na UI.
O dossiê é uma projeção de leitura composta de documentos e registros existentes, não um PDF consolidado assinado. A lista de atos mantém o limite de 100 do read store; exportação massiva/paginação fora do escopo deste protótipo. PDFs são cópias registradas, não assinaturas PAdES; sem comprovação de certidão governamental externa, sem dados reais, sem IA e sem serviço pago. Sem nova migração.

## Certificação dirigida
Backend: build sem avisos/erros; cert-20261129-114457 5/5 (dossier_basis, cartorio_receipts, document_contract, pdf_verification, security_smoke). O teste dossier_basis demonstra nova prova invalidando parecer e bloqueando janela antiga, preservando o ato assinado e os bytes do PDF anterior. Novo parecer registra prova pendente. As seis exportações do caso concluído foram verificadas; fundamentos comparados com digest da evidência e evento de revisão; autorizações comparadas com as tabelas da operação; isolamento preservado. Arquitetura aprovada.
Frontend: TypeScript/Vite aprovado; browser-cartorio confirma arquivo original, editado, desconhecido e conferência de amostra/ato sem download; browser-ui-audit após ajuste 21 estados/páginas, sem violações axe detectadas e sem overflow; link direto para evidência, revisão humana e atualização da situação de PDF verificados; browser-ui-recovery aprovado. Captura do dossiê mobile inspecionada. Evidências em local-data ignorado pelo git.
Limites: suíte integral do backend e jornada manual completa das duas famílias não reexecutadas neste checkpoint. Dossiê concluído verificado pelo backend, interface do dossiê em construção testada em navegador; teste específico do dossiê final completo em navegador não executado. Sem validação humana, conformidade WCAG integral ou publicação pública.
