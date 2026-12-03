import RegisteredPdfCheck from './RegisteredPdfCheck';
import { labels } from './labels';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import PdfVerification from './PdfVerification';
import { get } from '../../api/client';
import { verifyBundle, type SignedBundle } from './DocumentPreview';
import { actLabels, actStates, type ActSummary } from './DossierPanel';
import { AppShell } from '../../components/AppShell';

type Act = SignedBundle & { summary: ActSummary; verified: boolean; auditMatches: boolean };
const footer = 'Perene · Demonstração educacional. Nenhum dado ou patrimônio real.';
export function VerificationPage() {
  return (
    <AppShell active="verify" crumb="Verificar documento" footer={footer}>
      <PdfVerification />
    </AppShell>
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
      '/?view=verify&code=' + encodeURIComponent(act.summary.id),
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
        Reasons?: string[];
        reasons?: string[];
        MissingEvidence?: string[];
        missingEvidence?: string[];
        PolicyRefs?: string[];
        policyRefs?: string[];
        RequiredDestination?: string;
        requiredDestination?: string;
      }
    | undefined;
  const basis = facts?.basis as
    | {
        instructionId: string;
        structure: string;
        jurisdiction: string;
        policyAsOf: string;
        confirmations: number;
        evidence: {
          id: string;
          kind: string;
          status: string;
          usedAsApproved: boolean;
          reviewSequence: number | null;
        }[];
      }
    | undefined;
  const authorization = facts?.authorization as
    | {
        opinionId: string;
        institutionalReviewer: string;
        financialAuthorizer: string;
        financialAuthorizedAt: string;
        institutionalApprovedAt: string;
        contestClosedAt: string;
      }
    | undefined;
  const listText = (values: string[]) => values.map((v) => labels[v] ?? v).join('; ');
  const money = (v: unknown) =>
    typeof v === 'number'
      ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(v / 100)
      : '—';
  return (
    <AppShell active="succession" crumb="Ato documental" footer={footer}>
      <main id="main-content" tabIndex={-1} className="guide">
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
                  <dd>
                    {labels[decision.Outcome ?? decision.outcome ?? ''] ??
                      'Resultado não informado'}
                  </dd>
                  <dt>Prazo de contestação</dt>
                  <dd>{decision.ContestDays ?? decision.contestDays} dias</dd>
                  <dt>Destino</dt>
                  <dd>
                    {labels[decision.RequiredDestination ?? decision.requiredDestination ?? ''] ??
                      'Não informado'}
                  </dd>
                  <dt>Por que esta decisão foi tomada?</dt>
                  <dd>
                    {listText(decision.Reasons ?? decision.reasons ?? []) ||
                      'Consulte as regras registradas.'}
                  </dd>
                  {(decision.MissingEvidence ?? decision.missingEvidence ?? []).length > 0 && (
                    <>
                      <dt>O que faltou</dt>
                      <dd>
                        {listText(decision.MissingEvidence ?? decision.missingEvidence ?? [])}
                      </dd>
                    </>
                  )}
                  <dt>Regras fictícias aplicadas</dt>
                  <dd>
                    {(decision.PolicyRefs ?? decision.policyRefs ?? []).join(' · ') ||
                      'Nenhuma regra aplicável'}
                  </dd>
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
            {act.summary.kind === 'OPINION_ISSUED' && (
              <section className="dossier-group">
                <h2>Fundamentos na data da decisão</h2>
                {basis ? (
                  <>
                    <p>
                      Jurisdições fictícias: {basis.structure} e {basis.jurisdiction}. Regras
                      avaliadas em {basis.policyAsOf.split('-').reverse().join('/')}.{' '}
                      {basis.confirmations} confirmações do evento.
                    </p>
                    {basis.evidence.map((e) => (
                      <div className="history dossier-row" key={e.id}>
                        <div>
                          <strong>{labels[e.kind] ?? e.kind}</strong>
                          <small>
                            {e.usedAsApproved
                              ? 'Aceito na análise'
                              : 'Não aceito como prova aprovada'}{' '}
                            · {labels[e.status] ?? e.status}
                            {e.reviewSequence != null ? ' · revisão ' + e.reviewSequence : ''}
                          </small>
                        </div>
                      </div>
                    ))}
                    <p className="service-caption">
                      Os documentos podem mudar depois da decisão. Esta lista preserva os
                      fundamentos utilizados na emissão, não o estado atual.
                    </p>
                    <a href="/?view=succession&section=documents">
                      Consultar documentos do processo
                    </a>
                  </>
                ) : (
                  <p>
                    Este parecer foi emitido antes do registro detalhado de fundamentos. Não foi
                    reconstruído retroativamente.
                  </p>
                )}
              </section>
            )}
            {act.summary.kind === 'SETTLEMENT_EXECUTED' && authorization && (
              <section className="dossier-group">
                <h2>Autorizações do recebimento</h2>
                <p>Revisão institucional: {authorization.institutionalReviewer}.</p>
                <p>Autorização financeira independente: {authorization.financialAuthorizer}.</p>
                <p>
                  Datas simuladas: prazo encerrado em{' '}
                  {new Date(authorization.contestClosedAt).toLocaleString('pt-BR')}; autorização em{' '}
                  {new Date(authorization.financialAuthorizedAt).toLocaleString('pt-BR')}.
                </p>
                <a href="/?view=succession&section=review">Consultar decisões do processo</a>
              </section>
            )}
            <p className={act.verified && act.auditMatches && local === true ? 'success' : 'note'}>
              {local === null
                ? 'Verificação local em andamento.'
                : local && act.verified && act.auditMatches
                  ? 'Integridade da assinatura, do conteúdo e da referência de auditoria conferida.'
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
                  alt="QR Code para verificar o PDF, acesso restrito à sessão"
                  src={qr}
                  width={160}
                  height={160}
                />
                <small>
                  O QR Code abre a verificação com o código preenchido. Selecione o PDF baixado. A
                  sessão autorizada é necessária.
                </small>
              </div>
            )}
            <div className="no-print">
              <RegisteredPdfCheck
                id={act.summary.id}
                path={'/acts/' + encodeURIComponent(act.summary.id) + '/pdf'}
              />
              <a
                className="jury-cta"
                href={'/api/v1/acts/' + encodeURIComponent(act.summary.id) + '/pdf'}
                download
              >
                Baixar PDF registrado
              </a>
              <a
                className="nav-link"
                href={'/?view=verify&code=' + encodeURIComponent(act.summary.id)}
              >
                Verificar arquivo PDF
              </a>
              <button onClick={() => window.print()}>Imprimir cópia (não verificável)</button>{' '}
              <a className="nav-link" href="/?view=succession&section=history">
                Voltar ao processo
              </a>
            </div>
          </section>
        )}
        {!act && error && <a href="/?view=verify">Experimentar verificação pública fictícia</a>}
      </main>
    </AppShell>
  );
}
