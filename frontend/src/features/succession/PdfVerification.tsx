import RegisteredPdfCheck, { checkPdfBytes } from './RegisteredPdfCheck';
import { useState, type FormEvent } from 'react';

const sampleCode = '9e6dc404-5a7d-4e0d-a632-6f6db5881a71';
const codePattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const MAX_BYTES = 10 * 1024 * 1024;
type Result = {
  status:
    | 'MATCH'
    | 'DIFFERENT'
    | 'UNKNOWN'
    | 'SUPERSEDED'
    | 'REVOKED'
    | 'HISTORICAL'
    | 'REGISTRY_UNAVAILABLE'
    | 'SOURCE_INVALID'
    | 'REJECTED'
    | 'PENDING_REVIEW'
    | 'EVIDENCE_APPROVED';
  state?: string;
};
const results: Record<Result['status'], { title: string; detail: string; tone: string }> = {
  MATCH: {
    title: 'Documento íntegro',
    detail:
      'O arquivo selecionado é idêntico ao PDF registrado pela Perene. Não foi encontrada alteração nos seus bytes.',
    tone: 'valid',
  },
  DIFFERENT: {
    title: 'Documento diferente do original',
    detail:
      'A impressão digital do arquivo não corresponde à do PDF registrado com esse código. Pode ter sido editado, convertido ou substituído. Solicite o original.',
    tone: 'invalid',
  },
  UNKNOWN: {
    title: 'Documento não reconhecido',
    detail:
      'Não encontramos um PDF registrado disponível para esse código. Confira o código ou abra a sessão que emitiu o documento.',
    tone: 'neutral',
  },
  SUPERSEDED: {
    title: 'Documento íntegro, mas substituído',
    detail:
      'O arquivo corresponde ao original registrado, mas uma nova versão da instrução está vigente. Consulte o documento mais recente.',
    tone: 'neutral',
  },
  REVOKED: {
    title: 'Documento íntegro, mas revogado',
    detail:
      'O arquivo corresponde ao original, mas o processo foi revogado. Não autoriza novas movimentações.',
    tone: 'neutral',
  },
  HISTORICAL: {
    title: 'Documento íntegro — parecer histórico',
    detail:
      'O arquivo corresponde ao parecer emitido. Consulte o processo para saber se a decisão ainda está vigente.',
    tone: 'neutral',
  },
  SOURCE_INVALID: {
    title: 'Arquivo registrado, fonte inválida',
    detail:
      'O PDF corresponde ao documento apresentado, mas a assinatura ou os dados da fonte não atendem às regras. Não pode ser aprovado.',
    tone: 'invalid',
  },
  REJECTED: {
    title: 'Documento rejeitado',
    detail:
      'O PDF corresponde ao arquivo registrado, mas o operador rejeitou o documento. Consulte a decisão no processo.',
    tone: 'invalid',
  },
  PENDING_REVIEW: {
    title: 'Documento íntegro, aguardando revisão',
    detail:
      'O PDF corresponde ao original e a fonte passou pelas verificações do simulador. Ainda é necessária a decisão do operador.',
    tone: 'neutral',
  },
  EVIDENCE_APPROVED: {
    title: 'Documento íntegro, revisão registrada',
    detail:
      'O PDF corresponde ao original apresentado e há uma aprovação documental registrada. Isso não autoriza movimentações automaticamente.',
    tone: 'valid',
  },
  REGISTRY_UNAVAILABLE: {
    title: 'Verificação inconclusiva',
    detail:
      'Não foi possível confirmar a integridade do registro de origem. Consulte o cartório antes de utilizar este documento.',
    tone: 'invalid',
  },
};
export default function PdfVerification() {
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('code') ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const select = (f: File | null) => {
    setResult(null);
    setError('');
    setFile(f);
    if (f) {
      const found = f.name.match(codePattern);
      if (found) setCode(found[0]);
    }
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !file) return;
    setResult(null);
    setError('');
    if (code.trim() && !new RegExp('^' + codePattern.source + '$', 'i').test(code.trim())) {
      setError('Informe o código de verificação impresso no documento.');
      return;
    }
    if (file.size < 5 || file.size > MAX_BYTES) {
      setError('Selecione um PDF de até 10 MB.');
      return;
    }
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
        setError('O arquivo não começa com um cabeçalho PDF. Selecione o arquivo original.');
        return;
      }
      setResult((await checkPdfBytes(bytes, code.trim() || null)) as Result);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Não foi possível verificar o arquivo. Tente novamente.',
      );
    } finally {
      setBusy(false);
    }
  };
  const r = result ? results[result.status] : null;
  return (
    <main id="main-content" tabIndex={-1} className="service-main pdf-verify">
      <a className="nav-link service-back" href="/">
        ‹ Voltar ao início
      </a>
      <h1>Verificar um documento</h1>
      <p className="service-description">
        Documentos fundamentam decisões sobre direitos e recebimentos. Confira se o PDF permanece
        igual à versão registrada, para identificar alterações antes de utilizá-lo.
      </p>
      <div className="verification-layout">
        <section aria-labelledby="verify-file-title">
          <h2 id="verify-file-title">Seu documento</h2>
          <form onSubmit={verify} className="panel pdf-upload">
            <label className="field">
              Selecione um PDF
              <input
                type="file"
                accept=".pdf,application/pdf"
                disabled={busy}
                onChange={(e) => select(e.target.files?.[0] ?? null)}
                required
              />
            </label>
            <p className="service-caption">
              Até 10 MB. O arquivo permanece no seu navegador; somente a impressão digital e o
              código são consultados.
            </p>
            <label className="field">
              Código de verificação (opcional)
              <input
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setResult(null);
                  setError('');
                }}
                disabled={busy}
                maxLength={36}
                placeholder="Código impresso no PDF"
                autoComplete="off"
              />
            </label>
            <p className="service-caption">
              O código permite identificar um arquivo alterado. Quando o nome do arquivo contém o
              código, ele é preenchido automaticamente.
            </p>
            <button className="primary" disabled={busy || !file}>
              {busy ? 'Verificando…' : 'Verificar documento'}
            </button>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </form>
          {r && (
            <section aria-live="polite" className={'service-result ' + r.tone}>
              <h2>{r.title}</h2>
              <p>{r.detail}</p>
              <p className="service-caption">Arquivo analisado: {file?.name}</p>
            </section>
          )}
        </section>
        <section aria-labelledby="examples-title">
          <h2 id="examples-title">Experimente a proteção na prática</h2>
          <p>
            Compare um documento registrado com uma cópia modificada e observe como a Perene
            identifica a divergência.
          </p>
          <RegisteredPdfCheck id={sampleCode} path="/verification/sample/original" sample />
          <details>
            <summary>Baixar arquivos de exemplo</summary>
            <p>
              Baixe um dos PDFs, abra-o e selecione o arquivo acima. Você também pode editá-lo com
              qualquer editor de PDF ou testar outro arquivo.
            </p>
            <div className="service-list">
              <a
                className="service-destination"
                href="/api/v1/verification/sample/original"
                download
              >
                <div>
                  <strong>Baixar PDF original</strong>
                  <p>Certidão fictícia registrada na Perene.</p>
                </div>
                <span aria-hidden="true">↓</span>
              </a>
              <a
                className="service-destination"
                href="/api/v1/verification/sample/altered"
                download
              >
                <div>
                  <strong>Baixar PDF modificado</strong>
                  <p>Mesmo código, conteúdo alterado sem novo registro.</p>
                </div>
                <span aria-hidden="true">↓</span>
              </a>
            </div>
            <p>
              <button
                type="button"
                className="service-link-button"
                disabled={busy}
                onClick={() => {
                  setCode(sampleCode);
                  setResult(null);
                  setError('');
                }}
              >
                Usar código do exemplo
              </button>
            </p>
            <p className="service-caption">
              Ambos são documentos fictícios. Você escolhe o arquivo a verificar; o resultado não
              depende do nome dele.
            </p>
          </details>
        </section>
      </div>
      <section className="service-explanation">
        <h2>O que o resultado significa?</h2>
        <p>
          Um resultado íntegro indica que o arquivo corresponde ao registro. Uma divergência exige
          consultar a versão registrada antes de fundamentar uma decisão. Isso não comprova a
          veracidade das informações nem a validade jurídica do documento.
        </p>
        <details>
          <summary>Como funciona a verificação?</summary>
          <p>
            A impressão digital SHA-256 representa todos os bytes do PDF. Uma nova gravação pode
            gerar diferença. Não validamos certidões governamentais, identidades reais nem
            assinaturas ICP-Brasil. Documentos privados exigem sessão autorizada.
          </p>
        </details>
      </section>
    </main>
  );
}
