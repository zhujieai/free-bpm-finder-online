// The home page: the BPM & key finder is the whole first screen. The approved
// first screen (the comp) is the h1 and the tool — nothing sits above the
// tool; the intro lands directly under it. The page's sections follow in the
// approved order, and the page ends back at the tool.
import { Closing, HeroTool } from "@/components/Layout";
import BpmFinderTool from "@/components/native/BpmFinderTool";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections } from "@/components/site/ContentSections";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

export default function HomePage({ route, content, config }: {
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
          <BpmFinderTool t={t} />
        </HeroTool>
        <ContentSections sections={content.sections} faq={content.faq} />
        <Closing
          id="closing"
          title={t.homeClosingTitle}
          line={t.homeClosingLine}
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
