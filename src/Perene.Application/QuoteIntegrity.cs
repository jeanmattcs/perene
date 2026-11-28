using Perene.Domain;

namespace Perene.Application;

public sealed record QuoteSnapshot(Guid Approval, long Units, long Price, long Gross, long Fee, long Net,
    DateTimeOffset Expiry, long? PriceVersion, string? TermsCode, int? TermsVersion);
public sealed record QuoteExpectation(Guid Approval, long Units, long Price, long PriceVersion,
    string TermsCode, int TermsVersion, Redemption Money, DateTimeOffset Now);

/// <summary>Pure comparison of the quoted contract against the currently authorized context.</summary>
public static class QuoteIntegrity
{
    public static bool Matches(QuoteSnapshot quote, QuoteExpectation expected) =>
        quote.Approval == expected.Approval &&
        quote.Units == expected.Units &&
        quote.Price == expected.Price &&
        quote.PriceVersion == expected.PriceVersion &&
        quote.TermsCode == expected.TermsCode &&
        quote.TermsVersion == expected.TermsVersion &&
        quote.Expiry > expected.Now &&
        quote.Gross == expected.Money.GrossCents &&
        quote.Fee == expected.Money.FeeCents &&
        quote.Net == expected.Money.NetCents;
}
