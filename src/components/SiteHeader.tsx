"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, startTransition, useState } from "react";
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

function NavLink({
  href,
  children,
  className,
  onNavigate,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <Suspense
      fallback={
        <Link href={href} className={className} onNavigate={onNavigate}>
          {children}
        </Link>
      }
    >
      <ActiveLink href={href} className={className} onNavigate={onNavigate}>
        {children}
      </ActiveLink>
    </Suspense>
  );
}

function ActiveLink({
  href,
  children,
  className,
  onNavigate,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <Link
      href={href}
      className={className}
      onNavigate={onNavigate}
      aria-current={
        pathname.startsWith(href.replace(/\/$/, "")) ? "page" : undefined
      }
    >
      {children}
    </Link>
  );
}

/** `badge` comes from the server, which knows the environment. */
export function SiteHeader({ badge }: { badge: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="flex items-center gap-2">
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
          {badge}
        </div>
        <nav className="desktop-nav" aria-label="Huvudnavigation">
          {navigation.map((item, index) => (
            <NavLink
              key={item.href}
              href={item.href}
              className={index === 3 ? "nav-join" : ""}
            >
              {item.label}
              {index === 3 && <ArrowUpRight size={16} aria-hidden="true" />}
            </NavLink>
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
                <NavLink
                  key={item.href}
                  href={item.href}
                  onNavigate={() => startTransition(() => setOpen(false))}
                >
                  {item.label}
                  <ArrowUpRight aria-hidden="true" />
                </NavLink>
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
