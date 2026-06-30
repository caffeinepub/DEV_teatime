import type * as React from "react";

function BrandMark() {
  return (
    <span className="relative inline-flex items-center gap-2.5">
      <span className="relative flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-soft">
        {/* Teacup glyph */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-5"
          aria-hidden="true"
        >
          <path
            d="M4 9h13v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M17 10h2.5a2.5 2.5 0 0 1 0 5H17"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* steam */}
          <path
            d="M9 3.5c-.8.8-.8 1.7 0 2.5.8.8.8 1.7 0 2.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="animate-steam-rise"
            opacity="0.7"
          />
          <path
            d="M13 3.5c-.8.8-.8 1.7 0 2.5.8.8.8 1.7 0 2.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="animate-steam-rise"
            opacity="0.7"
            style={{ animationDelay: "0.6s" }}
          />
        </svg>
      </span>
      <span className="font-display text-2xl font-semibold tracking-tight text-foreground">
        TeaTime!
      </span>
    </span>
  );
}

interface LayoutProps {
  /** Right-aligned slot for the primary call-to-action (Tea time button). */
  action?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * App shell: elevated card header with brand + CTA, cream content area,
 * and a muted footer with the caffeine.ai credit.
 */
export function Layout({ action, children }: LayoutProps) {
  const year = new Date().getFullYear();
  const creditHref = `https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(
    typeof window !== "undefined" ? window.location.hostname : "teatime",
  )}`;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 shadow-subtle backdrop-blur supports-[backdrop-filter]:bg-card/75">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <BrandMark />
          {action ? <div className="flex items-center">{action}</div> : null}
        </div>
      </header>

      <main className="flex-1 bg-background">
        <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
          {children}
        </div>
      </main>

      <footer className="border-t border-border bg-muted/40">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-2 px-5 py-6 text-sm text-muted-foreground sm:flex-row sm:px-8">
          <p>
            &copy; {year}. Built with love using{" "}
            <a
              href={creditHref}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground underline-offset-4 transition-smooth hover:underline"
            >
              caffeine.ai
            </a>
          </p>
          <p className="font-body">A warm cup, just a click away.</p>
        </div>
      </footer>
    </div>
  );
}

export default Layout;
