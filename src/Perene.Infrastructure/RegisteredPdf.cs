using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Perene.Infrastructure;

// Generates a deliberately small, inert PDF: base-14 fonts, text only, no scripts,
// attachments, external references or input PDF parsing. The exact bytes are archived.
public static class RegisteredPdf
{
    public static readonly Guid SampleCode = Guid.Parse("9e6dc404-5a7d-4e0d-a632-6f6db5881a71");
    public static string Digest(byte[] bytes) => Convert.ToHexStringLower(SHA256.HashData(bytes));

    public static byte[] Sample(bool changed = false) => Render("Certidão fictícia de evento",
        ["Nome: " + (changed ? "Pessoa alterada" : "Pessoa demonstrativa"),
         "Data do evento: 28/11/2026", "Emissor: Cartório de demonstração Perene",
         "Exemplo público, sem vínculo com uma família ou processo."], SampleCode);

    public static byte[] FromAct(ActDetail act)
    {
        using var document = JsonDocument.Parse(act.Payload);
        var root = document.RootElement;
        var facts = root.GetProperty("facts");
        var title = act.Summary.Kind switch {
            "INSTRUCTION_PUBLISHED" => "Termo de instrução sucessória",
            "EVENT_REPORTED" => "Protocolo de abertura de sucessão",
            "OPINION_ISSUED" => "Parecer sucessório",
            "SETTLEMENT_EXECUTED" => "Comprovante de recebimento",
            _ => throw new InvalidOperationException("Unsupported act")
        };
        var lines = new List<string> {
            "Emitido em: " + act.Summary.At.ToUniversalTime().ToString("dd/MM/yyyy HH:mm:ss 'UTC'", CultureInfo.InvariantCulture),
            "Responsável: " + Value(root,"actorName"),
        };
        if (Value(root,"subject") != "") lines.Add("Beneficiário: " + Value(root,"subject"));
        string Name(string id) => root.TryGetProperty("people",out var people) && people.TryGetProperty(id,out var name) ? name.GetString() ?? id : id;
        if (act.Summary.Kind == "INSTRUCTION_PUBLISHED")
        {
            lines.Add("Versão: " + Value(facts,"version"));
            if (facts.TryGetProperty("allocations",out var allocations))
                foreach(var a in allocations.EnumerateArray())
                    lines.Add("Beneficiário: " + Name(Value(a,"BeneficiaryId","beneficiaryId")) + " - " +
                        (decimal.Parse(Value(a,"BasisPoints","basisPoints"),CultureInfo.InvariantCulture)/100).ToString("0.##",CultureInfo.InvariantCulture) + "%");
            if (facts.TryGetProperty("guardians",out var guardians))
                foreach(var g in guardians.EnumerateArray()) lines.Add("Pessoa de confiança: " + Name(g.GetString() ?? ""));
            lines.Add("Instruções adicionais: " + Value(facts,"Text","text"));
        }
        if (act.Summary.Kind == "EVENT_REPORTED") lines.Add("Evento comunicado; não constitui prova de falecimento nem autorização de transferência.");
        if (act.Summary.Kind == "OPINION_ISSUED" && facts.TryGetProperty("decision",out var d))
        {
            lines.Add("Resultado: " + Translate(Value(d,"Outcome","outcome")));
            lines.Add("Destino: " + Translate(Value(d,"RequiredDestination","requiredDestination")));
            lines.Add("Prazo de contestação: " + Value(d,"ContestDays","contestDays") + " dias");
            foreach(var reason in Items(d,"Reasons","reasons")) lines.Add("Fundamento: "+Translate(reason));
            foreach(var missing in Items(d,"MissingEvidence","missingEvidence")) lines.Add("Documento pendente: "+Translate(missing));
            foreach(var rule in Items(d,"PolicyRefs","policyRefs")) lines.Add("Regra fictícia: "+rule);
            if(facts.TryGetProperty("basis",out var basis))
            {
                lines.Add("Jurisdições: "+Value(basis,"structure")+" / "+Value(basis,"jurisdiction"));
                lines.Add("Regras avaliadas em: "+Value(basis,"policyAsOf"));
                lines.Add("Confirmações do evento: "+Value(basis,"confirmations"));
                if(basis.TryGetProperty("evidence",out var documents))
                    foreach(var e in documents.EnumerateArray()) {
                        lines.Add(Translate(Value(e,"kind"))+": "+(e.GetProperty("usedAsApproved").GetBoolean()?"Aceito na análise":"Não aceito na análise"));
                        lines.Add("Registro: "+Value(e,"id"));
                        if(Value(e,"reviewSequence") is {Length:>0} seq) lines.Add("Revisão registrada no evento "+seq);
                    }
            }
            else lines.Add("Parecer anterior ao registro detalhado de fundamentos. Consulte a decisão original na Perene.");

        }
        if (act.Summary.Kind == "SETTLEMENT_EXECUTED")
        {
            lines.Add("Modalidade: " + Translate(Value(facts,"action")));
            lines.Add("Cotas: " + Value(facts,"units"));
            if(facts.TryGetProperty("authorization",out var authorization))
            {
                lines.Add("Revisão institucional: "+Value(authorization,"institutionalReviewer"));
                lines.Add("Autorização financeira independente: "+Value(authorization,"financialAuthorizer"));
                lines.Add("Parecer utilizado: "+Value(authorization,"opinionId"));
                lines.Add("Autorizado em (relógio simulado): "+Value(authorization,"financialAuthorizedAt"));
            }

            foreach(var (label,key) in new[]{("Valor bruto","Gross"),("Penalidade","Fee"),("Valor líquido","Net")})
                if (decimal.TryParse(Value(facts,key),NumberStyles.Number,CultureInfo.InvariantCulture,out var cents))
                    lines.Add(label + ": USD " + (cents/100).ToString("0.00",CultureInfo.InvariantCulture));
        }
        lines.Add("Evento de auditoria: " + act.Summary.AuditSequence);
        lines.Add("SHA-256 do ato assinado: " + act.Digest);
        lines.Add("A situação vigente deve ser consultada na Perene; este arquivo preserva o ato emitido.");
        return Render(title,lines,act.Summary.Id);
    }
    public static byte[] FromEvidence(EvidenceDocument evidence)
    {
        using var document=JsonDocument.Parse(evidence.Payload!);
        var d=document.RootElement;
        var title=Value(d,"kind") switch {
            "DEATH"=>"Certidão fictícia do evento","IDENTITY"=>"Comprovante fictício de identidade",
            "DOCUMENT"=>"Documento complementar fictício","RESIDENCE"=>"Comprovante fictício de residência",
            "REPRESENTATION"=>"Comprovante fictício de representação","SUPERVISED_ACCOUNT"=>"Comprovante de conta supervisionada",
            _=>"Comprovante fictício"};
        var lines=new List<string>{"Emissor: Cartório de demonstração Perene",
            "Nome: "+(Value(d,"name") is {Length:>0} name?name:"Não informado")};
        foreach(var (label,key) in new[]{("Nascimento","birth"),("Data do evento","eventDate"),("Jurisdição","jurisdiction"),("Vínculo","representationId"),("Destino","destination")})
            if(Value(d,key) is {Length:>0} v)lines.Add(label+": "+v);
        lines.Add(evidence.SourceValid?"Fonte assinada e dados conferidos na submissão; revisão humana necessária.":"ATENÇÃO: a fonte apresenta inconsistências e não é válida para aprovação.");
        lines.Add("SHA-256 do conteúdo apresentado: "+evidence.Digest);
        return Render(title,lines,evidence.Id);
    }

    private static string Value(JsonElement e, params string[] names)
    {
        foreach(var n in names) if (e.ValueKind == JsonValueKind.Object && e.TryGetProperty(n,out var v) && v.ValueKind != JsonValueKind.Null) return v.ToString();
        return "";
    }
    private static IEnumerable<string> Items(JsonElement e,params string[] names)
    {
        foreach(var name in names)
            if(e.TryGetProperty(name,out var value)&&value.ValueKind==JsonValueKind.Array)
                return value.EnumerateArray().Select(x=>x.GetString()??"").ToArray();
        return [];
    }
    private static string Translate(string code) => code switch {
        "ELIGIBLE"=>"Condições atendidas", "DENIED"=>"Recebimento impedido", "REVIEW_REQUIRED"=>"Revisão necessária",
        "DIRECT"=>"Recebimento direto", "SUPERVISED"=>"Conta supervisionada", "NONE"=>"Sem destino elegível",
        "DEATH"=>"Comprovante do evento", "IDENTITY"=>"Identidade", "DOCUMENT"=>"Documento complementar",
        "RESIDENCE"=>"Residência", "REPRESENTATION"=>"Representação", "SUPERVISED_ACCOUNT"=>"Conta supervisionada",
        "CONDITIONS_MET"=>"Condições fictícias atendidas", "EVIDENCE_REQUIRED"=>"Documentos pendentes", "CLAIM_REQUIRED"=>"Identificação pendente",
        "UNKNOWN_JURISDICTION"=>"Jurisdição sem regra aplicável", "INVALID_BIRTH_DATE"=>"Data de nascimento inconsistente",
        "MINOR_DIRECT_RECEIPT_DENIED"=>"Menor precisa de recebimento protegido", "DIRECT_RECEIPT_DENIED"=>"Regra impede recebimento direto",
        "PORTABILITY"=>"Manutenção das cotas", "REDEMPTION"=>"Resgate", _=>code
    };

    // WinAnsi supports Portuguese; unsupported characters are represented explicitly as
    // Unicode code units, rather than silently replaced. Escape all PDF literal syntax.
    private static string Printable(string text)
    {
        var s=new StringBuilder();
        foreach(var ch in text)
            if(ch is '\r' or '\n' or '\t') s.Append(' ');
            else if(ch >= 32 && ch <= 126 || ch >= 160 && ch <= 255) s.Append(ch);
            else s.Append("\\u").Append(((int)ch).ToString("X4",CultureInfo.InvariantCulture));
        return s.ToString();
    }
    private static string Literal(string s) => s.Replace("\\","\\\\").Replace("(","\\(").Replace(")","\\)");
    private static IEnumerable<string> Wrap(string text)
    {
        var s=Printable(text);
        if(s.Length==0){yield return "";yield break;}
        while(s.Length>44) {
            var n=s.LastIndexOf(' ',44);if(n<20)n=44;
            yield return s[..n];s=s[n..].TrimStart();
        }
        yield return s;
    }
    private static byte[] Render(string title,IEnumerable<string> rows,Guid code)
    {
        var lines=rows.SelectMany(Wrap).ToArray();
        var groups=lines.Chunk(27).ToArray();
        var objects=new List<string> {"<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"};
        var pages=new List<int>();
        foreach(var group in groups)
        {
            int page=objects.Count+1,stream=page+1;pages.Add(page);
            objects.Add($"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {stream} 0 R >>");
            var commands=new StringBuilder();
            void Line(string value,int y,int size=11,string font="F1") =>
                commands.Append($"BT /{font} {size} Tf 0.12 0.19 0.16 rg 50 {y} Td ({Literal(Printable(value))}) Tj ET\n");
            Line("perene.  |  DOCUMENTO FICTÍCIO",785,13,"F2");
            Line(title,747,19,"F2");
            Line("SEM VALIDADE JURÍDICA - NENHUM PATRIMÔNIO REAL",718,10,"F2");
            int y=680;foreach(var line in group){Line(line,y);y-=20;}
            Line("Código para verificação: "+code.ToString("D"),105,10);
            Line("Na Perene, abra Verificar documento e selecione este PDF.",85,10);
            Line($"Página {pages.Count} de {groups.Length}",55,10);
            var body=commands.ToString();
            objects.Add($"<< /Length {Encoding.Latin1.GetByteCount(body)} >>\nstream\n{body}endstream");
        }
        objects[1]=$"<< /Type /Pages /Count {pages.Count} /Kids [{string.Join(" ",pages.Select(p=>$"{p} 0 R"))}] >>";
        using var output=new MemoryStream();
        void Write(string s)=>output.Write(Encoding.Latin1.GetBytes(s));
        Write("%PDF-1.4\n%âãÏÓ\n");
        var offsets=new List<long>();
        for(int i=0;i<objects.Count;i++){offsets.Add(output.Position);Write($"{i+1} 0 obj\n{objects[i]}\nendobj\n");}
        var xref=output.Position;
        Write($"xref\n0 {objects.Count+1}\n0000000000 65535 f \n");
        foreach(var offset in offsets)Write(offset.ToString("D10",CultureInfo.InvariantCulture)+" 00000 n \n");
        Write($"trailer\n<< /Size {objects.Count+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n");
        return output.ToArray();
    }
}
