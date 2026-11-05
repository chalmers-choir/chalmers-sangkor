"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { startTransition, Suspense, useState } from "react";
import { Menu, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { navigation } from "@/content/site";

export function SiteHeader() {
  return (
    <Suspense fallback={<SiteHeaderBody pathname="" />}>
      <SiteHeaderPathAware />
    </Suspense>
  );
}

function SiteHeaderPathAware() {
  const pathname = usePathname();
  return <SiteHeaderBody pathname={pathname} />;
}

function SiteHeaderBody({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  function isActive(href: string) {
    return pathname.startsWith(href.replace(/\/$/, ""));
  }
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link
          href="/"
          className="wordmark"
          aria-label="Chalmers Sångkör, startsida"
        >
          <Image
            src="/images/choir-mark.png"
            alt=""
            width={34}
            height={50}
            className="brand-mark"
          />
          <span>
            Chalmers
            <br />
            Sångkör
          </span>
        </Link>
        <nav className="desktop-nav" aria-label="Huvudnavigation">
          {navigation.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={index === 3 ? "nav-join" : ""}
              aria-current={isActive(item.href) ? "page" : undefined}
            >
              {item.label}
              {index === 3 && <ArrowUpRight size={16} aria-hidden="true" />}
            </Link>
          ))}
        </nav>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button
                variant="ghost"
                className="mobile-menu"
                aria-label="Öppna menyn"
              />
            }
          >
            <Menu size={23} />
            <span>Meny</span>
          </SheetTrigger>
          <SheetContent className="mobile-sheet">
            <SheetHeader>
              <SheetTitle>Chalmers Sångkör</SheetTitle>
              <SheetDescription>
                Sång och gemenskap sedan 1870.
              </SheetDescription>
            </SheetHeader>
            <nav aria-label="Mobilnavigation" className="mobile-nav">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onNavigate={() => startTransition(() => setOpen(false))}
                  aria-current={isActive(item.href) ? "page" : undefined}
                >
                  {item.label}
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              ))}
            </nav>
            <div className="mobile-colors" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
