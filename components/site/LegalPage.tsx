// Legal pages: the approved policy copy, set once in the site's reading
// column under the page title. No tool and no hero band — the contract asks
// for the policy text itself, reachable from the footer.
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections } from "@/components/site/ContentSections";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

export default function LegalPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <article className="ss-legal">
          <h1>{content.h1}</h1>
          <ContentSections sections={content.sections} faq={content.faq} />
        </article>
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}
