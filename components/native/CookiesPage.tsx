import LegalPage from "@/components/site/LegalPage";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

export default function CookiesPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  return <LegalPage route={route} content={content} config={config} />;
}
