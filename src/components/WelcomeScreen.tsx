import { ArrowRight, Check } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { getTranslations } from '../core/i18n';
import type { Language } from '../core/types';

interface WelcomeScreenProps {
  language: Language;
  onGetStarted: () => void;
  onToggleLanguage: () => void;
}

export function WelcomeScreen({ language, onGetStarted, onToggleLanguage }: WelcomeScreenProps) {
  const t = getTranslations(language);

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#0B0A10] px-6 py-12 text-[#F1EFFA]">
      {/* Restrained violet ambient backdrop */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/3 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #7C3AED 0%, rgba(124, 58, 237, 0) 70%)' }}
        aria-hidden="true"
      />

      <div className="absolute right-6 top-6">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="rounded-lg border border-[#28243B] bg-[#13111C] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-violet-500/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 whitespace-nowrap"
        >
          {language === 'ru' ? 'EN' : 'RU'}
        </button>
      </div>

      <main className="relative z-10 flex w-full max-w-xl flex-col items-center text-center ct-animate-fade-up">
        <BrandLogo size={76} animated className="mb-8" />

        <h1 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          {t.appName}
        </h1>

        <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-300">
          {t.welcome.subtitle}
        </p>

        <ul className="mt-8 w-full max-w-md space-y-2.5 text-left text-sm text-zinc-300 border-y border-[#231F35] py-5">
          {t.welcome.points.map((point) => (
            <li key={point} className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onGetStarted}
          className="group mt-8 inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-violet-500 px-8 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:from-violet-500 hover:to-purple-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0A10] whitespace-nowrap"
        >
          <span>{t.getStarted}</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </button>

        <p className="mt-5 text-xs text-zinc-500">
          {t.welcome.offlineNote}
        </p>
      </main>
    </div>
  );
}
