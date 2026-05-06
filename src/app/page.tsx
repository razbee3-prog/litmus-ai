import { MarketingHeader } from "@/components/MarketingHeader";
import { ButtonLink } from "@/components/Button";

export default function Home() {
  return (
    <>
      <MarketingHeader />
      <main className="flex flex-1 items-center justify-center px-6">
        <div className="flex max-w-2xl flex-col items-center text-center">
          <h1 className="text-balance text-5xl font-semibold tracking-tight text-foreground sm:text-6xl">
            Real voices, synthetically scaled.
          </h1>
          <p className="mt-6 max-w-xl text-balance text-lg leading-relaxed text-muted">
            Concept and usability testing with personas grounded in real Reddit
            and X posts.
          </p>
          <ButtonLink href="/dashboard" variant="primary" className="mt-10 h-11 px-6 text-[15px]">
            Run a Litmus test
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
