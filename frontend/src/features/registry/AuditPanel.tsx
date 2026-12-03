import React from 'react';
import { AnchorStatus, type AnchorSummary } from './AnchorStatus';
export type Audit = {
  verified: boolean;
  sequence: number;
  head: string;
  externalAnchor: string;
  verificationStatus?: string;
  anchor?: AnchorSummary | null;
  events: {
    seq: number;
    action: string;
    hash: string;
    previousHash: string;
    occurredAt: string;
    actorName: string;
    actorRole: string;
  }[];
};
const actionNames: Record<string, string> = {
  INSTRUCTION_PUBLISHED: 'Instrução publicada',
  EVENT_REPORTED: 'Evento comunicado',
  INVITATION_SENT: 'Convite enviado',
  CLAIM_STARTED: 'Solicitação iniciada',
  EVIDENCE_SUBMITTED: 'Comprovante apresentado',
  EVIDENCE_REVIEWED: 'Comprovante revisado',
  GUARDIAN_ATTESTED: 'Confirmação ou contestação registrada',
  OPINION_ISSUED: 'Parecer emitido',
  WINDOW_OPENED: 'Prazo de contestação iniciado',
  ACTION_CHOSEN: 'Modalidade escolhida',
  ACTION_APPROVED: 'Revisão institucional concluída',
  QUOTE_CREATED: 'Cotação emitida',
  QUOTE_AUTHORIZED: 'Cotação autorizada',
  SETTLEMENT_EXECUTED: 'Saída simulada executada',
  REPRESENTATION_CHANGED: 'Vínculo de representação alterado',
  GUARDIAN_SET_REPLACED: 'Composição de confiança alterada',
  DISPUTE_OPENED: 'Contestação aberta',
  DISPUTES_RESOLVED: 'Contestações resolvidas',
  INSTRUCTION_REVOKED: 'Instrução revogada',
  DEMO_CLOCK_ADVANCED: 'Relógio fictício avançado',
  DEMO_RESET: 'Demonstração reiniciada',
};
export default function AuditPanel({ audit }: { audit: Audit | null }) {
  return (
    <section className="panel">
      <h2>Trilha de auditoria</h2>
      <p>
        Consulte quem tomou cada decisão e identifique divergências em relação ao histórico
        registrado.
      </p>
      <p>
        {!audit
          ? 'Verificação indisponível.'
          : audit.verified
            ? 'Os registros são consistentes com a referência local.'
            : audit.verificationStatus === 'LIMIT_EXCEEDED'
              ? 'A trilha excede o limite desta visualização.'
              : 'Divergência detectada na trilha local.'}
      </p>
      <small>
        {audit?.events?.length ?? 0} registro(s) · sem comprovação em rede pública nesta sessão
      </small>
      {audit?.events?.length ? (
        <details>
          <summary className="audit-summary">Ver quem fez o quê e quando</summary>
          {[...audit.events].reverse().map((e) => (
            <div className="history" key={e.seq}>
              <strong>{actionNames[e.action] ?? e.action}</strong>
              <small>
                #{e.seq} · {e.actorName} ·{' '}
                {new Date(e.occurredAt).toLocaleString('pt-BR', { timeZone: 'UTC' })} UTC
              </small>
            </div>
          ))}
        </details>
      ) : null}
      <AnchorStatus anchor={audit?.anchor} />
      {audit?.sequence ? (
        <details>
          <summary className="audit-summary">Ver referência criptográfica</summary>
          <code>{audit.head}</code>
          <small>
            Verificação local não comprova a autenticidade jurídica dos documentos, nem impede que
            um administrador reescreva toda a base.
          </small>
        </details>
      ) : null}
    </section>
  );
}
