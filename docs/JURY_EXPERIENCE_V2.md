# Experiência da banca — Perene V2

> Documento histórico de um baseline anterior. Para o estado vigente, consulte [o índice](README.md) e [a arquitetura atual](ARCHITECTURE_CURRENT.md).

## Decisão de produto
O público primário da entrega do hackathon é a banca, não um titular real. A página inicial (/) e /?view=demo apresentam o problema, os dois casos fictícios, a proposta de valor e o que testar. A jornada guiada é a ação principal; o modo livre e as evidências técnicas são caminhos secundários. Nenhum cadastro, documento real ou instalação é necessário no ambiente hospedado.

## Jornada principal
1. Vontade registrada: distribuição entre beneficiários, três pessoas de confiança, termo versionado.
2. Documento adulterado: o juiz atua como operador. A API cria evidência sintética inválida; o navegador verifica a assinatura e mostra motivos; rejeitar e solicitar correção registra decisão. O assessor envia evidência válida; a aprovação explícita do avaliador aciona a mesma API do modo livre. A interface aguarda o carregamento antes de habilitar a decisão.
3. Comunicação: tentativa real da API no contato desatualizado; o usuário escolhe avançar pelo canal alternativo. Convites privados e identidades são preparados pelos comandos existentes.
4. Confirmações e regras: dois perfis distintos confirmam; pareceres da API mostram condições atendidas, conta supervisionada ou impedimento, conforme a família.
5. Almeida: a banca autoriza uma proposta e, como cada beneficiário, confirma cada operação fictícia; o recibo é consultado no servidor. Duarte: a banca abre uma contestação e confere estado bloqueado, sem execução patrimonial. Ao finalizar, o sistema consulta atos assinados e verifica o histórico como titular.

A preparação de tarefas repetitivas e a troca de papéis são automatizadas pelo cliente; decisões de revisão, autorização e confirmação final têm ação explícita. A explicação identifica o papel em cada etapa. O backend, permissões, locks, transações, regras, assinatura e ledger continuam iguais. Não existe novo endpoint nem atalho de autorização. A jornada demonstra atos reais do simulador, não um vídeo nem um conjunto de dados estático. Sair preserva os comandos já registrados, mas não retoma automaticamente a sequência guiada após recarregar.

## Navegação
- /: demonstração, histórias, teste rápido e modo livre.
- /?view=registry&fresh=1: registro manual desde o início.
- /?view=succession: inspeção completa e troca explícita de perfil, incluindo os cenários parcialmente preparados.
- /?view=verify: comparação original/adulterado com explicação da integridade.
- /?view=act&id=...: ato privado verificável, QR e impressão/PDF.
- /?view=pitch e /?view=evidence: material da banca e evidências, separados do fluxo principal.

## Linguagem e erros
Uma decisão principal por etapa. Mostrar o que aconteceu, o que é necessário e a consequência. Termos técnicos, hash e identificadores ficam em detalhes expansíveis. Erros conhecidos passam por mapa central; Retry-After e recuperação limitada permanecem. Falhas de rede/5xx não repetem mutações automaticamente. Expor opção de inspecionar o processo em vez de reiniciar silenciosamente. A interface não substitui a proteção da API.

## Verificação
Testes de navegador em desktop/mobile com browser-jury.mjs: ambas histórias completas, validação original/adulterada, contato alternativo, decisões e atos, auditoria, sem overflow horizontal. O teste de limitação de requisições injeta 429 no início e na revisão. Capturas em local-data/browser-jury (ignoradas pelo Git). Resultado final e regressão dos fluxos anteriores em BUILD_STATUS.md. Não é piloto humano, nem confirmação de que a banca achou a interface fácil. Não é deploy público.
