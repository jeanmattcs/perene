import React from 'react';
import type { Action, Claim, Evidence } from './types';
import { labels, preview } from './labels';

type Props = {
  evidence: Evidence[];
  claims: Claim[];
  operator: boolean;
  busy: boolean;
  closed: boolean;
  name: (id: string) => string;
  action: Action;
};

export default function EvidencePanel({
  evidence,
  claims,
  operator,
  busy,
  closed,
  name,
  action,
}: Props) {
  return (
    <aside className="panel">
      <h2>Evidências</h2>
      {evidence.length ? (
        evidence.map((item) => {
          const claim = claims.find((c) => c.id === item.claimId);
          const complete = item.fixture === 'VALID_FIXTURE';
          return (
            <div className="history" key={item.id}>
              <strong>
                {labels[item.kind] ?? item.kind}
                {claim ? ' · ' + name(claim.beneficiaryId) : ''}
              </strong>
              <small>
                {labels[item.status] ?? item.status} ·{' '}
                {complete ? 'Comprovante fictício completo' : 'Comprovante fictício incompleto'}
              </small>
              {operator && (
                <details>
                  <summary>O que revisar</summary>
                  <p>
                    {complete
                      ? preview[item.kind]
                      : 'O cenário simula ausência de informação necessária. A evidência não pode ser aprovada.'}{' '}
                    Não houve consulta a uma fonte real.
                  </p>
                  <small>
                    Revisão independente: confira a correspondência com a solicitação e registre sua
                    decisão.
                  </small>
                </details>
              )}
              {operator && item.status === 'PENDING' && (
                <>
                  <button
                    disabled={busy || closed || !complete}
                    onClick={() =>
                      void action(
                        '/evidence/' + item.id + '/review',
                        { decision: 'APPROVED' },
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
                        { decision: 'REJECTED' },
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
        })
      ) : (
        <p>Nenhuma evidência registrada.</p>
      )}
    </aside>
  );
}
