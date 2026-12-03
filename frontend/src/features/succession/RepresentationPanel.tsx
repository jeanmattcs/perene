import React from 'react';
export type RepresentationLink = {
  minor: boolean;
  version: number;
  representativeId: string | null;
  destinationId: string | null;
};
export default function RepresentationPanel({
  claimId,
  data,
  role,
  name,
  busy,
  action,
}: {
  claimId: string;
  data: RepresentationLink | null;
  role: string;
  name: (id: string) => string;
  busy: boolean;
  action: (path: string, body: unknown, success: string) => Promise<void>;
}) {
  const path = '/claims/' + claimId + '/representation';
  if (!data || !data.minor) return null;
  return (
    <section className="history">
      <h3>Proteção de beneficiário menor</h3>
      <p>
        O patrimônio pertence ao beneficiário, não ao representante. Neste cenário, o recebimento
        direto é impedido; uma conta supervisionada exige provas revisadas e autorização financeira
        independente.
      </p>
      {data.representativeId ? (
        <p>
          Vínculo fictício: {name(data.representativeId)} · versão {data.version}. A representação e
          a conta precisam de comprovantes revisados.
        </p>
      ) : (
        <p>Nenhum representante vigente. A instituição precisa registrar o vínculo.</p>
      )}
      {role === 'ADVISOR' && (
        <div className="action-group">
          <button
            disabled={busy}
            onClick={() => {
              if (
                !data.representativeId ||
                window.confirm(
                  'Substituir representante? Autorizações pendentes perderão a validade.',
                )
              )
                void action(
                  path,
                  { expectedVersion: data.version, fixture: 'VALID_LINK_FIXTURE' },
                  'Vínculo fictício registrado. Novas provas são necessárias.',
                );
            }}
          >
            {data.representativeId
              ? 'Substituir representante'
              : 'Registrar representante fictício'}
          </button>
          {data.representativeId && (
            <button
              disabled={busy}
              onClick={() => {
                if (window.confirm('Retirar vínculo? Operações pendentes serão bloqueadas.'))
                  void action(
                    path,
                    { expectedVersion: data.version, fixture: 'WITHDRAW_LINK_FIXTURE' },
                    'Vínculo retirado.',
                  );
              }}
            >
              Retirar vínculo
            </button>
          )}
        </div>
      )}
      <small>Não constitui comprovação jurídica real.</small>
    </section>
  );
}
