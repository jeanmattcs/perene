import React from 'react';
import type { Action, Claim, Invitation } from './types';
import { labels } from './labels';

type Props = {
  invitations: Invitation[];
  own?: Claim;
  busy: boolean;
  closed: boolean;
  action: Action;
  evidence: (kind: string, claimId: string, fixture?: string) => void;
};

export default function BeneficiaryInbox({
  invitations,
  own,
  busy,
  closed,
  action,
  evidence,
}: Props) {
  return (
    <>
      <h3>Caixa de entrada</h3>
      {invitations.length ? (
        invitations.map((invitation) => (
          <div className="history" key={invitation.id}>
            <strong>Comunicação sucessória da instituição fictícia</strong>
            <p>
              Existe uma solicitação que pode estar relacionada a você. Antes de revelar o
              patrimônio, a instituição precisa verificar sua identidade.
            </p>
            <small>
              Convite individual · válido até{' '}
              {new Date(invitation.expiresAt).toLocaleString('pt-BR')}
            </small>
            <p>
              Você não precisa pagar uma taxa, informar dados reais ou conectar uma carteira para
              iniciar esta demonstração.
            </p>
            <button
              disabled={busy || closed}
              className="primary"
              onClick={() =>
                void action(
                  '/invitations/claim',
                  { invitationId: invitation.id },
                  'Reivindicação iniciada.',
                )
              }
            >
              Aceitar convite
            </button>
          </div>
        ))
      ) : (
        <p>Nenhum convite pendente.</p>
      )}
      {own && own.state !== 'INVITED' && (
        <div className="history">
          <strong>{labels[own.state] ?? own.state}</strong>
          {own.state === 'SETTLED' ? (
            <p>Esta operação foi concluída. Consulte o comprovante no histórico.</p>
          ) : (
            <>
              <p>
                Os comprovantes são fictícios. A instituição revisa os documentos antes de liberar
                as próximas etapas.
              </p>
              <button disabled={busy || closed} onClick={() => evidence('IDENTITY', own.id)}>
                Enviar identidade fictícia
              </button>{' '}
              <details>
                <summary>Testar uma identidade inválida</summary>
                <button
                  disabled={busy || closed}
                  onClick={() => evidence('IDENTITY', own.id, 'INCOMPLETE_FIXTURE')}
                >
                  Identidade incompleta
                </button>
                <button
                  disabled={busy || closed}
                  onClick={() => evidence('IDENTITY', own.id, 'TAMPERED_FIXTURE')}
                >
                  Identidade adulterada
                </button>
                <button
                  disabled={busy || closed}
                  onClick={() => evidence('IDENTITY', own.id, 'WRONG_SUBJECT_FIXTURE')}
                >
                  Identidade de outra pessoa
                </button>
              </details>
              <button disabled={busy || closed} onClick={() => evidence('DOCUMENT', own.id)}>
                Enviar documento fictício
              </button>{' '}
              <button disabled={busy || closed} onClick={() => evidence('RESIDENCE', own.id)}>
                Enviar prova de residência fictícia
              </button>
            </>
          )}
          {own.reservedUnits !== null && (
            <p>
              Reserva: {own.reservedUnits.toLocaleString('pt-BR')} cotas fictícias.{' '}
              {own.state !== 'SETTLED' && 'Ainda não há autorização financeira automática.'}
            </p>
          )}
        </div>
      )}
    </>
  );
}
