import type { Context, View } from '../succession/types';
import type { Section } from '../succession/ProcessOverview';

type Hint = {
  title: string;
  description: string;
  section?: Section;
  role?: string;
  registry?: boolean;
  actorId?: string;
};
const hint = (title: string, description: string, section?: Section, role?: string): Hint => ({
  title,
  description,
  section,
  role,
});
export function getHint(ctx: Context, v: View): Hint {
  const role = ctx.role,
    own = v.claims?.[0],
    rows = v.settlement?.claims ?? [],
    evidence = v.evidence ?? [];
  const current = evidence.filter((e) => e.current);
  const ownOpinion = v.opinions?.find((o) => o.current && o.claimId === own?.id);
  const ownRow = rows.find((row) => row.claimId === own?.id);
  const present = (id: string, kind: string) =>
    current.some(
      (e) => e.claimId === id && e.kind === kind && ['PENDING', 'APPROVED'].includes(e.status),
    );
  const targeted = (h: Hint, actorId?: string): Hint => ({ ...h, actorId });
  const receivingRole = (id: string) =>
    v.claims?.find((c) => c.id === id)?.representation?.representativeId
      ? 'REPRESENTATIVE'
      : 'BENEFICIARY';
  const receiver = (id: string) => {
    const c = v.claims?.find((c) => c.id === id);
    return c?.representation?.representativeId ?? c?.beneficiaryId;
  };
  const pending = current.some((e) => e.status === 'PENDING');
  const death = current.find((e) => e.kind === 'DEATH');
  const terminal = v.state === 'SETTLED' || v.state === 'REVOKED';
  if (terminal)
    return hint(
      'Confira o resultado',
      'Abra Histórico para consultar os atos e comprovantes autorizados. Nenhuma nova decisão é necessária.',
      'history',
    );
  if (v.contests || v.state === 'ON_HOLD')
    return hint(
      'Movimentações bloqueadas',
      'Consulte Recebimento para conferir o impedimento. Para testar a resolução fictícia, escolha o operador e revise a contestação.',
      'receiving',
      role === 'OPERATOR' ? undefined : 'OPERATOR',
    );
  if (!v.caseId) {
    if (!v.positionVersion)
      return {
        ...hint(
          'Registre a vontade',
          'Como titular, publique a distribuição e as pessoas de confiança no registro patrimonial.',
        ),
        registry: role === 'HOLDER',
        role: role === 'HOLDER' ? undefined : 'HOLDER',
      };
    return hint(
      'Comunique o evento fictício',
      ['OPERATOR', 'ADVISOR'].includes(role)
        ? 'Em Pessoas, comunique o falecimento. A comprovação e as confirmações vêm antes de qualquer recebimento.'
        : 'Na história fictícia, o tempo passou e a família comunica o falecimento. O assessor inicia a análise da vontade registrada; nenhuma transferência é liberada.',
      'people',
      ['OPERATOR', 'ADVISOR'].includes(role) ? undefined : 'ADVISOR',
    );
  }
  if (role === 'ADVISOR') {
    if (!v.deathApproved) {
      if (death?.status === 'PENDING')
        return hint(
          'Solicite a revisão',
          'O documento já foi apresentado. Escolha o operador para revisar seu conteúdo.',
          'documents',
          'OPERATOR',
        );
      return hint(
        'Apresente o comprovante',
        'Em Documentos, experimente a prova adulterada ou envie o comprovante correto. Após rejeição, envie uma nova versão.',
        'documents',
      );
    }
    if (
      v.claims?.some(
        (c) =>
          c.representation?.minor && !c.representation.representativeId && c.state !== 'INVITED',
      )
    )
      return hint(
        'Registre o representante',
        'Em Pessoas, registre o vínculo fictício do menor. Depois, o representante apresenta os comprovantes.',
        'people',
      );
    return hint(
      'Acompanhe a revisão',
      'Escolha o operador para acompanhar os convites, documentos e decisões.',
      'people',
      'OPERATOR',
    );
  }
  if (role === 'OPERATOR') {
    if (pending)
      return hint(
        'Revise os documentos',
        'Em Documentos, abra O que revisar. Confira o conteúdo, rejeite o inválido ou confirme a leitura e aprove o válido.',
        'documents',
      );
    if (!v.deathApproved)
      return hint(
        'Peça o comprovante ao assessor',
        'Escolha o assessor e abra Documentos para enviar ou corrigir a certidão.',
        'documents',
        'ADVISOR',
      );
    const invited = v.claims?.find((c) => c.state === 'INVITED');
    if (invited)
      return hint(
        'Localize quem tem direito',
        'Envie o convite individual e use o botão ao lado do beneficiário para assumir seu papel. O convite não autoriza recebimento.',
        'people',
      );
    const claimed = v.claims?.find((c) => c.state === 'CLAIMED');
    if (claimed)
      return targeted(
        hint(
          'Complete a identificação',
          'A identificação protege o patrimônio contra entrega à pessoa errada. Confira os comprovantes ainda necessários.',
          'people',
          'BENEFICIARY',
        ),
        claimed.beneficiaryId,
      );
    if (v.claims?.some((c) => c.representation?.minor && !c.representation.representativeId))
      return hint(
        'Proteja o menor',
        'Escolha o assessor para registrar o representante em Pessoas.',
        'people',
        'ADVISOR',
      );
    const missingRepresentation = v.claims?.find(
      (c) =>
        c.representation?.minor &&
        c.representation.representativeId &&
        !['REPRESENTATION', 'SUPERVISED_ACCOUNT'].every((k) => present(c.id, k)),
    );
    if (missingRepresentation)
      return targeted(
        hint(
          'Proteja a conta do menor',
          'O representante apresenta os comprovantes que demonstram seu vínculo e o destino supervisionado.',
          'people',
          'REPRESENTATIVE',
        ),
        missingRepresentation.representation?.representativeId ?? undefined,
      );
    if ((v.confirmations ?? 0) < 2)
      return hint(
        'Obtenha duas confirmações',
        'Confirmações independentes reduzem o risco de uma declaração isolada. Em Pessoas, registre a manifestação de duas pessoas de confiança diferentes.',
        'people',
        'GUARDIAN',
      );
    if (
      !v.claims?.length ||
      !v.claims.every((c) => v.opinions?.some((o) => o.current && o.claimId === c.id))
    )
      return hint(
        'Emita as decisões',
        'Abra Análise do caso e emita os pareceres. Confira as condições de cada beneficiário.',
        'review',
      );
    const eligible = rows.filter(
      (r) =>
        !r.receipt &&
        v.opinions?.some(
          (o) => o.current && o.claimId === r.claimId && o.decision.outcome === 'ELIGIBLE',
        ),
    );
    if (!eligible.length) {
      const missing = v.opinions?.find(
        (o) =>
          o.current &&
          o.decision.missingEvidence.some((k) =>
            ['IDENTITY', 'DOCUMENT', 'RESIDENCE'].includes(k),
          ) &&
          v.claims?.some((c) => c.id === o.claimId && c.state !== 'SETTLED'),
      );
      if (missing)
        return targeted(
          hint(
            'Resolva a pendência do beneficiário',
            'O parecer indica quais documentos ainda faltam. Confira a solicitação antes de enviar nova prova.',
            'people',
            'BENEFICIARY',
          ),
          missing.beneficiaryId,
        );
      return hint(
        'Consulte o resultado da análise',
        'Nenhum recebimento pendente está liberado por parecer vigente. Confira os impedimentos e os comprovantes das operações já concluídas.',
        'review',
      );
    }
    // Finish an already reviewed operation before advancing another simulated deadline.
    const now = Date.parse(v.settlement!.now);
    const ready = eligible.find(
      (r) =>
        r.choice &&
        r.closesAt &&
        Date.parse(r.closesAt) <= now &&
        r.approvalExpires &&
        Date.parse(r.approvalExpires) > now,
    );
    const next =
      ready ??
      eligible.find((r) => r.closesAt && r.choice && Date.parse(r.closesAt) <= now) ??
      eligible[0];
    if (!next.closesAt)
      return hint(
        'Abra o prazo de contestação',
        'O prazo protege a família contra divergências antes da movimentação. Inicie o prazo da solicitação elegível.',
        'receiving',
      );
    if (!next.choice)
      return targeted(
        hint(
          'Escolha a forma de recebimento',
          'A decisão pertence ao beneficiário ou ao representante autorizado, conforme o parecer.',
          'receiving',
          receivingRole(next.claimId),
        ),
        receiver(next.claimId),
      );
    if (Date.parse(next.closesAt) > now)
      return hint(
        'Aguarde o prazo',
        'Use o relógio exclusivo da demonstração para concluir o prazo. Não avance novamente enquanto houver uma proposta pronta.',
        'receiving',
      );
    if (!next.approvalExpires || Date.parse(next.approvalExpires) <= now)
      return hint(
        'Conclua a revisão institucional',
        'A instituição precisa revisar as condições antes de liberar uma cotação.',
        'receiving',
      );
    return targeted(
      hint(
        'Prepare ou acompanhe a proposta de recebimento',
        'Confira valores, condições e destino. A execução depende da autorização independente.',
        'receiving',
        receivingRole(next.claimId),
      ),
      receiver(next.claimId),
    );
  }
  if (role === 'GUARDIAN')
    return v.deathApproved && !v.ownAttestation && (v.confirmations ?? 0) < 2
      ? hint(
          'Confirme o evento',
          'Em Pessoas, confirme ou conteste. São necessárias duas confirmações de personagens distintos.',
          'people',
        )
      : hint(
          'Acompanhe o caso',
          'Sua manifestação não autoriza recebimento. Se faltar confirmação, outra pessoa de confiança deve responder; depois volte ao operador.',
          'people',
          'OPERATOR',
        );
  if (role === 'BENEFICIARY') {
    if (own?.state === 'SETTLED')
      return hint(
        'Consulte seu comprovante',
        'O recebimento desta pessoa foi concluído. Você pode consultar o histórico ou escolher outro personagem.',
        'history',
      );
    if (v.invitations?.length)
      return hint(
        'Aceite o convite',
        'Abra Pessoas e aceite o convite individual. Nenhum dado real é solicitado.',
        'people',
      );
    if (!own || own.state === 'INVITED')
      return hint(
        'Aguarde o convite',
        'Escolha o operador para enviar o convite individual.',
        'people',
        'OPERATOR',
      );
    if (own.state === 'CLAIMED') {
      const required = [
        'IDENTITY',
        'DOCUMENT',
        ...(ownOpinion?.decision.missingEvidence.includes('RESIDENCE') ||
        current.some((e) => e.claimId === own.id && e.kind === 'RESIDENCE')
          ? ['RESIDENCE']
          : []),
      ];
      const missing = required.some(
        (k) =>
          !current.some(
            (e) =>
              e.kind === k && e.claimId === own.id && ['PENDING', 'APPROVED'].includes(e.status),
          ),
      );
      return missing
        ? hint(
            'Envie os comprovantes',
            'Envie os comprovantes indicados para confirmar que você é a pessoa que tem direito ao patrimônio.',
            'people',
          )
        : hint(
            'Solicite a revisão',
            'Os comprovantes foram enviados. Escolha o operador para revisar.',
            'documents',
            'OPERATOR',
          );
    }
    if (own.representation?.minor && !own.representation.representativeId)
      return hint(
        'Recebimento supervisionado',
        'O assessor registra o representante; o representante envia os comprovantes.',
        'people',
        'ADVISOR',
      );
    if (!ownOpinion)
      return hint(
        'Aguarde o parecer',
        'Escolha o operador para concluir as confirmações e emitir o parecer.',
        'review',
        'OPERATOR',
      );
    if (ownOpinion?.decision.outcome === 'DENIED')
      return hint(
        'Consulte o impedimento',
        'A análise explica por que esta pessoa não pode receber diretamente.',
        'review',
      );
    if (
      ownOpinion.decision.missingEvidence.some(
        (k) => ['IDENTITY', 'DOCUMENT', 'RESIDENCE'].includes(k) && !present(own.id, k),
      )
    )
      return hint(
        'Complete os comprovantes indicados',
        'O parecer identificou documentos que ainda faltam. Envie somente os comprovantes solicitados.',
        'people',
      );
    if (ownOpinion?.decision.outcome !== 'ELIGIBLE')
      return hint(
        'Confira as condições',
        'O parecer explica as pendências que precisam ser resolvidas.',
        'review',
      );
    if (ownOpinion.decision.requiredDestination === 'SUPERVISED')
      return targeted(
        hint(
          'O patrimônio continua sendo seu',
          'O representante atua em seu nome e o destino é supervisionado.',
          'receiving',
          'REPRESENTATIVE',
        ),
        own.representation?.representativeId ?? undefined,
      );
    if (!ownRow?.closesAt)
      return hint(
        'Abra o prazo de contestação',
        'O operador precisa iniciar o prazo antes da escolha.',
        'receiving',
        'OPERATOR',
      );
    if (!ownRow.choice)
      return hint(
        'Escolha como receber',
        'Confira as opções permitidas pelo parecer.',
        'receiving',
      );
    if (
      Date.parse(ownRow.closesAt) > Date.parse(v.settlement!.now) ||
      !ownRow.approvalExpires ||
      Date.parse(ownRow.approvalExpires) <= Date.parse(v.settlement!.now)
    )
      return hint(
        'Aguarde prazo e revisão',
        'A instituição precisa concluir as condições antes da cotação.',
        'receiving',
        'OPERATOR',
      );
    return hint(
      'Confira sua proposta',
      'Solicite ou consulte a cotação e siga o estado da autorização exibido na própria proposta.',
      'receiving',
    );
  }
  if (role === 'REPRESENTATIVE') {
    if (ownRow?.receipt || own?.state === 'SETTLED')
      return hint(
        'Consulte o comprovante',
        'O recebimento supervisionado está registrado. O patrimônio pertence ao beneficiário.',
        'history',
      );
    if (own && !['REPRESENTATION', 'SUPERVISED_ACCOUNT'].every((k) => present(own.id, k)))
      return hint(
        'Comprove o vínculo',
        'Apresente a representação e a conta supervisionada.',
        'people',
      );
    if (!ownOpinion)
      return hint(
        'Aguarde a decisão',
        'O operador precisa concluir a revisão dos comprovantes e emitir o parecer.',
        'review',
        'OPERATOR',
      );
    if (ownOpinion.decision.outcome !== 'ELIGIBLE')
      return hint(
        'Confira as condições',
        'O parecer explica o impedimento ou a pendência.',
        'review',
      );
    if (!ownRow?.closesAt)
      return hint(
        'Abra o prazo de contestação',
        'A instituição precisa iniciar o prazo.',
        'receiving',
        'OPERATOR',
      );
    if (!ownRow.choice)
      return hint(
        'Escolha a forma de recebimento',
        'A operação usa a conta do beneficiário.',
        'receiving',
      );
    if (
      Date.parse(ownRow.closesAt) > Date.parse(v.settlement!.now) ||
      !ownRow.approvalExpires ||
      Date.parse(ownRow.approvalExpires) <= Date.parse(v.settlement!.now)
    )
      return hint(
        'Aguarde prazo e revisão',
        'A instituição precisa concluir as condições antes da cotação.',
        'receiving',
        'OPERATOR',
      );
    return hint(
      'Confira a proposta supervisionada',
      'O valor pertence ao beneficiário. Confira a cotação e aguarde a autorização independente.',
      'receiving',
    );
  }
  if (role === 'FINANCIAL_AUTHORIZER')
    return hint(
      'Revise as propostas',
      'Confira valores, condições e destino antes de autorizar. A execução permanece com o beneficiário ou representante autorizado.',
      'receiving',
    );
  return hint(
    'Acompanhe ou continue com outro papel',
    'Como titular, consulte o histórico ou, em Recebimento, teste uma contestação. Para conduzir as revisões e convites, escolha o operador.',
    'receiving',
    'OPERATOR',
  );
}
const roles: Record<string, string> = {
  HOLDER: 'titular',
  ADVISOR: 'assessor',
  OPERATOR: 'operador',
  GUARDIAN: 'pessoa de confiança',
  BENEFICIARY: 'beneficiário',
  REPRESENTATIVE: 'representante',
  FINANCIAL_AUTHORIZER: 'autorizador financeiro',
};
export function ContextualGuide({
  ctx,
  view,
  section,
  open,
  chooseRole,
}: {
  ctx: Context;
  view: View;
  section: Section;
  open: (s: Section) => void;
  chooseRole: (role: string, section?: Section, actorId?: string) => void;
}) {
  const h = getHint(ctx, view);
  return (
    <section className="journey-next" aria-label="Próxima tarefa da demonstração">
      <p className="service-caption">PRÓXIMA TAREFA</p>
      <h2>{h.title}</h2>
      <p>{h.description}</p>
      {h.registry && <a href="/?view=registry">Abrir registro patrimonial</a>}
      {h.role && h.role !== ctx.role && !(h.role === 'GUARDIAN' && ctx.role === 'OPERATOR') ? (
        <button
          type="button"
          className="primary"
          onClick={() => chooseRole(h.role!, h.section, h.actorId)}
        >
          Continuar como {roles[h.role] ?? 'personagem'}
        </button>
      ) : h.section && h.section !== section ? (
        <button type="button" className="primary" onClick={() => open(h.section!)}>
          {h.role === 'GUARDIAN' ? 'Consultar pessoas de confiança' : 'Abrir tarefa'}
        </button>
      ) : null}
    </section>
  );
}
