"use client";

import { Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import { CommandMenu } from "@/components/command-menu";
import { GitHubIcon } from "@/components/github-icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { NAV_LINKS } from "@/lib/nav-links";

function isActiveLink(pathname: string | undefined, href: string) {
  return pathname === href || pathname?.startsWith(`${href}/`) === true;
}

function NavigationLinks({ pathname }: { pathname?: string }) {
  return NAV_LINKS.map((link) => {
    const isActive = isActiveLink(pathname, link.href);
    return (
      <Button
        key={link.href}
        variant={isActive ? "secondary" : "ghost"}
        nativeButton={false}
        className={isActive ? undefined : "text-muted-foreground"}
        render={
          <Link href={link.href} aria-current={isActive ? "page" : undefined} />
        }
      >
        {link.label}
      </Button>
    );
  });
}

function ActiveNavigationLinks() {
  const pathname = usePathname();
  return <NavigationLinks pathname={pathname} />;
}

function MobileNavigation() {
  const pathname = usePathname();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="md:hidden"
            aria-label="Open menu"
          />
        }
      >
        <Menu />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          {NAV_LINKS.map((link) => (
            <DropdownMenuItem
              key={link.href}
              render={
                <Link
                  href={link.href}
                  aria-current={
                    isActiveLink(pathname, link.href) ? "page" : undefined
                  }
                />
              }
            >
              {link.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Navbar({ currentModel }: { currentModel?: ReactNode }) {
  const [commandOpen, setCommandOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full shrink-0 border-b border-border/60 bg-background/90 backdrop-blur-md">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6 lg:px-8"
      >
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Link
            href="/"
            aria-label="Nudge home"
            className="flex shrink-0 items-center gap-2 text-base font-semibold transition-opacity hover:opacity-80"
          >
            <BrandMark className="size-6 shrink-0" />
            Nudge
          </Link>
          <div className="flex h-6 min-w-0 items-center">{currentModel}</div>
        </div>

        <div className="hidden shrink-0 items-center gap-1 md:flex">
          <Suspense fallback={<NavigationLinks />}>
            <ActiveNavigationLinks />
          </Suspense>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCommandOpen(true)}
            aria-label="Search problems and contests"
            aria-haspopup="dialog"
            className="text-muted-foreground lg:w-48 lg:justify-start lg:gap-2 lg:px-2.5"
          >
            <Search data-icon="inline-start" />
            <span className="hidden lg:inline">Search</span>
            <Kbd className="ml-auto hidden lg:inline-flex">⌘K</Kbd>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            nativeButton={false}
            className="text-muted-foreground"
            render={
              <a
                href="https://github.com/ShrootBuck/nudge"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <GitHubIcon />
            <span className="sr-only">GitHub repository</span>
          </Button>

          <Suspense fallback={null}>
            <MobileNavigation />
          </Suspense>
        </div>
      </nav>
      <CommandMenu open={commandOpen} setOpen={setCommandOpen} />
    </header>
  );
}
