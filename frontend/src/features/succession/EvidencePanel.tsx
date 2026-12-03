import { useEffect, useState } from 'react';
import type { Action, Claim, Evidence } from './types';
import { labels } from './labels';
import DocumentPreview, { issueLabels } from './DocumentPreview';

type Props = {
  evidence: Evidence[];
  claims: Claim[];
  operator: boolean;
  busy: boolean;
  closed: boolean;
  name: (id: string) => string;
  action: Action;
};

function EvidenceCard({
  item,
  claims,
  operator,
  busy,
  closed,
  name,
  action,
}: Omit<Props, 'evidence'> & { item: Evidence }) {
  const targeted = new URLSearchParams(location.search).get('document') === item.id;
  const [opened, setOpened] = useState(targeted);
  useEffect(() => {
    if (targeted)
      document.getElementById('evidence-' + item.id)?.scrollIntoView({ block: 'start' });
  }, [targeted, item.id]);
  const [confirmed, setConfirmed] = useState(false);
  const [reviewReady, setReviewReady] = useState(false);
  const claim = claims.find((c) => c.id === item.claimId);
  const complete = item.hasDocument && item.validationCodes?.length === 0;
  const codes = item.validationCodes ?? [];
  const reason = codes.includes('SIGNATURE_INVALID')
    ? 'SIGNATURE_INVALID'
    : codes.includes('SUBJECT_MISMATCH')
      ? 'FIELD_MISMATCH'
      : codes.length
        ? 'INSUFFICIENT_PROOF'
        : 'OTHER';
  return (
    <div className="history" id={'evidence-' + item.id}>
      <strong>
        {labels[item.kind] ?? item.kind}
        {claim ? ' · ' + name(claim.beneficiaryId) : ''}
      </strong>
      <small>
        {labels[item.status] ?? item.status} ·{' '}
        {item.canReadDocument
          ? complete
            ? 'Comprovante fictício completo'
            : 'Comprovante fictício incompleto'
          : 'Evidência registrada'}
        {!item.current ? ' · Substituída' : ''}
      </small>
      {item.canReadDocument && (
        <details
          open={opened}
          onToggle={(e) => {
            setOpened(e.currentTarget.open);
            if (!e.currentTarget.open) {
              setReviewReady(false);
              setConfirmed(false);
            }
          }}
        >
          <summary>O que revisar</summary>
          {opened && (
            <DocumentPreview
              key={item.id + item.status + item.current}
              id={item.id}
              onReady={setReviewReady}
            />
          )}
          {codes.length > 0 && (
            <p className="error">
              {codes.map((c) => issueLabels[c] ?? c).join(' · ')}. A aprovação está bloqueada para
              impedir que este documento fundamente uma decisão. Solicite a versão correta.
            </p>
          )}
          {operator && complete && item.current && item.status === 'PENDING' && (
            <label className="check">
              <input
                type="checkbox"
                checked={confirmed}
                disabled={!reviewReady || busy}
                onChange={(e) => setConfirmed(e.target.checked)}
              />{' '}
              Conferi o documento e sua correspondência com a solicitação.
            </label>
          )}
        </details>
      )}
      {operator && item.current && item.status === 'PENDING' && (
        <>
          <button
            disabled={busy || closed || !complete || !reviewReady || !confirmed}
            onClick={() =>
              void action(
                '/evidence/' + item.id + '/review',
                { decision: 'APPROVED', reason: 'REVIEW_CONFIRMED' },
                'Evidência aprovada.',
              )
            }
          >
            Aprovar
          </button>{' '}
          <button
            disabled={busy || closed}
            onClick={() =>
              void action(
                '/evidence/' + item.id + '/review',
                { decision: 'REJECTED', reason },
                'Evidência rejeitada.',
              )
            }
          >
            Rejeitar
          </button>
        </>
      )}
    </div>
  );
}
export default function EvidencePanel(props: Props) {
  return (
    <aside className="panel">
      <h2>Documentos do processo</h2>
      <p>
        A conferência evita que documentos incorretos fundamentem decisões. Os registros
        substituídos permanecem no histórico.
      </p>
      {props.evidence.length ? (
        <>
          {props.evidence
            .filter((e) => e.current)
            .map((item) => (
              <EvidenceCard key={item.id} item={item} {...props} />
            ))}
          {props.evidence.some((e) => !e.current) && (
            <details
              open={
                props.evidence.some(
                  (e) =>
                    !e.current && e.id === new URLSearchParams(location.search).get('document'),
                ) || undefined
              }
            >
              <summary>Documentos anteriores e substituídos</summary>
              {props.evidence
                .filter((e) => !e.current)
                .map((item) => (
                  <EvidenceCard key={item.id} item={item} {...props} />
                ))}
            </details>
          )}
        </>
      ) : (
        <p>
          Nenhum comprovante foi apresentado nesta etapa. A análise depende dos documentos exigidos.
        </p>
      )}
    </aside>
  );
}
