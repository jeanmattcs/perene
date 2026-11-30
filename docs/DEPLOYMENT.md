# Implantação

## Laboratório local

O ambiente de entrega utiliza PostgreSQL, API ASP.NET Core e Caddy em Docker Compose. O banco permanece em rede interna. A API utiliza um usuário de banco restrito e o proxy oferece HTTPS local em 127.0.0.1:5443.

```powershell
.\publish-local.ps1
.\deploy\start-lab.ps1
```

A CA local não é um certificado público. O laboratório não deve ser exposto diretamente à internet.

Para backup e restauração em ambiente isolado:

```powershell
.\deploy\backup-restore-lab.ps1
```

Os testes de entrega estão em tests/delivery_smoke.py, tests/delivery_load.py e tests/delivery_log_privacy.py. Consulte [Desenvolvimento](DEVELOPMENT.md) para os pré-requisitos.

## Ambiente público

A publicação da aplicação requer domínio autorizado, TLS válido, segredos externos ao repositório, banco privado, limites de recursos, monitoramento e política de retenção. Os endpoints /livez e /healthz distinguem a disponibilidade do processo da prontidão do serviço.

O proxy deve aceitar apenas hosts previstos e encaminhar cabeçalhos de proxies confiáveis. A rotina de manutenção utiliza privilégios próprios e deve ser executada em ambiente controlado. A âncora EVM não é necessária para iniciar o produto.

O ambiente público ainda não está configurado.
