import Link from "next/link";
import { Suspense } from "react";
import SearchExperience from "@/components/site/SearchExperience";
import { HelpSection, HeroTitle, HeroTitleFallback, TrainsOverview } from "@/components/site/ServerSections";
import { Toran } from "@/components/site/Toran";

export default function Home() {
  return (
    <>
      <header className="hero-pattern relative overflow-hidden">
        <Toran />
        <div className="mx-auto max-w-2xl px-4 pt-16 pb-28 text-center sm:pt-20 sm:pb-32">
          <p className="mb-3 text-sm font-semibold tracking-[0.3em] text-gold-300">॥ शुभ विवाह ॥</p>
          <Suspense fallback={<HeroTitleFallback />}>
            <HeroTitle />
          </Suspense>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-gold-400/60 to-transparent" />
      </header>

      <main className="relative z-10 mx-auto -mt-20 w-full max-w-2xl flex-1 px-4 pb-12">
        <SearchExperience
          idle={
            <Suspense fallback={null}>
              <TrainsOverview />
            </Suspense>
          }
        />
        <Suspense fallback={null}>
          <HelpSection />
        </Suspense>
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        <p>Made with love for our family &amp; friends 🌼</p>
        <Link href="/admin" className="mt-1 inline-block text-muted/70 hover:text-maroon-700">
          Organiser login
        </Link>
      </footer>
    </>
  );
}
