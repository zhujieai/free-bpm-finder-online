"use client";

// The site's chrome: the header and footer every page renders. The header
// keeps the brand's beat mark left and the nav links grouped next (the kit
// folds them into one drawer when they would not fit); the site launches
// free-first, so no sign-in or checkout lives on the right. The footer
// carries the approved link groups and the site's own note. aria-current
// comes from usePathname, with an optional currentPath prop so prerendered
// HTML carries it too.
import { usePathname } from "next/navigation";
import { Brand, Footer, Header } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const t = uiStringsFor((config as { language?: string }).language ?? "en");
  const nav: { label: string; href: string }[] = config.nav ?? [];
  const named = config as { brandName?: string; name?: string };
  const brandName = named.brandName ?? named.name ?? "Free BPM Finder Online";
  const current = currentPath ?? pathname ?? "";
  return (
    <>
      <a className="ss-skip" href="#main">
        {t.skipToContent}
      </a>
      <Header
        brand={<Brand name={brandName} logo={config.brandLogo ?? undefined} href="/" />}
        links={nav.map((item) => (
          <a
            key={item.href}
            href={item.href}
            aria-current={current === item.href ? "page" : undefined}
          >
            {item.label}
          </a>
        ))}
        menuLabel={t.menuOpen}
      />
    </>
  );
}

export function SiteFooter({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const groups = config.footerGroups ?? [];
  const current = currentPath ?? pathname ?? "";
  return (
    <Footer
      smallprint={
        <>
          {config.footerNote ? <p className="ss-footer-note">{config.footerNote}</p> : null}
          <p>© {new Date().getFullYear()} Free BPM Finder Online</p>
          <p>
            <a href="https://shipsite.ai">Built with ShipSite</a>
          </p>
        </>
      }
    >
      {groups.map((group) => (
        <nav key={group.title} className="ss-footer-group" aria-label={group.title}>
          <p className="ss-footer-title">{group.title}</p>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  aria-current={current === link.href ? "page" : undefined}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </Footer>
  );
}
