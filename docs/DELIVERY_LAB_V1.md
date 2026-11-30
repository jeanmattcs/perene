# Perene — laboratório de entrega V1

> Registro da implementação na data indicada; os incrementos posteriores constam em [documentação vigente](README.md).

28/11/2026 | Baseline b5a88ed. Ambiente local isolado, não URL de submissão nem produção financeira.

## Topologia e limites
Compose project perene-delivery-lab: PostgreSQL 17 (rede backend interna, sem porta host), migrator one-shot com role administrativa, API Release .NET 10 em container Linux (artefato framework-dependent gerado pelo publish-local.ps1; não build nativo Linux), Caddy TLS local. Proxy e API usam IPs fixos distintos em rede edge 10.254.71.0/28; backend 10.254.72.0/28. O único bind é 127.0.0.1:5443. Nenhum túnel, DNS ou VPS de outros projetos foi alterado. Imagens fixadas por digests observados, atualizações futuras exigem revisão.
API UID 1654 não-root, read_only, tmpfs /tmp, cap_drop ALL, no-new-privileges. Conecta como perene_runtime; apenas migrator e DB têm segredo administrativo. Segredos gerados localmente em local-data/deploy-secrets, ignorados no Git, montados por Compose. Não são um cofre de segredos; administradores Docker e host continuam privilegiados. .dockerignore restringe contexto ao publish e Dockerfile. Não compartilhar dumps, certificados privados ou arquivos de segredo.
Caddy em TLS internal, certificado para localhost. A CA extraída é apenas a parte pública, usada por Python com validação de hostname e cadeia. Não instalar a CA globalmente, não desativar verificação de TLS. ASP.NET em Production com AllowedHosts localhost e proxy confiável fixo. HSTS local explícito (localhost é excluído por padrão no middleware). Sessões Secure/HttpOnly/SameSite Strict e no-store. Proxy não oferece login adicional.

## Reproduzir
1. Na raiz, executar .\publish-local.ps1 (Release).
2. .\deploy\start-lab.ps1 (cria secrets se ausentes, compose isolado, migrações antes da API).
3. docker compose -p perene-delivery-lab -f deploy/compose.yaml cp proxy:/data/caddy/pki/authorities/local/root.crt local-data/deploy-secrets/lab-ca.crt
4. py -3 -u tests/delivery_smoke.py: valida TLS com CA, HSTS, CSP, cookie e no-store, duas famílias, CSRF, leitura/escrita cross-workspace e reinício. Não executar em ambiente público.
5. .\deploy\backup-restore-lab.ps1: dump custom formato, cópia binária, restauração em base aleatória descartável no mesmo cluster de lab, compara fixture e migration; drop apenas da base de restauração. Backup guardado local-data/delivery-backups. Não é teste de desastre físico, backup externo, RPO ou RTO.
6. py -3 -u tests/delivery_load.py: cria dez sessões por endpoints reais, com reinício controlado após cinco para renovar quota por IP. Não comprova que dez novas sessões de uma mesma rede podem ser criadas imediatamente. 1/5/10 sessões, cada fase 21 s, duas leituras e uma escrita por ciclo, pausa 3 s. Teste de curta duração em laboratório, sem tráfego internet, sem inferência de capacidade máxima.
7. py -3 -u tests/delivery_log_privacy.py: para API do lab, solicita com canários fictícios, verifica log sem valores e reinicia em finally. Não executar contra outros ambientes.
8. Encerrar o lab se necessário: docker compose -p perene-delivery-lab -f deploy/compose.yaml stop. Volumes persistentes preservados.

## Achados
- Primeira subida: colisão de IP .2 atribuído automaticamente à API antes do proxy. Fixado API .3 e proxy .2. Não reutilizar subredes de outros projetos; verificar conflitos ao migrar host.
- TLS: curl Schannel do Windows reclamou de revogação desconhecida de CA local. Python SSL com CA explícita verificou cadeia e hostname sem desligar TLS. Ausência de HSTS em localhost detectada e corrigida pelo proxy.
- Inicialização/restart: breve 502 enquanto API reinicia, depois recuperação; sessão e histórico preservados. Não é alta disponibilidade. Imagem ASP.NET emitiu warning de libgssapi_krb5 ausente (conexão por senha funcionou; Kerberos fora de escopo) e override de HTTP_PORTS. Não alegar zero warnings de infraestrutura.
- Load inicial: Windows localhost tenta IPv6 e depois IPv4 em bind apenas IPv4, ~2s por chamada; consulta HTTPS restringindo apenas DNS do cliente de teste a IPv4 mediu 29,41 ms. Script usa AF_INET só para localhost:5443, mantém hostname e certificado; nenhum ajuste global de rede. Preservar resultado anterior separado.
- Logs: filtro global Caddy remove headers, URI, IP/porta de request e response headers. Não prova ausência de PII em qualquer mensagem textual, exceções da API, backup, dados livres ou log do banco. Revisão operacional integral ainda necessária.
- Fonte de verdade: PostgreSQL. A âncora local continua opcional e separada; nenhum worker blockchain foi adicionado à composição pública de demonstração.

## Gate para publicação real
Escolher host/domínio autorizado e isolado, recursos disponíveis e responsabilidade operacional. Configurar DNS e TLS público válido; AllowedHosts domínio exato; reverse proxy com forwarded headers confiáveis; portas externas apenas 80/443 conforme topologia, banco privado; não expor admin ou RPC. Não instalar CA local nos jurados. Publicar a URL /?view=demo, verificar janela privada de rede externa, executar jornada integral via HTTPS. Definir limites de recursos, retenção, backup externo cifrado, monitoramento/alertas, recuperação e validade até resultado. Rever licenças da infra, imagem base e ferramentas; não declarar homologação legal. Não reutilizar infra Episyne/Nayatsu sem autorização explícita.
A Sepolia pública depende de signer dedicado e testnet ETH gratuito, confirmação real e prova independente. Não comprar ETH nem usar mainnet; não criar link de explorer inventado. Mercado secundário segue condicionado ao escopo D06/D09. Piloto humano e apresentação ainda pendentes.


## Resultados medidos

| Sessões | Leituras | p95 leitura (ms) | Escritas | p95 escrita (ms) |
|---:|---:|---:|---:|---:|
| 1 | 14 | 39,05 | 7 | 92,03 |
| 5 | 70 | 33,26 | 35 | 36,74 |
| 10 | 140 | 40,87 | 70 | 56,41 |

336 operações medidas nas três fases, sem falhas; não inclui setup, TLS local com CA validada. Amostra pequena (especialmente 1 sessão), não estimativa confiável de p95 em produção. Primeira rodada com fallback IPv6 também passou (144 operações medidas), mas p95 ~2,1s. A consulta de diagnóstico isolada em IPv4 mediu 29,41ms. Não usar comparação como ganho de performance do motor.
Backup/restore passou com dump de 115.877 bytes. O teste de logs provocou 502 somente no proxy local e verificou ausência dos canários sintéticos em cookies, headers e query nos logs; API reiniciada e health confirmado. TLS e isolamento foram testados antes da fixação de digests; digests correspondem às imagens observadas no build e inspect. A infraestrutura de entrega é uma nova camada, nenhuma regra de negócio ou contrato HTTP alterado.


## Retenção V2
Migration 015, role perene_maintenance e perfil Compose maintenance, desativado por padrão. Após revisar política de retenção e fazer backup, em ambiente exclusivamente fictício, o operador pode habilitar com docker compose -p perene-delivery-lab -f deploy/compose.yaml --profile maintenance up -d maintenance. A rotina executa no máximo 25 candidatos por hora, preserva lease ativa, não recebe segredo administrativo. Um probe one-shot com UUID inexistente passou; não houve execução contínua nem limpeza em massa. Backup/restore após migration 015 passou (181.849 bytes, fixture versão 1 e evento audit). Ver BUILD_STATUS e RELEASE_READINESS. Não aplicar política de demo a produção financeira.
