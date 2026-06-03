import Link from "next/link";
import { SignInButton } from "./SignInButton";
import { ThemeToggle } from "./ThemeToggle";

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-10 w-full border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="font-semibold tracking-tight text-foreground hover:text-foreground"
        >
          Litmus
        </Link>
        <div className="flex items-center gap-4">
          <Link
            href="/how-it-works"
            className="text-sm text-muted transition-colors hover:text-foreground"
          >
            How it works
          </Link>
          <ThemeToggle />
          <SignInButton variant="secondary" size="sm">
            Sign in
          </SignInButton>
        </div>
      </div>
    </header>
  );
}
