namespace Perene.Application;

public sealed record EvidenceStatus(string Kind, string Status, bool Current);
public sealed record PendingAction(string Code, string Message);
public static class DossierProjection
{
    // Read-side guidance only. It never grants permission or changes domain state.
    public static IReadOnlyList<PendingAction> Pending(string role, string state, bool deathApproved, int confirmations,
        IReadOnlyList<string> visibleClaimStates, IReadOnlyList<EvidenceStatus> evidence, bool hasInvite)
    {
        if (state is "REVOKED" or "SETTLED")
            return [];
        if (state == "ON_HOLD")
            return [new("CONTEST", role == "OPERATOR" ? "Resolver a contestacao antes de prosseguir." : "Aguardar a resolucao da contestacao.")];
        var list = new List<PendingAction>();
        if (role == "OPERATOR")
        {
            if (evidence.Any(e => e.Current && e.Status == "PENDING"))
                list.Add(new("REVIEW", "Revisar os documentos atuais."));
            if (visibleClaimStates.Contains("INVITED"))
                list.Add(new("CONTACT", "Verificar as tentativas de contato e enviar convites."));
            if (deathApproved && confirmations >= 2 && visibleClaimStates.Contains("VERIFIED"))
                list.Add(new("OPINION", "Consultar a analise jurisdicional e as autorizacoes vigentes."));
        }
        if (role == "ADVISOR" && !deathApproved)
            list.Add(new("EVENT_PROOF", "Apresentar comprovante do evento para revisao independente."));
        if (role == "GUARDIAN" && deathApproved && confirmations < 2)
            list.Add(new("ATTESTATION", "Consultar sua confirmacao do evento."));
        if (role is "BENEFICIARY" or "REPRESENTATIVE")
        {
            if (hasInvite)
                list.Add(new("INVITATION", "Consultar o convite individual."));
            if (visibleClaimStates.Contains("CLAIMED"))
                list.Add(new("DOCUMENTS", "Apresentar ou corrigir documentos da sua solicitacao."));
            if (visibleClaimStates.Contains("VERIFIED"))
                list.Add(new("CHECK_OPINION", "Consultar o parecer e as condicoes da sua solicitacao."));
        }
        if (role == "FINANCIAL_AUTHORIZER" && visibleClaimStates.Contains("VERIFIED"))
            list.Add(new("AUTHORIZATION", "Consultar as autorizacoes financeiras disponiveis."));
        return list;
    }
}
