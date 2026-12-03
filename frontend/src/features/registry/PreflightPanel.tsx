import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
type Item = {
  code: string;
  severity: string;
  message: string;
  nextAction: string;
  ruleRefs: string[];
  beneficiaryId?: string;
};
type Review = { referenceDate: string; items: Item[]; authorizesSettlement: boolean };
export default function PreflightPanel({
  positionId,
  version,
}: {
  positionId: string;
  version: number;
}) {
  const [data, setData] = useState<Review | null>(null),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    api<Review>('/positions/' + positionId + '/preflight')
      .then((x) => {
        if (active) setData(x);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [positionId, version]);
  return (
    <section className="panel" id="preflight">
      <h2>Revisão preventiva</h2>
      <p>
        Antecipe possíveis dificuldades de recebimento antes que sua família precise lidar com elas.
      </p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Carregando revisão...</p>
      ) : (
        <>
          <p className="preflight-summary">
            <strong>
              {data.items.filter((x) => x.severity !== 'READY').length} ponto(s) para preparar
            </strong>{' '}
            · {data.items.filter((x) => x.severity === 'READY').length} item(ns) preparado(s). Veja
            o que a família pode organizar hoje.
          </p>
          <details open={location.hash === '#preflight' || undefined}>
            <summary>Consultar recomendações da família</summary>
            <small>Data fictícia: {data.referenceDate}</small>
            {[...data.items]
              .sort((a, b) => Number(a.severity === 'READY') - Number(b.severity === 'READY'))
              .map((x, i) => (
                <div className="history" key={x.code + ':' + i}>
                  <strong>
                    {x.severity === 'READY'
                      ? 'Preparado'
                      : x.severity === 'ATTENTION'
                        ? 'Precisa de atenção'
                        : 'Para o futuro'}
                  </strong>
                  <p>{x.message}</p>
                  <small>{x.nextAction}</small>
                  {x.ruleRefs.length > 0 && (
                    <details>
                      <summary>Referências do cenário</summary>
                      <small>{x.ruleRefs.join(', ')}</small>
                    </details>
                  )}
                </div>
              ))}
          </details>
        </>
      )}
      <small>Esta revisão não autoriza transferência nem substitui avaliação jurídica.</small>
    </section>
  );
}
