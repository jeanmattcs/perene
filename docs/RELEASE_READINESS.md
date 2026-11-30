# Estado de entrega e validação

Revisão documental: 30/11/2026. Código de referência: `0eacefa`. Não é nova certificação, nem validação humana/jurídica. Fonte de resultados: relatórios de execução [BUILD_STATUS](BUILD_STATUS.md), [PDF](PDF_VERIFICATION_V1.md), [dossiê](SUCCESSION_DOSSIER_V1.md) e [jornada](USER_JOURNEY_V1.md).

## Escopo e estado

| Capacidade | Estado |
| --- | --- |
| Vontade versionada, comunicação e beneficiários | Implementado e testado no simulador |
| Verificação documental e revisão independente | Implementado e testado; fonte fictícia |
| Confirmações, contestação, revogação e regras jurisdicionais | Implementado e testado em cenários específicos |
| Portabilidade, resgate e autorizações | Almeida concluída pelo navegador |
| Representação supervisionada | Backend testado; Duarte na UI até contestação, sem execução supervisionada |
| Auditoria, termos, pareceres, recibos e PDFs | Implementado e testado; dossiê final completo ainda sem teste específico de navegador |
| Âncora EVM | Local, opcional; sem testnet pública |
| Mercado secundário | Fora do recorte médio; não implementado |

O [mapa R01–R16 anterior](RELEASE_READINESS_HISTORICAL.md) e a [matriz T01–T46](CERTIFICATION_MATRIX.md) conservam a rastreabilidade histórica; não constituem avaliação integral da revisão atual.

## Evidência de teste

| Rodada | Resultado observado | Limitação |
| --- | --- | --- |
| 28/11, cartório V1 | Regressão integral 41/41, checks domínio/aplicação 36/36 | Antes do PDF persistente e dossiê estendido |
| 29/11, PDF | 4/4 + 2/2 execuções dirigidas, arquivo alterado, desconhecido, vigência, isolamento e retenção | Grupos sobrepostos; não soma de suítes independentes |
| 29/11, dossiê | 5/5 suítes dirigidas, invalidação de parecer, fundamentos e autorizações | Não substitui regressão integral |
| 29/11, jornada | Almeida guiada: 60 POST e 6 atos; Duarte livre: 46 POST e 4 atos; zero erros observados | A antes do último ajuste textual; B sem recebimento supervisionado |
| 29/11, UI | 21 estados sem violações axe detectadas ou overflow, inbox 109 respostas sem erro, recuperação 429/503 | Varredura antes do último ajuste textual; não conformidade WCAG integral |
| 28/11, entrega | TLS local, reinício, backup/restore e 336 operações sem falhas em fases curtas 1/5/10 sessões | Baseline schema 22; não capacidade máxima, carga sustentada ou produção |

Não atribua os resultados a commits posteriores sem reexecutar. Logs e capturas são locais e ignorados pelo Git; os scripts de reprodução estão no repositório. Sem participantes humanos até o último registro.

## Gates antes da submissão

- [ ] Reexecutar regressão integral no candidato final, incluindo migrations 025 e build Release.
- [ ] Verificar UI de recebimento supervisionado e dossiê concluído.
- [ ] Piloto humano real e registro de observações.
- [ ] Resolver o escopo das ferramentas copyleft: axe-core MPL-2.0 (dev/test) e compilador Solidity GPLv3 (externo, teste da ?ncora); obter confirma??o escrita de que est?o fora do item 13.5 ou remover/substituir; revisar Foundry/Anvil e demais licen?as.
- [ ] Autorizar e publicar repositório e demo HTTPS; conferir links em aba anônima.
- [ ] Publicar apresentação externa (vídeo ou slides), confirmar requisitos e prazo oficiais.
- [ ] Submeter na plataforma e verificar confirmação de envio.

Consulte [kit de submissão](SUBMISSION_KIT.md). Não há remote Git configurado, deploy público, pitch publicado ou submissão confirmada. O laboratório local não atende ao gate público. Não alegar certificação de segurança, acessibilidade, conformidade legal ou nível difícil completo.
