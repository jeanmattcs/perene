import React from 'react';
import type { Action, Claim, Invitation, Evidence } from './types';
import { labels } from './labels';

type Props = {
  invitations: Invitation[];
  own?: Claim;
  busy: boolean;
  closed: boolean;
  action: Action;
  documents: Evidence[];
  evidence: (kind: string, claimId: string, fixture?: string) => void;
};

export default function BeneficiaryInbox({
  invitations,
  own,
  busy,
  closed,
  action,
  evidence,
  documents,
}: Props) {
  const latest = (kind: string) =>
    documents.find((d) => d.current && d.claimId === own?.id && d.kind === kind);
  const item = (kind: string, title: string, button: string) => {
    const current = latest(kind);
    const waiting = current?.status === 'PENDING' || current?.status === 'APPROVED';
    return (
      <div className="personal-task">
        <div>
          <strong>{title}</strong>
          <small>
            {current ? (labels[current.status] ?? current.status) : 'Ainda não enviado'}
          </small>
        </div>
        {waiting ? (
          <details>
            <summary>Substituir documento</summary>
            <p>
              Uma nova versão exige nova análise para evitar que uma decisão use informações
              desatualizadas.
            </p>
            <button disabled={busy || closed} onClick={() => evidence(kind, own!.id)}>
              {button}
            </button>
          </details>
        ) : (
          <button
            className="primary"
            disabled={busy || closed}
            onClick={() => evidence(kind, own!.id)}
          >
            {button}
          </button>
        )}
      </div>
    );
  };
  return (
    <>
      {(!own || own.state === 'INVITED' || invitations.length > 0) && <h3>Caixa de entrada</h3>}
      {invitations.length
        ? invitations.map((invitation) => (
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
        : (!own || own.state === 'INVITED') && <p>Nenhum convite pendente.</p>}
      {own && own.state !== 'INVITED' && (
        <div className="history">
          <strong>{labels[own.state] ?? own.state}</strong>
          {own.state === 'SETTLED' ? (
            <p>Esta operação foi concluída. Consulte o comprovante no histórico.</p>
          ) : (
            <>
              <p>
                A conferência ajuda a garantir que o patrimônio chegue ao beneficiário indicado. Use
                apenas os comprovantes fictícios.
              </p>
              <h3>Seus comprovantes</h3>
              {item('IDENTITY', 'Identidade', 'Enviar identidade fictícia')}
              {item('DOCUMENT', 'Documento complementar', 'Enviar documento fictício')}
              {item(
                'RESIDENCE',
                'Residência (quando exigida pelas regras)',
                'Enviar prova de residência fictícia',
              )}
              <details>
                <summary>Testar uma identidade inválida</summary>
                <p>Opções exclusivas para avaliar a segurança do simulador.</p>
                {['INCOMPLETE_FIXTURE', 'TAMPERED_FIXTURE', 'WRONG_SUBJECT_FIXTURE'].map((f, i) => (
                  <button
                    key={f}
                    disabled={busy || closed}
                    onClick={() => evidence('IDENTITY', own.id, f)}
                  >
                    {
                      [
                        'Identidade incompleta',
                        'Identidade adulterada',
                        'Identidade de outra pessoa',
                      ][i]
                    }
                  </button>
                ))}
              </details>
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
