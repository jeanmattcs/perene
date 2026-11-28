using Perene.Domain;

namespace Perene.Application;
public sealed record PlannedBeneficiary(Guid Id, string Name, string Jurisdiction, DateOnly Birth, int BasisPoints);
public sealed record PreflightItem(string Code, string Severity, string Message, string NextAction, string[] RuleRefs, Guid? BeneficiaryId = null);
public static class Preflight
{
    public static IReadOnlyList<PreflightItem> Evaluate(bool hasPlan, IReadOnlyList<PlannedBeneficiary> beneficiaries, int guardians, string structure, DateOnly asOf, IReadOnlyCollection<PolicyConfig> policies)
    {
        var items = new List<PreflightItem>();
        if (!hasPlan)
        {
            items.Add(new("PLAN_REQUIRED", "ATTENTION", "Seu plano ainda não foi publicado.", "Organize beneficiários e pessoas de confiança.", []));
            return items;
        }

        bool allocation = beneficiaries.Count > 0 && beneficiaries.All(x => x.BasisPoints > 0) && beneficiaries.Sum(x => x.BasisPoints) == 10000 && beneficiaries.Select(x => x.Id).Distinct().Count() == beneficiaries.Count;
        items.Add(new("ALLOCATION", allocation ? "READY" : "ATTENTION", allocation ? "Distribuição do patrimônio definida." : "Distribuição precisa de revisão.", allocation ? "Revise quando necessário." : "Confira os percentuais.", []));
        items.Add(new("GUARDIANS", guardians == 3 ? "READY" : "ATTENTION", guardians == 3 ? "Três pessoas de confiança cadastradas." : "Pessoas de confiança precisam de revisão.", guardians == 3 ? "Mantenha o plano atualizado." : "Selecione três pessoas distintas.", []));
        foreach (var b in beneficiaries.OrderBy(x => x.Name, StringComparer.Ordinal).ThenBy(x => x.Id))
        {
            // Hypothetical evaluation only: no claim, no post-event evidence collected.
            var d = JurisdictionPolicy.Evaluate(structure, b.Jurisdiction, b.Birth, asOf, policies, new HashSet<string>(StringComparer.Ordinal), false, asOf);
            if (d.Reasons.Contains("UNKNOWN_JURISDICTION"))
                items.Add(new("JURISDICTION_UNKNOWN", "ATTENTION", b.Name + ": a jurisdição ainda exige análise.", "Consulte a instituição.", d.PolicyRefs, b.Id));
            else if (d.Outcome == "DENIED")
                items.Add(new("RECEIPT_RESTRICTED", "ATTENTION", b.Name + ": as regras fictícias restringem o recebimento.", "Consulte a instituição sobre alternativas permitidas.", d.PolicyRefs, b.Id));
            else if (d.Reasons.Contains("INVALID_BIRTH_DATE"))
                items.Add(new("BIRTH_INVALID", "ATTENTION", b.Name + ": data de nascimento precisa de revisão.", "Confira os dados.", d.PolicyRefs, b.Id));
            else
            {
                if (d.RequiredDestination is "SUPERVISED" or "REPRESENTATIVE")
                    items.Add(new("REPRESENTATION_REQUIRED", "ATTENTION", b.Name + ": poderá precisar de representação validada.", "Planeje a representação com a instituição; não autoriza recebimento.", d.PolicyRefs, b.Id));
                if (d.MissingEvidence.Contains("RESIDENCE"))
                    items.Add(new("RESIDENCE_FUTURE", "INFORMATION", b.Name + ": poderá precisar de comprovante de residência.", "Conheça os documentos que serão solicitados no futuro.", d.PolicyRefs, b.Id));
                if (d.RequiredDestination == "DIRECT" && !d.MissingEvidence.Contains("RESIDENCE"))
                    items.Add(new("RULES_IDENTIFIED", "READY", b.Name + ": condições do cenário identificadas.", "A verificação após um evento continua necessária.", d.PolicyRefs, b.Id));
            }
        }

        return items;
    }
}
