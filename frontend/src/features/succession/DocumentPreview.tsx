import RegisteredPdfCheck from './RegisteredPdfCheck';
import { useEffect, useState } from 'react';
import { get } from '../../api/client';

export type SignedBundle = {
  payload: string;
  signature: string;
  digest: string;
  publicKey: string;
};
export async function verifyBundle(bundle: SignedBundle, payload = bundle.payload) {
  const raw = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
  const bytes = new TextEncoder().encode(payload);
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
  const key = await crypto.subtle.importKey(
    'spki',
    raw(bundle.publicKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
  const signatureValid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    raw(bundle.signature),
    bytes,
  );
  return digest === bundle.digest && signatureValid;
}

type DocumentDetail = Partial<SignedBundle> & {
  validationCodes: string[] | null;
  reviewReason: string | null;
  reviewer: string | null;
  current: boolean;
  status: string;
  reviewedAt: string | null;
  reviewSequence: number | null;
};
export const issueLabels: Record<string, string> = {
  REGISTRATION_MISMATCH: 'Registro não corresponde à evidência',
  REQUIRED_FIELD_MISSING: 'Campo obrigatório ausente',
  SUBJECT_MISMATCH: 'Identidade não corresponde à solicitação',
  SIGNATURE_INVALID: 'Assinatura não corresponde ao conteúdo',
  BIRTH_DATE_MISMATCH: 'Nascimento não corresponde ao cadastro',
  JURISDICTION_MISMATCH: 'Jurisdição divergente',
  EVENT_DATE_MISMATCH: 'Data do evento divergente',
  REPRESENTATION_MISMATCH: 'Vínculo de representação divergente',
  DESTINATION_MISMATCH: 'Destino supervisionado divergente',
  CASE_OR_KIND_MISMATCH: 'Documento de outro processo ou tipo',
  ISSUER_INVALID: 'Emissor ou versão inválidos',
  DOCUMENT_INVALID: 'Documento ilegível',
};

export default function DocumentPreview({
  id,
  onReady,
}: {
  id: string;
  onReady?: (ready: boolean) => void;
}) {
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [valid, setValid] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setError('');
    setDetail(null);
    setValid(null);
    void get<DocumentDetail>('/evidence/' + id + '/document', undefined, undefined, abort.signal)
      .then(async (d) => {
        if (abort.signal.aborted) return;
        setDetail(d);
        if (d.payload && d.publicKey && d.digest && d.signature) {
          try {
            const result = await verifyBundle(d as SignedBundle);
            if (!abort.signal.aborted) setValid(result);
          } catch {
            if (!abort.signal.aborted) setError('Verificação local indisponível neste navegador.');
          }
        }
      })
      .catch((e: Error) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, [id, attempt]);
  useEffect(() => {
    onReady?.(!!detail && !!detail.payload && valid === true);
  }, [detail, valid, error, onReady]);
  if (error && !detail)
    return (
      <div role="alert">
        <p>{error}</p>
        <button onClick={() => setAttempt((a) => a + 1)}>
          Tentar carregar documento novamente
        </button>
      </div>
    );
  if (!detail) return <p role="status">Carregando documento…</p>;
  if (!detail.payload || !detail.publicKey)
    return <p>Registro legado sem assinatura de emissor vigente.</p>;
  let doc: Record<string, unknown>;
  try {
    doc = JSON.parse(detail.payload);
  } catch {
    return <p role="alert">Conteúdo documental inválido.</p>;
  }
  return (
    <div className="document-preview">
      <p className="eyebrow">DOCUMENTO FICTÍCIO • SEM VALIDADE JURÍDICA</p>
      <dl>
        <dt>Emissor</dt>
        <dd>Cartório de demonstração Perene</dd>
        <dt>Nome</dt>
        <dd>{String(doc.name ?? 'Não informado')}</dd>
        {doc.birth != null && (
          <>
            <dt>Nascimento</dt>
            <dd>{String(doc.birth).split('-').reverse().join('/')}</dd>
          </>
        )}
        {doc.eventDate != null && (
          <>
            <dt>Data do evento</dt>
            <dd>{String(doc.eventDate).split('-').reverse().join('/')}</dd>
          </>
        )}
        {doc.jurisdiction != null && (
          <>
            <dt>Jurisdição</dt>
            <dd>{String(doc.jurisdiction)}</dd>
          </>
        )}
        {doc.representationId != null && (
          <>
            <dt>Vínculo</dt>
            <dd className="break-value">{String(doc.representationId)}</dd>
          </>
        )}
        {doc.destination != null && (
          <>
            <dt>Destino</dt>
            <dd className="break-value">{String(doc.destination)}</dd>
          </>
        )}
      </dl>
      <p
        className={
          valid === true
            ? 'document-check good'
            : valid === false
              ? 'document-check bad'
              : 'document-check'
        }
      >
        {valid === null
          ? 'Verificando assinatura no navegador…'
          : valid
            ? 'A assinatura e a referência de integridade conferem. A revisão humana ainda é necessária para documentos pendentes.'
            : 'Falha na verificação de integridade. O conteúdo não deve fundamentar uma aprovação.'}
      </p>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button onClick={() => setAttempt((a) => a + 1)}>Tentar verificar novamente</button>
        </div>
      )}
      {detail.validationCodes?.length ? (
        <ul>
          {detail.validationCodes.map((c) => (
            <li key={c}>{issueLabels[c] ?? c}</li>
          ))}
        </ul>
      ) : (
        <p>
          Nenhuma divergência de cadastro foi identificada. A revisão humana confirma se o documento
          atende à solicitação.
        </p>
      )}
      {!detail.current && (
        <p>
          <strong>Documento substituído.</strong> Consulte a versão mais recente antes de tomar
          decisões.
        </p>
      )}
      {detail.reviewReason && (
        <p>
          Decisão registrada por {detail.reviewer ?? 'operador'} •{' '}
          {(
            {
              REVIEW_CONFIRMED: 'Revisão confirmada',
              REVIEW_REJECTED: 'Documento rejeitado',
              FIELD_MISMATCH: 'Dados divergentes',
              INSUFFICIENT_PROOF: 'Prova insuficiente',
              SIGNATURE_INVALID: 'Assinatura inválida',
              OTHER: 'Outro motivo',
            } as Record<string, string>
          )[detail.reviewReason] ?? 'Decisão registrada'}
        </p>
      )}
      {detail.reviewedAt && (
        <p>
          Revisão registrada em {new Date(detail.reviewedAt).toLocaleString('pt-BR')}
          {detail.reviewSequence != null ? ' · evento ' + detail.reviewSequence : ''}.
        </p>
      )}
      <div className="document-file-actions">
        <RegisteredPdfCheck id={id} path={'/evidence/' + encodeURIComponent(id) + '/pdf'} />
        <a
          className="nav-link"
          href={'/api/v1/evidence/' + encodeURIComponent(id) + '/pdf'}
          download
        >
          Baixar PDF apresentado
        </a>
        <a className="nav-link" href={'/?view=verify&code=' + encodeURIComponent(id)}>
          Verificar cópia em PDF
        </a>
      </div>
      <details>
        <summary>Detalhes técnicos da verificação</summary>
        <small className="break-value">
          Registro:{' '}
          {doc.registration === '00000000-0000-0000-0000-000000000000'
            ? 'Ausente (exemplo inválido)'
            : String(doc.registration)}
        </small>
        <small className="break-value">SHA-256: {detail.digest}</small>
      </details>
    </div>
  );
}
