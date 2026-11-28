# Perene — fundação .NET

Código iniciado em 28/11/2026 após 09h de Brasília. Projeto independente, dados fictícios, zero IA na aplicação. Status: registro versionado implementado; P0 ainda incompleto. Notas de estudo anteriores à janela em C:\Users\jeanm\Desktop\desenvolvimento\perene\docs, preservadas; não publicar automaticamente. Admissibilidade e licenças ainda requerem confirmação.

## Ambiente local
SDK 10.0.404 instalado em D:\PereneDev\dotnet; cache e código no D: porque C: está criticamente cheio. Docker Desktop e imagem PostgreSQL 17 existentes. Database exclusiva perene-dev, bind em local-data/postgres, localhost:55432. Segredo aleatório em .env ignorado por Git, não publicar. API local 127.0.0.1:5080. Execute start-local.ps1 de PowerShell. Para teste: py -3 tests/smoke.py em outra janela. Não iniciar outro container/serviço na mesma porta. Sem conta, deploy, GitHub ou testnet criados.

## Resultado observado em 28/11
12/12 verificações de domínio, incluindo 1000 alocações com seed, 7/7 verificações HTTP com PostgreSQL real, build C# 0 erros/avisos e frontend TypeScript/Vite concluído. 8 tabelas de registro. Teste concorrente retornou 201/409 e uma nova versão; cadeia local íntegra. A verificação de UI foi entrega HTML, não teste de navegador completo. Não há liquidação, comunicação de evento, quórum, motor de políticas, contestação, revogação ou blockchain implementados. Não alegar P0 completo. Testes T01–T46 e AN01–AN06 continuam parcialmente pendentes.

## Segurança e limites
Cookie demo, CSRF, origem, isolamento de sessão, restrições relacionais e locks de publicação. TTL cleanup, autorização multiator e auditoria de supply chain ainda pendentes. Não usar dados reais. Implementação de registro local não constitui autorização sucessória. 


## Atualização — sucessão e políticas

Migration 002/003, jornada de registro até parecer, 20/20 domínio e 7/7 + 9/9 HTTP em suítes separadas. Abrir http://127.0.0.1:5080/ no PC, iniciar família, publicar instrução, clicar Acompanhar sucessão e alternar perfis da demo. Para evitar 429 ao executar smoke consecutivamente, aguardar renovação do limite antes de nova suíte ou reiniciar somente a API de desenvolvimento. Ver docs/BUILD_STATUS.md. P0 ainda incompleto.


## Piloto humano local

Abrir http://127.0.0.1:5080/ no computador. Ler docs/HUMAN_TEST.md e docs/CERTIFICATION_MATRIX.md. Ambiente fictício com portabilidade/resgate, contestação, revogação e relógio de demo. Usuário PostgreSQL perene_runtime; provision-runtime.ps1 após migrations. Nenhum teste humano ainda. Não publicar sem gates de edital/licenças/deploy.


## Arquitetura vigente

Ver docs/ARCHITECTURE_CURRENT.md. SDK e dependências fixados; iniciar com start-local.ps1; regressão com tests/certify.ps1 -LeaveRunning; pacote Release com publish-local.ps1; cleanup-expired.ps1 lista candidatos por padrão (remoção explícita com -Apply). Nenhum deploy público efetuado.


## Próxima implementação

Consultar [docs/CONTINUATION_INDEX.md](docs/CONTINUATION_INDEX.md) para o contrato de produto, UX, avaliação, auditoria e plano P1. Documentação não equivale a funcionalidades implementadas.
