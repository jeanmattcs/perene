import { useEffect, useState } from 'react';
import { get } from '../../api/client';
import QRCode from 'qrcode';
import { actLabels, actStates, type ActSummary } from './DossierPanel';

type Act = {
  id: string;
  summary: ActSummary;
  verified: boolean;
  auditMatches: boolean;
};

function Header() {
  return (
    <header>
      <a className="brand" href="/">
        perene<span>.</span>
      </a>
      <span className="process-demo">Cartório digital fictício</span>
    </header>
  );
}

export function VerificationPage() {
  return (
    <div className="process-app">
      <Header />
      <PdfVerification />
    </div>
  );
}

export function ActPage() {
  const id = new URLSearchParams(window.location.search).get('id');
  const [act, setAct] = useState<Act | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [local, setLocal] = useState<boolean | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    if (!id) {
      setError('Código de documento ausente.');
      return;
    }
    void get<Act>('/acts/' + encodeURIComponent(id), undefined, undefined, abort.signal)
      .then(async (d) => {
        if (abort.signal.aborted) return;
        setAct(d);
        try {
          const v = await QRCode.toDataURL(d.summary.id, {
            color: {
              dark: '#34D399',
              light: '#0D1117',
            },
            width: 200,
            margin: 2,
          });
          setQr(v);
        } catch (e) {
          setQr(null);
        }
      })
      .catch((e) => {
        if (e instanceof ApiError && e.code === 'NOT_FOUND') {
          setError('Este documento não está disponível para o perfil atual.');
        } else {
          setError('Não foi possível carregar o documento.');
        }
      })
      .finally(() => abort.abort);
  }, [id]);

  if (!act) {
    return (
      <div className="process-section">
        {error ? (
          <p className="process-error">{error}</p>
        ) : (
          <p>Selecione um documento para visualizar</p>
        )}
      </div>
    );
  }

  return (
    <div className="process-app">
      <Header />
      <div className="process-main">
        <div className="process-top">
          <h1>Documento: {act.summary.id}</h1>
          <p>Estado: {actStates[act.summary.state] ?? act.summary.state}</p>
        </div>

        <div className="process-section">
          <h2>Resumo</h2>
          <p>{act.summary.title}</p>
          <p>{act.summary.description}</p>
        </div>

        {act.auditMatches && (
          <div className="alert alert-success">
            <strong>Verificação</strong>
            <p>Este documento passa na verificação de integridade.</p>
          </div>
        )}

        <div className="process-section">
          <h2>QR Code</h2>
          {qr ? (
            <img src={qr} alt="QR Code do documento" style={{ width: '100%', maxWidth: 200 }} />
          ) : (
            <p>Não foi possível gerar o QR Code</p>
          )}
        </div>

        <div className="process-section">
          <h2>Detalhes Técnicos</h2>
          <p><strong>Verificado:</strong> {act.verified ? 'Sim' : 'Não'}</p>
          <p><strong>Correspondência de auditoria:</strong> {act.auditMatches ? 'Sim' : 'Não'}</p>
        </div>
      </div>
    </div>
  );
}