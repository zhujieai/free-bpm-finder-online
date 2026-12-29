// Contact page: the form is where the eye lands — address, message, send,
// and a status line that says whether the message was stored. The approved
// copy below answers what to write and how soon a reply comes.
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContactForm } from "@/components/site/ContactForm";
import { ContentSections } from "@/components/site/ContentSections";
import { mdInline } from "@/components/site/md";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

export default function ContactPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const t = uiStringsFor((config as { language?: string }).language ?? "en");
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <div className="ss-page-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <div className="ss-lede">{mdInline(content.heroText)}</div> : null}
        </div>
        <ContactForm t={t} />
        <p className="ss-contact-try">{mdInline(t.contactTryTool)}</p>
        <ContentSections sections={content.sections} faq={content.faq} />
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}
