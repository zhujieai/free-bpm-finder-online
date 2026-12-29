// Pricing: the plans are the first screen — one short headline, the billing
// toggle and the plan cards (the kit's plans markup; both billing terms sit
// in the HTML and the toggle switches which shows), then the table that is
// the whole difference between Free and Pro, billing questions, and trust.
// Sales are not connected yet: the Pro calls to action render in their
// pending state with the contract's wording — no checkout link anywhere.
import { Closing } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { mdInline } from "@/components/site/md";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

type Item = { title: string; body: string };
type PlanTable = {
  caption: string;
  columns: string[];
  rows: { cells: string[] }[];
  lastCheckedAt?: string;
};

function priceOf(body: string): string | null {
  const m = body.match(/\$\d+(?:\.\d+)?/);
  return m ? m[0] : null;
}

function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
}

export default function PricingPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const t = uiStringsFor((config as { language?: string }).language ?? "en");
  const sections = (content.sections ?? []) as unknown as Array<{
    id: string;
    title: string;
    body: string;
    items?: Item[];
    table?: PlanTable;
  }>;
  const plans = sections.find((s) => s.id === "plans");
  const comparison = sections.find((s) => s.id === "comparison");
  const faqSection = sections.find((s) => s.id === "faq");
  const trust = sections.find((s) => s.id === "trust");
  const items = plans?.items ?? [];
  const free = items.find((i) => /free/i.test(i.title)) ?? items[0];
  const monthly = items.find((i) => /monthly/i.test(i.title)) ?? items[1];
  const yearly = items.find((i) => /yearly/i.test(i.title)) ?? items[2];
  const table = comparison?.table;
  const cta = content.ctas?.[0];
  const faq = (content.faq ?? []) as unknown as Array<{ question: string; answer: string }>;
  const checkedAt = table?.lastCheckedAt;

  const planCard = (item: Item, billing?: "month" | "year") => {
    const amount = priceOf(item.body);
    return (
      <article className="ss-plan" data-billing={billing} data-featured={billing ? true : undefined}>
        <h3 className="ss-plan-name">
          {item.title}
          {billing === "year" ? <span className="ss-plan-rec">{t.bestValue}</span> : null}
        </h3>
        {amount ? (
          <p className="ss-plan-price">
            <span className="ss-plan-amount">{amount}</span>
            {billing ? <span className="ss-plan-period"> {t.pricePerMonth}</span> : null}
          </p>
        ) : null}
        <div className="ss-plan-terms">{mdInline(item.body)}</div>
        <div className="ss-plan-action">
          {billing ? (
            <>
              <span className="ss-plan-pending" aria-disabled="true">
                {billing === "month" ? content.ctas?.[1]?.label : content.ctas?.[2]?.label}
              </span>
              <span className="ss-plan-saving">{billing === "year" ? t.pricingSaveYearly : t.pricingNoSaving}</span>
              <span className="ss-plan-saving">{t.paymentsNotSetUp}</span>
            </>
          ) : (
            <a className="ss-secondary" href={cta?.href ?? "/"}>
              {cta?.label ?? t.closingAction}
            </a>
          )}
        </div>
      </article>
    );
  };

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <article className="ss-page ss-plans-page">
          <header className="ss-page-head">
            <h1>{content.h1}</h1>
            <p className="ss-page-intro">{mdInline(content.heroText)}</p>
            <div className="ss-page-cta">
              <a className="ss-primary" href={cta?.href ?? "/"}>
                {cta?.label ?? t.closingAction}
              </a>
            </div>
          </header>

          {plans ? (
            <section id="plans">
              <h2>{plans.title}</h2>
              <p className="ss-prose">{mdInline(plans.body)}</p>
              <div className="ss-plans-wrap">
                <div className="ss-plan-periods" role="radiogroup" aria-label={t.billingLegend}>
                  <label>
                    <input type="radio" name="billing" value="month" defaultChecked /> {t.billingMonthly}
                  </label>
                  <label>
                    <input type="radio" name="billing" value="year" /> {t.billingYearly}
                  </label>
                </div>
                <div className="ss-plans">
                  {planCard(free)}
                  {planCard(monthly, "month")}
                  {planCard(yearly, "year")}
                </div>
                <p className="ss-plans-note">{t.pricingComingSoon}</p>
              </div>
            </section>
          ) : null}

          {comparison && table ? (
            <section id="comparison">
              <h2>{comparison.title}</h2>
              <p className="ss-prose">{mdInline(comparison.body)}</p>
              <div className="ss-scroll">
                <table className="ss-restack ss-plan-table">
                  <caption>{table.caption}</caption>
                  <thead>
                    <tr>
                      <th scope="col" aria-hidden="true" />
                      {table.columns.map((c) => (
                        <th scope="col" key={c}>
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, i) => (
                      <tr key={i}>
                        {row.cells.map((cell, j) =>
                          j === 0 ? (
                            <th scope="row" key={j}>
                              {cell}
                            </th>
                          ) : (
                            <td key={j} data-label={table.columns[j - 1]}>
                              {cell}
                            </td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {checkedAt ? (
                <p className="ss-table-note">
                  {t.lastCheckedLead} <time dateTime={checkedAt}>{formatDate(checkedAt)}</time>.
                </p>
              ) : null}
            </section>
          ) : null}

          {faqSection ? (
            <section id="faq">
              <h2>{faqSection.title}</h2>
              <p className="ss-prose">{mdInline(faqSection.body)}</p>
              <div className="ss-faq">
                {faq.map((q) => (
                  <details className="ss-faq-item" key={q.question}>
                    <summary>{q.question}</summary>
                    <p className="ss-faq-answer">{mdInline(q.answer)}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}

          {trust ? (
            <section id="trust">
              <h2>{trust.title}</h2>
              <p className="ss-prose">{mdInline(trust.body)}</p>
            </section>
          ) : null}
        </article>

        <Closing
          id="closing"
          title={t.pricingClosingTitle}
          line={t.pricingClosingLine}
          action={
            <a className="ss-primary" href={cta?.href ?? "/"}>
              {cta?.label ?? t.closingAction}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}
