# Verificação de PDF registrado — 29/11/2026

> Registro da implementação na data indicada; os incrementos posteriores constam em [documentação vigente](README.md).

## Fluxo real
A página /?view=verify aceita um arquivo PDF escolhido pelo avaliador, com limite local de 10 MiB. O código é opcional: busca por hash exato reconhece originais renomeados; quando o código consta no nome, é preenchido automaticamente. Um código conhecido permite distinguir cópia diferente de arquivo desconhecido. O navegador calcula SHA-256 dos bytes e envia apenas código e digest. Não há upload de conteúdo ao servidor, OCR, interpretação de PDF externo ou alteração de dados patrimoniais. O arquivo escolhido não é renderizado nem executado pela aplicação. A verificação pública possui dois PDFs reais baixáveis; o original é persistido e o alterado não recebe um novo registro. Um jurado pode usar um editor independente.

## Contrato
- GET /api/v1/verification/sample/original ou /altered: PDF público sem sessão; não contém dados privados.
- GET /api/v1/acts/{id}/pdf: exportação de ato autorizado após validação de assinatura do ato e vínculo com auditoria.
- GET /api/v1/evidence/{id}/pdf: cópia de evidência apresentada, com indicação de fonte inconsistente se necessário.
- POST /api/v1/verification/pdf {code: UUID ou null, digest: 64 caracteres hex minúsculos}: consulta sem efeitos no processo. MATCH, DIFFERENT, UNKNOWN, SUPERSEDED, REVOKED, HISTORICAL, SOURCE_INVALID, PENDING_REVIEW, EVIDENCE_APPROVED, REJECTED ou REGISTRY_UNAVAILABLE.
- Código privado nunca substitui autorização: mesma política de leitura da evidência/ato; desconhecido e inacessível indistinguíveis. Não é consulta pública de patrimônio. QR na visualização do ato abre a página de verificação com código preenchido. PDF impresso pelo navegador não é o PDF registrado.

## Engenharia
Migrations 023–025: document_pdf com bytes originais (até 128 KiB), digest, código único, FK do ato ou evidência, e índice de busca por digest e escopo. Registro no primeiro download; INSERT idempotente, sem UPDATE/DELETE para runtime, retenção por cascade. PDF textual inerte, fonte WinAnsi e caracteres não suportados representados de forma explícita, sem biblioteca de geração externa; registro preserva os bytes apesar de atualizações do renderizador. A fonte assinada ECDSA P-256 é distinta do PDF, cujo vínculo é conferido no registro da Perene. A aprovação continua decisão humana e gate no backend. A verificação de arquivo não é assinatura PDF PAdES/ICP-Brasil, autoridade jurídica, identificação civil, prova de autenticidade de certidão de terceiros nem verificação offline independente do servidor. O endpoint antigo de amostra criptográfica fica por compatibilidade com testes; não é usado pela interface nova.

## Evidências
Cert-20261129-112836: pdf_verification, document_contract, cartorio_receipts, security_smoke 4/4; cert-20261129-113059: cartorio_receipts com todos os 6 PDFs e retention_smoke com PDF registrado/imutabilidade/cascade 2/2. Build C# sem erros/avisos, TypeScript/Vite aprovado. Edge/Playwright browser-cartorio: download real, original, edição de data independente, cópia modificada, renomeado, desconhecido, termo privado, QR, isolamento. Browser-ui-audit: 18 estados, zero violações axe detectadas e zero overflow; não equivale a conformidade WCAG. Browser-ui-recovery passou. Original, alterado, termo e evidência renderizaram em PDFium; original, termo, evidência inspecionados. Dados de teste em local-data/pdf-checks e local-data/browser-cartorio (ignorados). Sem publicação externa.

## Limites
Certificação dirigida à funcionalidade documental e regressões listadas; suíte completa e jornada integral das duas famílias no novo guia contextual não foram reexecutadas neste checkpoint. O guia unificado já estava em alterações locais anteriores, preservadas junto à integração; a certificação integral dele permanece pendente. Documentos externos arbitrários podem ser verificados como arquivos, mas não são importados como novas provas jurídicas do processo; as evidências do cartório continuam sintéticas.
