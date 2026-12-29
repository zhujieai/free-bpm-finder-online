// Tap Tempo page: the pad is the whole first screen (hero tool), the copy
// answers how and when to tap below it, and the page ends back at the pad
// with the tool's own verb.
import { Closing, HeroTool } from "@/components/Layout";
import TapTempoTool from "@/components/native/TapTempoTool";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections } from "@/components/site/ContentSections";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

export default function TapTempoPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const t = uiStringsFor((config as { language?: string }).language ?? "en");
  const cta = content.ctas?.[0];
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <HeroTool title={content.h1} intro={content.heroText}>
          <TapTempoTool t={t} />
        </HeroTool>
        <ContentSections sections={content.sections} faq={content.faq} />
        <Closing
          id="closing"
          title={t.tapClosingTitle}
          line={t.tapClosingLine}
          action={
            <a className="ss-primary" href="#tool">
              {cta?.label ?? t.closingAction}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}
