import { useState } from 'react';
import { get } from '../../api/client';

type Check = { status: string };
export const pdfStatuses: Record<string, string> = {
  MATCH: 'Documento íntegro',
  DIFFERENT: 'Documento diferente do original',
  UNKNOWN: 'Documento não reconhecido',
  SUPERSEDED: 'Documento íntegro, mas substituído',
  REVOKED: 'Documento íntegro, mas revogado',
  HISTORICAL: 'Documento íntegro — parecer histórico',
  SOURCE_INVALID: 'Arquivo registrado, fonte inválida',
  REJECTED: 'Documento rejeitado',
  PENDING_REVIEW: 'Documento íntegro, aguardando revisão',
  EVIDENCE_APPROVED: 'Documento íntegro, revisão registrada',
  REGISTRY_UNAVAILABLE: 'Verificação inconclusiva',
};
export async function checkPdfBytes(bytes: ArrayBuffer, code: string | null) {
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-')
    throw new Error('O arquivo não é um PDF reconhecível.');
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
  return get<Check>('/verification/pdf', { code, digest });
}
export async function checkRegisteredPdf(path: string, code: string, alter = false) {
  const response = await fetch('/api/v1' + path, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok)
    throw new Error('Não foi possível consultar o PDF. Confira a sessão ou tente novamente.');
  const bytes = await response.arrayBuffer();
  // A controlled edit of the actual bytes, not an alternate mocked response.
  if (alter) {
    const modified = new Uint8Array(bytes.byteLength + 1);
    modified.set(new Uint8Array(bytes));
    modified[modified.length - 1] = 32;
    return checkPdfBytes(modified.buffer, code);
  }
  return checkPdfBytes(bytes, code);
}
export default function RegisteredPdfCheck({
  id,
  path,
  sample = false,
}: {
  id: string;
  path: string;
  sample?: boolean;
}) {
  const [result, setResult] = useState<Check | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const verify = async (alter = false) => {
    setBusy(true);
    setResult(null);
    setError('');
    setChanged(alter);
    try {
      setResult(await checkRegisteredPdf(path, id, alter));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível conferir.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="inline-pdf-check">
      <button type="button" disabled={busy} onClick={() => void verify()}>
        {busy ? 'Conferindo…' : 'Conferir PDF registrado'}
      </button>
      {sample && (
        <button type="button" disabled={busy} onClick={() => void verify(true)}>
          Conferir cópia modificada
        </button>
      )}
      {result && (
        <div role="status">
          <strong>{pdfStatuses[result.status] ?? 'Verificação inconclusiva'}</strong>
          <p>
            {changed
              ? result.status === 'DIFFERENT'
                ? 'A cópia não corresponde ao registro. Consulte a versão original antes de usar o documento. O registro original não mudou.'
                : 'A cópia foi modificada para este teste. Consulte o resultado acima.'
              : result.status === 'MATCH'
                ? 'O arquivo corresponde ao registro, mas isso não comprova a validade jurídica das informações.'
                : 'Consulte o estado de verificação acima antes de utilizar o documento.'}
          </p>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
