// Renders a content section (content/<page>.json → sections[]) in the kit's
// Section: the body string goes to the kit as copy (it splits paragraphs and
// keeps markdown links live), items become Points, a faq section becomes Faq
// rows, a table scrolls inside its own frame. Sections render in the array's
// order — the page never reorders or filters them.
import { Faq, Points, Section } from "@/components/Layout";
import type { PageSection } from "@/lib/content";

export function ContentSection({
  section,
  faq,
}: {
  section: PageSection;
  faq?: { question: string; answer: string }[];
}) {
  const items =
    section.items ??
    (section.id === "faq" && faq?.length
      ? faq.map((entry) => ({ title: entry.question, body: entry.answer }))
      : undefined);
  const isFaq = section.id === "faq" || section.id.endsWith("-faq");
  return (
    <Section id={section.id} title={section.title} level={2}>
      {section.body ? section.body : null}
      {section.steps?.length ? (
        <Points
          ordered
          items={section.steps.map((step) => ({ title: step.title, text: step.body }))}
        />
      ) : null}
      {items?.length ? (
        isFaq ? (
          <Faq
            items={items.map((item, index) => ({
              question: item.title,
              answer: item.body,
              key: `${section.id}-q-${index}`,
            }))}
          />
        ) : (
          <Points items={items.map((item) => ({ title: item.title, text: item.body }))} />
        )
      ) : null}
      {section.table ? <ContentTable table={section.table} /> : null}
    </Section>
  );
}

export function ContentSections({
  sections,
  faq,
}: {
  sections: PageSection[];
  faq?: { question: string; answer: string }[];
}) {
  return (
    <>
      {sections.map((section) => (
        <ContentSection key={section.id} section={section} faq={faq} />
      ))}
    </>
  );
}

type PageTable = NonNullable<PageSection["table"]>;

function ContentTable({ table }: { table: PageTable }) {
  const checked = table.lastCheckedAt ? table.lastCheckedAt.slice(0, 10) : null;
  return (
    <table>
      {table.caption || checked ? (
        <caption>
          {table.caption}
          {table.caption && checked ? " " : null}
          {checked ? (
            <>
              Checked <time dateTime={checked}>{checked}</time>
            </>
          ) : null}
        </caption>
      ) : null}
      <thead>
        <tr>
          {table.columns.map((column, index) => (
            <th key={index} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, index) => (
          <tr key={index}>
            {row.cells.map((cell, cellIndex) => (
              <td key={cellIndex}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
