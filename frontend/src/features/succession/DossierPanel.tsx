import { useEffect, useState } from 'react';
import { get } from '../../api/client';

export type ActSummary = {
  id: string;
  kind: string;
  resourceId: string;
  claimId: string | null;
  auditSequence: number;
  state: string;
  at: string;
};
export type Dossier = {
  acts: ActSummary[];
  contacts: { claimId: string; channel: string; outcome: string; at: string }[];
  pending: { code: string; message: string }[];
};
export const actLabels: Record<string, string> = {
  INSTRUCTION_PUBLISHED: 'Termo de instrução sucessória',
  EVENT_REPORTED: 'Protocolo de abertura',
  OPINION_ISSUED: 'Parecer sucessório',
  SETTLEMENT_EXECUTED: 'Comprovante de execução',
};
export const actStates: Record<string, string> = {
  CURRENT: 'Vigente',
  SUPERSEDED: 'Substituído',
  RECORDED: 'Registrado',
  REVOKED: 'Processo revogado',
  COMPLETED: 'Concluído',
  HISTORICAL_OPINION: 'Parecer emitido — consulte a vigência no processo',
};
export function ActList({ acts }: { acts: ActSummary[] }) {
  return (
    <div>
      {acts.length ? (
        acts.map((a) => (
          <div className="history" key={a.id}>
            <strong>{actLabels[a.kind] ?? a.kind}</strong>
            <small>
              {actStates[a.state] ?? a.state} · {new Date(a.at).toLocaleString('pt-BR')}
            </small>
            <a className="nav-link" href={'/?view=act&id=' + encodeURIComponent(a.id)}>
              Abrir comprovante verificável
            </a>
          </div>
        ))
      ) : (
        <p>Nenhum ato emitido neste contexto.</p>
      )}
    </div>
  );
}
export function RegistryActs({ version }: { version: number }) {
  const [acts, setActs] = useState<ActSummary[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    void get<{ acts: ActSummary[] }>('/acts', undefined, undefined, abort.signal)
      .then((d) => {
        if (!abort.signal.aborted) setActs(d.acts);
      })
      .catch((e: Error) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, [version]);
  return (
    <section className="panel">
      <h2>Atos registrados</h2>
      {error ? <p role="alert">{error}</p> : <ActList acts={acts} />}
    </section>
  );
}
export function DossierPanel({
  dossier,
  claimName,
}: {
  dossier: Dossier;
  claimName: (id: string) => string;
}) {
  return (
    <section className="panel dossier-panel">
      <h2>Registros do processo</h2>
      <p className="note">
        Aqui ficam as comunicações e os documentos disponíveis para este personagem.
      </p>
      {dossier.pending.length > 0 && (
        <>
          <h3>Pendências do seu perfil</h3>
          <ul>
            {dossier.pending.map((p) => (
              <li key={p.code}>{p.message}</li>
            ))}
          </ul>
        </>
      )}
      {dossier.contacts.length > 0 && (
        <>
          <h3>Tentativas de comunicação</h3>
          {dossier.contacts.map((c, i) => (
            <div className="history" key={c.at + i}>
              <strong>
                {claimName(c.claimId)} ·{' '}
                {c.channel === 'PRIMARY' ? 'Canal principal' : 'Caixa fictícia'}
              </strong>
              <small>
                {c.outcome === 'DELIVERED'
                  ? 'Convite entregue'
                  : 'Contato desatualizado — tente o canal alternativo'}{' '}
                · {new Date(c.at).toLocaleString('pt-BR')}
              </small>
            </div>
          ))}
        </>
      )}
      <h3>Atos documentais</h3>
      <ActList acts={dossier.acts} />
    </section>
  );
}
