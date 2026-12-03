import React, { useEffect, useState } from 'react';
import { get } from '../../api/client';
import { guardianRelationship, guardianDecisionLabel } from './guardianPresentation';
type Composition = {
  version: number;
  sharedRevision: number;
  members: { id: string; name: string; decision?: string | null }[];
};
export default function GuardianComposition({
  casePath,
  revision,
  caseVersion,
  chooseGuardian,
  confirmations,
  contests,
  busy,
  closed,
  action,
}: {
  casePath: string;
  revision: number;
  caseVersion?: number;
  chooseGuardian?: (id: string) => void;
  confirmations: number;
  contests: number;
  busy: boolean;
  closed: boolean;
  action: (path: string, body: unknown, success: string) => Promise<void>;
}) {
  const [data, setData] = useState<Composition | null>(null),
    [removed, setRemoved] = useState(''),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    setData(null);
    setRemoved('');
    setError('');
    get<Composition>(casePath + '/guardians', undefined, undefined, abort.signal)
      .then((x) => {
        if (active) setData(x);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
      abort.abort();
    };
  }, [casePath, revision, caseVersion]);
  return (
    <section>
      <h3>Pessoas de confiança</h3>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Carregando composição...</p>
      ) : (
        <>
          <p className="guardian-explanation">
            <strong>{confirmations} confirmações · mínimo 2</strong> ·{' '}
            {contests > 0
              ? 'Há contestação pendente. O avanço está impedido.'
              : confirmations >= 2
                ? 'Requisito de confirmação atendido.'
                : 'Aguardando manifestações independentes.'}
          </p>
          {data.members.map((x) => (
            <div className="guardian-person guardian-roster" key={x.id}>
              <span className="guardian-identity">
                <strong>{x.name}</strong>
                <small>{guardianRelationship(x.name)}</small>
              </span>
              <span className="guardian-vote">{guardianDecisionLabel(x.decision)}</span>
              {!x.decision && !closed && chooseGuardian && (
                <button type="button" disabled={busy} onClick={() => chooseGuardian(x.id)}>
                  Continuar como {x.name.split(' ')[0]}
                </button>
              )}
            </div>
          ))}
          <details className="guardian-replacement">
            <summary>Substituir pessoa de confiança</summary>
            <p>Composição vigente: versão {data.version}.</p>
            {data.members.map((x) => (
              <label className="check" key={x.id}>
                <input
                  type="radio"
                  name="guardian-replacement"
                  disabled={busy || closed}
                  checked={removed === x.id}
                  onChange={() => setRemoved(x.id)}
                />
                {x.name}
              </label>
            ))}
            <p>
              Uma substituição exige autorização fictícia revisada. Todas as confirmações precisam
              ser feitas novamente; contestações existentes permanecem.
            </p>
            <button
              disabled={busy || closed || !removed}
              onClick={() =>
                void action(
                  casePath + '/guardians/replace',
                  {
                    removedActorId: removed,
                    expectedSharedRevision: data.sharedRevision,
                    fixture: 'VALID_REPLACEMENT_FIXTURE',
                  },
                  'Composição substituída. Novas confirmações são necessárias.',
                )
              }
            >
              Registrar substituição autorizada fictícia
            </button>
          </details>
        </>
      )}
    </section>
  );
}
