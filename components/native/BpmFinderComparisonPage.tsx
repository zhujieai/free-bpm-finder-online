// The honest comparison: the page answers "which BPM finder should I use" —
// where the four rivals are stronger first, then the verdict table, then how
// we compared. The "which one fits your job" answers sit in a sticky aside on
// desktop and fold below the table on phones, and the page ends back at the
// tool with its own verb. Every rival claim carries its own link.
import { Closing } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { mdInline } from "@/components/site/md";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

type Item = { title: string; body: string };
type CompareTable = {
  caption: string;
  columns: string[];
  rows: { cells: string[] }[];
  lastCheckedAt?: string;
};

function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
}

export default function BpmFinderComparisonPage({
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
    table?: CompareTable;
  }>;
  const rivals = sections.find((s) => s.id === "rivals-first");
  const verdict = sections.find((s) => s.id === "verdict-table");
  const method = sections.find((s) => s.id === "method-notes");
  const whichOne = sections.find((s) => s.id === "which-one");
  const closing = sections.find((s) => s.id === "closing");
  const table = verdict?.table;
  const cta = content.ctas?.[0];
  const checkedAt = table?.lastCheckedAt;

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <article className="ss-page ss-compare-page">
          <header className="ss-page-head">
            <h1>{content.h1}</h1>
            <p className="ss-page-intro">{mdInline(content.heroText)}</p>
            <div className="ss-page-cta">
              <a className="ss-primary" href={cta?.href ?? "/"}>
                {cta?.label ?? t.closingAction}
              </a>
            </div>
          </header>

          <div className="ss-compare-grid">
            <div className="ss-compare-main">
              {rivals ? (
                <section id="rivals-first">
                  <h2>{rivals.title}</h2>
                  <p className="ss-prose">{mdInline(rivals.body)}</p>
                  <div className="ss-rivals">
                    {(rivals.items ?? []).map((item) => (
                      <article className="ss-rival" key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{mdInline(item.body)}</p>
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}

              {verdict && table ? (
                <section id="verdict-table">
                  <h2>{verdict.title}</h2>
                  <p className="ss-prose">{mdInline(verdict.body)}</p>
                  <div className="ss-scroll">
                    <table className="ss-restack ss-compare-table">
                      <caption>{table.caption}</caption>
                      <thead>
                        <tr>
                          {table.columns.map((c) => (
                            <th scope="col" key={c}>
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row, i) => (
                          <tr key={i} className={i === 0 ? "ss-row-ours" : undefined}>
                            {row.cells.map((cell, j) =>
                              j === 0 ? (
                                <th scope="row" key={j}>
                                  {cell}
                                </th>
                              ) : (
                                <td key={j} data-label={table.columns[j]}>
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
                  <div className="ss-notes">
                    {(verdict.items ?? []).map((item) => (
                      <article className="ss-rival" key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{mdInline(item.body)}</p>
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}

              {method ? (
                <section id="method-notes">
                  <h2>{method.title}</h2>
                  <p className="ss-prose">{mdInline(method.body)}</p>
                  <div className="ss-notes">
                    {(method.items ?? []).map((item) => (
                      <article className="ss-rival" key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{mdInline(item.body)}</p>
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            {whichOne ? (
              <aside className="ss-compare-aside" aria-labelledby="which-one-title">
                <section id="which-one">
                  <h2 id="which-one-title">{whichOne.title}</h2>
                  <p>{mdInline(whichOne.body)}</p>
                  <div className="ss-aside-items">
                    {(whichOne.items ?? []).map((item) => (
                      <article className="ss-aside-item" key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{mdInline(item.body)}</p>
                      </article>
                    ))}
                  </div>
                </section>
              </aside>
            ) : null}
          </div>
        </article>

        <Closing
          id="closing"
          title={closing?.title ?? t.closingAction}
          line={closing?.body ?? t.homeClosingLine}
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
