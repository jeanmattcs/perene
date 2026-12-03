import { useEffect, useState } from 'react';
import { get } from '../../api/client';
import type { Evidence, View } from './types';
import { labels } from './labels';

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
  instructionId?: string | null;
  acts: ActSummary[];
  contacts: { claimId: string; channel: string; outcome: string; at: string }[];
  pending: { code: string; message: string }[];
};
export const actLabels: Record<string, string> = {
  INSTRUCTION_PUBLISHED: 'Termo de instrução sucessória',
  EVENT_REPORTED: 'Protocolo de abertura',
  OPINION_ISSUED: 'Parecer sucessório',
  SETTLEMENT_EXECUTED: 'Comprovante de recebimento',
};
export const actStates: Record<string, string> = {
  CURRENT: 'Vigente',
  SUPERSEDED: 'Substituído',
  RECORDED: 'Registrado',
  REVOKED: 'Processo revogado',
  COMPLETED: 'Concluído',
  HISTORICAL_OPINION: 'Parecer emitido — consulte a vigência na análise',
};
const date = (s: string) => new Date(s).toLocaleString('pt-BR');
const actHref = (a: ActSummary) => '/?view=act&id=' + encodeURIComponent(a.id);
export function ActList({
  acts,
  claimName,
  instructionId,
}: {
  acts: ActSummary[];
  claimName?: (id: string) => string;
  instructionId?: string | null;
}) {
  return (
    <div>
      {acts.length ? (
        acts.map((a) => (
          <div className="history dossier-row" key={a.id}>
            <div>
              <strong>
                {actLabels[a.kind] ?? a.kind}
                {a.claimId && claimName ? ' · ' + claimName(a.claimId) : ''}
              </strong>
              <small>
                {a.resourceId === instructionId ? 'Instrução usada neste processo · ' : ''}
                {actStates[a.state] ?? a.state} · {date(a.at)}
              </small>
            </div>
            <a className="nav-link" href={actHref(a)}>
              Abrir comprovante verificável
            </a>
          </div>
        ))
      ) : (
        <p>Nenhum documento emitido para este perfil.</p>
      )}
    </div>
  );
}
export function RegistryActs({ version }: { version: number }) {
  const [acts, setActs] = useState<ActSummary[]>([]),
    [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError('');
    void get<{ acts: ActSummary[] }>('/acts', undefined, undefined, abort.signal)
      .then((d) => {
        if (!abort.signal.aborted) setActs(d.acts);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [version]);
  return (
    <section className="panel">
      <h2>Atos registrados</h2>
      {loading ? (
        <p role="status">Consultando documentos…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <h3>Instrução vigente</h3>
          <ActList
            acts={acts.filter((a) => a.kind === 'INSTRUCTION_PUBLISHED' && a.state === 'CURRENT')}
          />
          {acts.some((a) => a.kind === 'INSTRUCTION_PUBLISHED' && a.state !== 'CURRENT') && (
            <details>
              <summary>Documentos anteriores</summary>
              <ActList
                acts={acts.filter(
                  (a) => a.kind === 'INSTRUCTION_PUBLISHED' && a.state !== 'CURRENT',
                )}
              />
            </details>
          )}
        </>
      )}
    </section>
  );
}
function EvidenceSummary({
  evidence,
  claimName,
}: {
  evidence: Evidence[];
  claimName: (id: string) => string;
}) {
  const current = evidence.filter((e) => e.current);
  return (
    <>
      <p>
        Documentos apresentados e situação da revisão. A aprovação de um documento não autoriza o
        recebimento.
      </p>
      {current.length ? (
        current.map((e) => (
          <div className="history dossier-row" key={e.id}>
            <div>
              <strong>
                {labels[e.kind] ?? 'Comprovante'}
                {e.claimId ? ' · ' + claimName(e.claimId) : ''}
              </strong>
              <small>{labels[e.status] ?? e.status}</small>
            </div>
            {e.canReadDocument && (
              <a
                className="nav-link"
                href={'/?view=succession&section=documents&document=' + encodeURIComponent(e.id)}
              >
                Conferir documento
              </a>
            )}
          </div>
        ))
      ) : (
        <p>Nenhum documento apresentado disponível para este perfil.</p>
      )}
      {evidence.some((e) => !e.current) && (
        <details>
          <summary>Documentos substituídos ({evidence.filter((e) => !e.current).length})</summary>
          {evidence
            .filter((e) => !e.current)
            .map((e) => (
              <p key={e.id}>
                {labels[e.kind] ?? 'Comprovante'}
                {e.claimId ? ' · ' + claimName(e.claimId) : ''} — {labels[e.status] ?? e.status},
                substituído.
              </p>
            ))}
        </details>
      )}
    </>
  );
}
export function DossierPanel({
  dossier,
  view,
  claimName,
}: {
  dossier: Dossier;
  view: View;
  claimName: (id: string) => string;
}) {
  const groups = [
    {
      kind: 'INSTRUCTION_PUBLISHED',
      title: '1. Vontade registrada',
      description: 'Versões da instrução patrimonial.',
    },
    {
      kind: 'EVENT_REPORTED',
      title: '2. Abertura do processo',
      description: 'Protocolo da comunicação do evento.',
    },
    {
      kind: 'OPINION_ISSUED',
      title: '4. Decisões fundamentadas',
      description: 'Pareceres com as regras e evidências consideradas na emissão.',
    },
    {
      kind: 'SETTLEMENT_EXECUTED',
      title: '5. Recebimentos e autorizações',
      description: 'Comprovantes das operações concluídas e das autorizações utilizadas.',
    },
  ];
  return (
    <section className="panel dossier-panel">
      <h2>Dossiê sucessório</h2>
      <p>
        Consulte as provas e autorizações que fundamentaram cada decisão, sem confundir registros
        anteriores com o estado atual.
      </p>
      <p>
        {view.state === 'SETTLED'
          ? 'Processo concluído. Consulte os comprovantes de cada etapa.'
          : view.state === 'ON_HOLD'
            ? 'Processo em revisão. As movimentações pendentes estão bloqueadas.'
            : view.state === 'REVOKED'
              ? 'Processo revogado. Os registros anteriores permanecem preservados.'
              : 'Dossiê em construção. Os registros aparecem à medida que o processo avança.'}{' '}
        Apenas documentos disponíveis para este perfil são exibidos.
      </p>
      <section className="value-outcome" aria-label="Resultado para a família">
        <h3>
          {view.state === 'SETTLED'
            ? 'O que a família recebeu'
            : 'O que já foi preservado e protegido'}
        </h3>
        <p>
          {dossier.instructionId
            ? 'A instrução utilizada no processo está identificada no dossiê.'
            : 'Consulte os registros de instrução disponíveis para este perfil.'}
        </p>
        {view.deathApproved && (
          <p>
            Comprovante de falecimento aprovado
            {(view.confirmations ?? 0) >= 2
              ? '; requisito de duas confirmações atendido na revisão atual'
              : ''}
            .
          </p>
        )}
        {!!view.contests && (
          <p className="error">
            Há contestação pendente. Movimentações pendentes permanecem bloqueadas.
          </p>
        )}
        {view.settlement?.claims.map((row) => {
          const receipt = row.receipt;
          const opinion = view.opinions?.find((o) => o.current && o.claimId === row.claimId);
          return (
            <div key={row.claimId} className="value-outcome-row">
              <strong>{claimName(row.claimId)}</strong>
              {receipt ? (
                <>
                  <span>
                    {receipt.action === 'PORTABILITY'
                      ? receipt.units.toLocaleString('pt-BR') + ' cotas mantidas'
                      : new Intl.NumberFormat('pt-BR', {
                          style: 'currency',
                          currency: 'USD',
                        }).format(receipt.netCents / 100) + ' líquidos recebidos'}
                  </span>
                  <small>
                    {receipt.destinationKind === 'SUPERVISED'
                      ? 'Conta supervisionada do beneficiário'
                      : 'Operação simulada concluída'}
                  </small>
                </>
              ) : (
                <span>
                  {opinion?.decision.outcome === 'DENIED'
                    ? 'Recebimento impedido pelo parecer vigente'
                    : 'Sem recebimento concluído'}
                </span>
              )}
            </div>
          );
        })}
        <small>
          Somente informações autorizadas para este perfil. Os comprovantes abaixo preservam os
          fundamentos das decisões.
        </small>
      </section>
      {dossier.pending.length > 0 && (
        <section className="dossier-group">
          <h3>Pendências</h3>
          <ul>
            {dossier.pending.map((p, i) => (
              <li key={p.code + i}>{p.message}</li>
            ))}
          </ul>
        </section>
      )}
      {groups.map((g, i) => (
        <div key={g.kind}>
          {i === 2 && (
            <section className="dossier-group">
              <h3>3. Conferência dos documentos</h3>
              <EvidenceSummary evidence={view.evidence ?? []} claimName={claimName} />
            </section>
          )}
          <section className="dossier-group">
            <h3>{g.title}</h3>
            <p>{g.description}</p>
            <ActList
              acts={dossier.acts.filter((a) => a.kind === g.kind)}
              claimName={claimName}
              instructionId={dossier.instructionId}
            />
          </section>
        </div>
      ))}
      {dossier.contacts.length > 0 && (
        <details className="dossier-group">
          <summary>Histórico de comunicação</summary>
          {dossier.contacts.map((c, i) => (
            <div className="history" key={c.at + i}>
              <strong>
                {claimName(c.claimId)} ·{' '}
                {c.channel === 'PRIMARY' ? 'Canal principal' : 'Caixa fictícia'}
              </strong>
              <small>
                {c.outcome === 'DELIVERED' ? 'Convite entregue' : 'Contato desatualizado'} ·{' '}
                {date(c.at)}
              </small>
            </div>
          ))}
        </details>
      )}
      <p className="service-caption">
        Este dossiê é uma consulta da situação atual, não uma certidão jurídica. Cada ato possui
        registro verificável próprio; as decisões históricas conservam seus fundamentos.
      </p>
    </section>
  );
}
