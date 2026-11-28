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
  const verify = async (tampered: boolean) => {
    if (!sample) return;
    setChanged(tampered);
    setResult(null);
    setError('');
    try {
      setResult(await verifyBundle(sample, tampered ? sample.tamperedPayload : sample.payload));
    } catch {
      setError('Verificação criptográfica indisponível neste navegador.');
    }
  };
  return (
    <>
      <Header />
      <main className="guide">
        <section className="panel">
          <p className="eyebrow">TESTE RÁPIDO · DOCUMENTOS</p>
          <h1>Confira a integridade de um documento</h1>
          <p>
            Primeiro, verifique o original. Depois, escolha a cópia adulterada: apenas o nome muda,
            mas a assinatura deixa de corresponder. Nenhum documento real é utilizado.
          </p>
          <button disabled={!sample} className="primary" onClick={() => void verify(false)}>
            Verificar documento original
          </button>{' '}
          <button disabled={!sample} onClick={() => void verify(true)}>
            Verificar documento adulterado
          </button>
          {sample && (
            <div className="document-preview">
              <h2>Certidão fictícia do evento</h2>
              <p>Nome: {changed ? 'Pessoa alterada' : 'Pessoa demonstrativa'}</p>
              <p>Data: 28/11/2026</p>
            </div>
          )}
          {result !== null && (
            <p role="status" className={result ? 'success' : 'error'}>
              {result
                ? 'Integridade confirmada no navegador.'
                : 'Adulteração detectada: assinatura ou digest não corresponde.'}
            </p>
          )}
          {result !== null && (
            <p className="note">
              A assinatura indica se o conteúdo foi alterado. Ela não comprova a veracidade jurídica
              de um documento.
            </p>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <a className="nav-link" href="/?view=demo">
            Voltar à demonstração
          </a>
        </section>
      </main>
    </>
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
