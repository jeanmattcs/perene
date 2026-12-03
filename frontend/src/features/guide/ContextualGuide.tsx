import type { Context, View } from '../succession/types';
import type { Section } from '../succession/ProcessOverview';

type Hint = {
  title: string;
  description: string;
  section?: Section;
  role?: string;
  registry?: boolean;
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
        : 'O assessor ou operador inicia a análise. Troque para um desses perfis para experimentar a comunicação.',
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
    if (v.claims?.some((c) => c.state === 'INVITED'))
      return hint(
        'Envie os convites',
        'Em Pessoas, tente o contato principal ou envie pela caixa fictícia. Depois escolha cada beneficiário para aceitar o convite.',
        'people',
      );
    if (v.claims?.some((c) => c.state === 'CLAIMED'))
      return hint(
        'Complete a identificação',
        'Escolha os beneficiários com identificação pendente para enviar identidade, documento e residência, quando exigida. Volte ao operador para revisar.',
        'people',
        'BENEFICIARY',
      );
    if (v.claims?.some((c) => c.representation?.minor && !c.representation.representativeId))
      return hint(
        'Proteja o menor',
        'Escolha o assessor para registrar o representante em Pessoas.',
        'people',
        'ADVISOR',
      );
    if (
      v.claims?.some(
        (c) =>
          c.representation?.minor &&
          c.representation.representativeId &&
          !['REPRESENTATION', 'SUPERVISED_ACCOUNT'].every((k) =>
            current.some((e) => e.claimId === c.id && e.kind === k && e.status === 'APPROVED'),
          ),
      )
    )
      return hint(
        'Confira os vínculos',
        'Escolha o representante vigente para apresentar a prova de representação e de conta supervisionada. Volte ao operador para revisar.',
        'people',
        'REPRESENTATIVE',
      );
    if ((v.confirmations ?? 0) < 2)
      return hint(
        'Obtenha duas confirmações',
        'Confirmações independentes reduzem o risco de uma declaração isolada. Em Pessoas, registre a manifestação de duas pessoas de confiança diferentes.',
        'people',
        'GUARDIAN',
      );
    if (!v.opinions?.some((o) => o.current))
      return hint(
        'Emita as decisões',
        'Abra Análise do caso e emita os pareceres. Confira as condições de cada beneficiário.',
        'review',
      );
    if (
      v.opinions.some((o) => o.current && o.decision.outcome === 'DENIED') &&
      ctx.scenario === 'B'
    )
      return hint(
        'Explore a proteção do patrimônio',
        'Confira os pareceres. A família Duarte permite testar uma contestação como titular, sem executar recebimentos indevidos.',
        'review',
      );
    const eligible = rows.filter(
      (r) =>
        !r.receipt &&
        v.opinions?.some(
          (o) => o.current && o.claimId === r.claimId && o.decision.outcome === 'ELIGIBLE',
        ),
    );
    if (eligible.some((r) => !r.closesAt))
      return hint(
        'Abra o prazo de contestação',
        'O prazo permite apresentar divergências antes de uma movimentação. Em Recebimento, inicie o prazo de cada solicitação elegível.',
        'receiving',
      );
    if (eligible.some((r) => !r.choice))
      return hint(
        'Escolha a forma de recebimento',
        'Selecione cada beneficiário elegível (ou representante vigente) e escolha manter as cotas ou resgatar em Recebimento.',
        'receiving',
        'BENEFICIARY',
      );
    if (eligible.some((r) => r.closesAt && Date.parse(r.closesAt) > Date.parse(v.settlement!.now)))
      return hint(
        'Aguarde o prazo',
        'Em Recebimento, use Avançar até próximo prazo, recurso exclusivo da demonstração.',
        'receiving',
      );
    if (
      eligible.some(
        (r) => !r.approvalExpires || Date.parse(r.approvalExpires) <= Date.parse(v.settlement!.now),
      )
    )
      return hint(
        'Conclua a revisão institucional',
        'Em Recebimento, conclua a revisão de cada solicitação cujo prazo terminou e escolha foi registrada.',
        'receiving',
      );
    return hint(
      'Prepare a proposta de recebimento',
      'Escolha o beneficiário ou representante para solicitar a cotação. Depois o autorizador financeiro revisa a proposta.',
      'receiving',
      'BENEFICIARY',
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
      const missing = ['IDENTITY', 'DOCUMENT', 'RESIDENCE'].some(
        (k) =>
          !current.some(
            (e) =>
              e.kind === k && e.claimId === own.id && ['PENDING', 'APPROVED'].includes(e.status),
          ),
      );
      return missing
        ? hint(
            'Envie os comprovantes',
            'Em Pessoas, envie identidade, documento e residência fictícios.',
            'people',
          )
        : hint(
            'Solicite a revisão',
            'Os comprovantes foram enviados. Escolha o operador para revisar.',
            'documents',
            'OPERATOR',
          );
    }
    if (own.representation?.minor)
      return hint(
        'Recebimento supervisionado',
        'O assessor registra o representante; o representante envia os comprovantes.',
        'people',
        'ADVISOR',
      );
    if (!v.opinions?.some((o) => o.current))
      return hint(
        'Aguarde o parecer',
        'Escolha o operador para concluir as confirmações e emitir o parecer.',
        'review',
        'OPERATOR',
      );
    if (v.opinions?.some((o) => o.current && o.decision.outcome === 'DENIED'))
      return hint(
        'Consulte o impedimento',
        'A análise explica por que esta pessoa não pode receber diretamente.',
        'review',
      );
    return hint(
      'Acompanhe seu recebimento',
      'Em Recebimento, escolha a forma disponível, solicite a cotação quando liberada e confirme apenas depois da autorização independente. Se faltar prazo ou revisão, escolha o operador; para autorizar uma cotação, escolha o autorizador financeiro.',
      'receiving',
    );
  }
  if (role === 'REPRESENTATIVE')
    return hint(
      'Comprove o vínculo',
      'Em Pessoas, apresente a representação e a conta supervisionada. Após a revisão do operador, consulte Recebimento para as operações disponíveis.',
      'people',
    );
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
  chooseRole: (role: string, section?: Section) => void;
}) {
  const h = getHint(ctx, view);
  return (
    <section className="journey-next" aria-label="Próxima tarefa da demonstração">
      <p className="service-caption">PRÓXIMA TAREFA</p>
      <h2>{h.title}</h2>
      <p>{h.description}</p>
      {h.registry && <a href="/?view=registry">Abrir registro patrimonial</a>}
      {h.role && h.role !== ctx.role && !(h.role === 'GUARDIAN' && ctx.role === 'OPERATOR') ? (
        <button type="button" className="primary" onClick={() => chooseRole(h.role!, h.section)}>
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
