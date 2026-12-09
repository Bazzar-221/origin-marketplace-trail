import type { ReactNode } from "react";

export function PageShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  children?: ReactNode;
}) {
  return (
    <div className="container-page py-8 lg:py-12">
      <header className="max-w-3xl">
        {eyebrow && (
          <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">{eyebrow}</p>
        )}
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3 text-base text-muted-foreground">{intro}</p>}
      </header>
      <div className="mt-8">{children}</div>
    </div>
  );
}

export function DemoNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-gold/50 bg-gold-soft px-3 py-2 text-sm text-foreground">
      <span className="font-semibold">Demo: </span>
      {children}
    </p>
  );
}
