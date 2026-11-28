import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { get } from '../../api/client';
import { verifyBundle, type SignedBundle } from './DocumentPreview';
import { actLabels, actStates, type ActSummary } from './DossierPanel';

type Act = SignedBundle & { summary: ActSummary; verified: boolean; auditMatches: boolean };
type PublicSample = SignedBundle & { tamperedPayload: string; scope: string };
function Header() {
  return (
    <header>
      <a className="brand" href="/?view=demo">
        perene<span>.</span>
      </a>
      <span className="demo">Cartório digital fictício</span>
    </header>
  );
}
export function VerificationPage() {
  const [sample, setSample] = useState<PublicSample | null>(null);
  const [changed, setChanged] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    void get<PublicSample>('/verification/demo', undefined, undefined, abort.signal)
      .then(setSample)
      .catch((e: Error) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, []);
  const [checking, setChecking] = useState(false);
  const verify = async (tampered: boolean) => {
    if (!sample) return;
    setChanged(tampered);
    setResult(null);
    setError('');
    try {
      setResult(await verifyBundle(sample, tampered ? sample.tamperedPayload : sample.payload));
    } catch {
      setError(
        'Não foi possível verificar neste navegador. Tente novamente em um navegador atualizado.',
      );
    }
  };
  let document: { name?: string; eventDate?: string; issuer?: string } | null = null;
  try {
    if (sample) document = JSON.parse(changed ? sample.tamperedPayload : sample.payload);
  } catch {
    /* render a readable error below */
  }
  const run = async (tampered: boolean) => {
    setChecking(true);
    try {
      await verify(tampered);
    } finally {
      setChecking(false);
    }
  };
  return (
    <div className="process-app">
      <Header />
      <main className="service-main">
        <a className="nav-link service-back" href="/">
          ‹ Voltar à demonstração
        </a>
        <h1>Verificar um documento</h1>
        <p className="service-description">
          Confira se o conteúdo de um documento foi alterado depois de assinado. Use os dois
          exemplos fictícios para testar a verificação.
        </p>
        <div className="verification-layout">
          <section aria-labelledby="examples-title">
            <h2 id="examples-title">Escolha um exemplo</h2>
            <div className="service-list">
              <article className="verification-option">
                <h3>Documento original</h3>
                <p>O conteúdo permanece como foi emitido.</p>
                <button
                  className="primary"
                  disabled={!sample || checking}
                  onClick={() => void run(false)}
                >
                  Verificar documento original
                </button>
              </article>
              <article className="verification-option">
                <h3>Cópia alterada</h3>
                <p>O nome foi alterado, mas a assinatura original foi mantida.</p>
                <button disabled={!sample || checking} onClick={() => void run(true)}>
                  Verificar documento adulterado
                </button>
              </article>
            </div>
            {!sample && !error && <p role="status">Carregando os exemplos…</p>}
            {sample && !document && (
              <p role="alert">Não foi possível ler o documento de exemplo.</p>
            )}
          </section>
          <section aria-labelledby="preview-title">
            <h2 id="preview-title">Documento e resultado</h2>
            {document && (
              <article className="verification-paper">
                <div className="verification-paper-head">
                  <span>perene.</span>
                  <span>EXEMPLO FICTÍCIO</span>
                </div>
                <h3>Certidão fictícia do evento</h3>
                <dl>
                  <div>
                    <dt>Nome</dt>
                    <dd>{document.name ?? 'Não informado'}</dd>
                  </div>
                  <div>
                    <dt>Data do evento</dt>
                    <dd>{document.eventDate?.split('-').reverse().join('/') ?? 'Não informada'}</dd>
                  </div>
                  <div>
                    <dt>Emissor</dt>
                    <dd>Cartório de demonstração Perene</dd>
                  </div>
                </dl>
                <p className="service-caption">Sem validade jurídica.</p>
              </article>
            )}
            {checking ? (
              <p role="status">Verificando assinatura…</p>
            ) : result !== null ? (
              <div role="status" className={'service-result ' + (result ? 'valid' : 'invalid')}>
                <h3>{result ? 'Documento íntegro' : 'Documento alterado'}</h3>
                <p>
                  {result
                    ? 'Integridade confirmada no navegador.'
                    : 'Adulteração detectada: assinatura ou digest não corresponde.'}
                </p>
                <p>
                  {result
                    ? 'O conteúdo corresponde à assinatura do emissor fictício.'
                    : 'O conteúdo não corresponde ao documento assinado. Uma nova versão precisa ser apresentada.'}
                </p>
              </div>
            ) : (
              <p className="service-caption">O resultado aparece aqui após a verificação.</p>
            )}
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
          </section>
        </div>
        <section className="service-explanation">
          <h2>O que esta verificação comprova?</h2>
          <p>
            Ela mostra se o conteúdo corresponde à assinatura. Não confirma a autenticidade de uma
            certidão governamental nem sua validade jurídica.
          </p>
        </section>
      </main>
    </div>
  );
}

export function ActPage() {
  const id = new URLSearchParams(location.search).get('id');
  const [act, setAct] = useState<Act | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [local, setLocal] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    if (!id) {
      setError('Código de documento ausente.');
      return;
    }
    void get<Act>('/acts/' + encodeURIComponent(id), undefined, undefined, abort.signal)
      .then(async (d) => {
        if (abort.signal.aborted) return;
        setAct(d);
        try {
          const v = await verifyBundle(d);
          if (!abort.signal.aborted) setLocal(v);
        } catch {
          if (!abort.signal.aborted) setError('Verificação local indisponível neste navegador.');
        }
      })
      .catch((e: Error) => {
        if (!abort.signal.aborted)
          setError(e.message + ' Abra o documento na sessão que o emitiu.');
      });
    return () => abort.abort();
  }, [id]);
  useEffect(() => {
    if (!act) return;
    let active = true;
    const url = new URL(
      '/?view=act&id=' + encodeURIComponent(act.summary.id),
      location.origin,
    ).toString();
    void QRCode.toDataURL(url, { width: 160, margin: 2, errorCorrectionLevel: 'M' })
      .then((value) => {
        if (active) setQr(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [act]);
  let payload: Record<string, unknown> | null = null;
  try {
    if (act) payload = JSON.parse(act.payload);
  } catch {
    /* Invalid payload is reported as unavailable. */
  }
  const facts = payload?.facts as Record<string, unknown> | undefined;
  const people = (payload?.people ?? {}) as Record<string, string>;
  const allocations = (facts?.allocations ?? []) as {
    BeneficiaryId?: string;
    beneficiaryId?: string;
    BasisPoints?: number;
    basisPoints?: number;
  }[];
  const guardians = (facts?.guardians ?? []) as string[];
  const decision = facts?.decision as
    | {
        Outcome?: string;
        outcome?: string;
        ContestDays?: number;
        contestDays?: number;
        RequiredDestination?: string;
        requiredDestination?: string;
      }
    | undefined;
  const money = (v: unknown) =>
    typeof v === 'number'
      ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(v / 100)
      : '—';
  return (
    <>
      <Header />
      <main className="guide">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!act && !error && <p>Carregando ato documental…</p>}
        {act && payload && (
          <section className="panel print-document">
            <p className="eyebrow">PERENE · ATO DOCUMENTAL FICTÍCIO</p>
            <h1>{actLabels[act.summary.kind] ?? act.summary.kind}</h1>
            <p>
              {actStates[act.summary.state] ?? act.summary.state} ·{' '}
              {new Date(act.summary.at).toLocaleString('pt-BR')}
            </p>
            <dl>
              <dt>Código de verificação</dt>
              <dd className="break-value">{act.summary.id}</dd>
              <dt>Ator responsável</dt>
              <dd>{String(payload.actorName)}</dd>
              {payload.subject != null && (
                <>
                  <dt>Beneficiário</dt>
                  <dd>{String(payload.subject)}</dd>
                </>
              )}
              <dt>Referência de auditoria</dt>
              <dd>Evento {act.summary.auditSequence}</dd>
              {act.summary.kind === 'INSTRUCTION_PUBLISHED' && (
                <>
                  <dt>Versão da instrução</dt>
                  <dd>{String(facts?.version)}</dd>
                  <dt>Distribuição</dt>
                  <dd>
                    {allocations.map((a) => {
                      const id = a.BeneficiaryId ?? a.beneficiaryId ?? '';
                      return (
                        <div key={id}>
                          {people[id] ?? 'Beneficiário'}:{' '}
                          {(a.BasisPoints ?? a.basisPoints ?? 0) / 100}%
                        </div>
                      );
                    })}
                  </dd>
                  <dt>Pessoas de confiança</dt>
                  <dd>
                    {guardians.map((id) => (
                      <div key={id}>{people[id] ?? 'Pessoa de confiança'}</div>
                    ))}
                  </dd>
                  <dt>Instruções adicionais</dt>
                  <dd>{String(facts?.Text ?? facts?.text ?? '')}</dd>
                </>
              )}
              {act.summary.kind === 'OPINION_ISSUED' && decision && (
                <>
                  <dt>Resultado</dt>
                  <dd>{decision.Outcome ?? decision.outcome}</dd>
                  <dt>Prazo de contestação</dt>
                  <dd>{decision.ContestDays ?? decision.contestDays} dias</dd>
                  <dt>Destino</dt>
                  <dd>{decision.RequiredDestination ?? decision.requiredDestination}</dd>
                </>
              )}
              {act.summary.kind === 'SETTLEMENT_EXECUTED' && (
                <>
                  <dt>Modalidade</dt>
                  <dd>{facts?.action === 'PORTABILITY' ? 'Portabilidade' : 'Resgate'}</dd>
                  <dt>Cotas</dt>
                  <dd>{String(facts?.units)}</dd>
                  <dt>Valor bruto / penalidade / líquido</dt>
                  <dd>
                    {money(facts?.Gross)} / {money(facts?.Fee)} / {money(facts?.Net)}
                  </dd>
                </>
              )}
            </dl>
            <p className={act.verified && act.auditMatches && local === true ? 'success' : 'note'}>
              {local === null
                ? 'Verificação local em andamento.'
                : local && act.verified && act.auditMatches
                  ? 'Assinatura, digest e referência de auditoria conferidos.'
                  : 'Não foi possível confirmar a integridade completa.'}
            </p>
            <p className="note">
              Este comprovante registra um ato do simulador. Não possui validade jurídica, não é
              certidão oficial e não autoriza movimentação real.
            </p>
            <details>
              <summary>Dados e prova criptográfica</summary>
              <pre className="break-value">{JSON.stringify(facts, null, 2)}</pre>
              <small className="break-value">SHA-256: {act.digest}</small>
            </details>
            {qr && (
              <div className="qr-block">
                <img
                  alt="QR Code do comprovante, acesso restrito à sessão"
                  src={qr}
                  width={160}
                  height={160}
                />
                <small>
                  Verificação por QR Code: exige a sessão autorizada. Nenhum dado patrimonial no
                  código.
                </small>
              </div>
            )}
            <div className="no-print">
              <button onClick={() => window.print()}>Imprimir / salvar PDF</button>{' '}
              <a className="nav-link" href="/?view=succession&section=history">
                Voltar ao processo
              </a>
            </div>
          </section>
        )}
        {!act && error && <a href="/?view=verify">Experimentar verificação pública fictícia</a>}
      </main>
    </>
  );
}
