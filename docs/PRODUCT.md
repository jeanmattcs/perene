# Produto e jornadas

Estado de referência: implementação local em `0eacefa`, 29/11/2026. Revisão documental em 30/11. Não é uma avaliação de usuários reais.

## Problema e valor

Em uma sucessão, a família precisa descobrir quem tem direito ao patrimônio, qual instrução continua vigente, quais documentos são necessários e quais condições impedem ou permitem o recebimento. A Perene coordena essas etapas em um processo explicável e verificável, sem atribuir ao usuário a complexidade da infraestrutura.

O diferencial do protótipo é reunir **vontade versionada, proteção de beneficiários, decisões fundamentadas e histórico de autorizações**. PDF, criptografia e âncora são mecanismos de confiança, não a finalidade do produto. A hipótese comercial é oferecer essa infraestrutura a instituições que atendem famílias (B2B/B2C intermediado); demanda, custos e impacto comercial ainda não foram medidos.

## Papéis

| Papel | Objetivo |
| --- | --- |
| Titular | Registrar a vontade e consultar versões |
| Assessor | Comunicar evento, apresentar comprovante e registrar vínculos |
| Operador | Localizar beneficiários, revisar documentos e emitir decisões |
| Beneficiário | Aceitar convite, apresentar provas e escolher o recebimento quando permitido |
| Pessoa de confiança | Confirmar ou contestar o evento |
| Representante | Comprovar vínculo e atuar para recebimento supervisionado |
| Autorizador financeiro | Conferir e autorizar uma proposta específica, sem executá-la |

A troca de personagem e o avanço de relógio são recursos do simulador, não autenticação real. As permissões continuam aplicadas no servidor.

## Jornadas

- Almeida: registro → comunicação → convite → identificação → duas confirmações distintas → pareceres → prazo e escolhas → revisão institucional → cotação e autorização independente → confirmação → comprovantes.
- Duarte: o mesmo início, com representação de menor, conta supervisionada, restrições jurisdicionais e contestação. O teste integral de UI terminou em bloqueio; não executou recebimento supervisionado.
- O guia é uma camada opcional de dicas contextuais sobre as mesmas telas e ações. Não cria casos, publica instruções nem aprova documentos automaticamente.

## Documentos como fundamento

| Registro | Finalidade |
| --- | --- |
| Termo | Preservar a vontade e identificar a versão |
| Protocolo | Registrar comunicação do evento |
| Evidência revisada | Comprovar dados apresentados e decisão do operador |
| Parecer | Explicar regras e provas consideradas na emissão |
| Comprovante | Identificar a operação e as autorizações utilizadas |

A central de documentos permite conferir evidências e atos emitidos; o dossiê organiza os registros autorizados em cinco grupos. A conferência de PDF funciona no navegador, sem exigir download; o usuário também pode fornecer arquivo próprio. Uma prova substituída pode invalidar o parecer vigente, sem alterar o documento histórico. A fonte assinada, a integridade do arquivo, sua vigência e a aprovação humana são verificações distintas.

## Escopo

D-6 médio: registro, comunicação, verificação fictícia, regras de múltiplas jurisdições, portabilidade/resgate e auditoria. Aster, Meridian e Solaris não correspondem a legislação real. Sem custódia, KYC, dados pessoais reais, transferências financeiras, ICP-Brasil/PAdES, IA no runtime, mercado secundário ou blockchain pública. A âncora local é opcional.

## Referências e decisões

- [Jornada simplificada e pesquisa de hackathons](USER_JOURNEY_V1.md)
- [Direção visual NHS App](UI_DIRECTION_V4.md)
- [PDF registrado](PDF_VERIFICATION_V1.md)
- [Dossiê e fundamentos](SUCCESSION_DOSSIER_V1.md)
- [Piloto de compreensão ainda pendente](HUMAN_TEST.md)

## Aceite e paises ficticios

Aster, Meridian e Solaris são jurisdições fictícias dos cenários. A estrutura está fixada em AST (Aster) no motor; isso não identifica o país de origem do titular. O seed associa Clara a AST, Miguel e Lia a MER e Theo a SOL; a origem dos titulares não está explicitamente modelada no seed observado. Antes da entrega, tornar explícita a origem fictícia de cada família na jornada e verificar a coerência com as regras da estrutura e beneficiários. Não alegar que essa alteração já foi implementada. Ver [rastreabilidade](EDICT_TRACEABILITY.md).
