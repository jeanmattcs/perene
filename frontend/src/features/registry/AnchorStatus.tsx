import React from 'react';

export type AnchorSummary = {
  sequence: number;
  network: 'LOCAL_EVM';
  recordedStatus: string;
  createdAt: string;
};

const labels: Record<string, string> = {
  PENDING: 'Aguardando publicação local',
  SUBMITTED: 'Publicação local registrada, aguardando confirmação',
  CONFIRMED: 'Confirmação registrada no laboratório',
  RETRYABLE_ERROR: 'Nova tentativa necessária',
  FAILED: 'Publicação local não concluída',
};

export function AnchorStatus({ anchor }: { anchor?: AnchorSummary | null }) {
  return (
    <div className="history">
      <strong>Referência externa de integridade</strong>
      <p>
        {anchor
          ? (labels[anchor.recordedStatus] ?? 'Estado indisponível')
          : 'Nenhuma referência externa do histórico foi registrada nesta família.'}
      </p>
      {anchor && (
        <small>
          Até o evento #{anchor.sequence} · EVM local · estado histórico, não consultado ao vivo
        </small>
      )}
      <small>
        Não há comprovação em Sepolia pública. A operação financeira não depende da blockchain.
      </small>
    </div>
  );
}
