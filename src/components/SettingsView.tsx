import { RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { getTranslations } from '../core/i18n';
import { formatBytes, formatRelativeDate } from '../core/storage';
import type { HostContextInfo } from '../services/adobeBridge';
import type { AppSettings, Language, WhisperModel } from '../core/types';

interface SettingsViewProps {
  language: Language;
  settings: AppSettings;
  cacheSizeBytes: number;
  hostInfo: HostContextInfo | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onClearCache: () => Promise<void>;
  onRescan: () => Promise<void>;
  onResetWelcome: () => Promise<void>;
  onResetSettings: () => Promise<void>;
  onOpenLibrary: () => void;
}

export function SettingsView({
  language,
  settings,
  cacheSizeBytes,
  hostInfo,
  onUpdateSettings,
  onClearCache,
  onRescan,
  onResetWelcome,
  onResetSettings,
  onOpenLibrary,
}: SettingsViewProps) {
  const t = getTranslations(language);

  return (
    <div className="max-w-3xl space-y-6 ct-animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">{t.settings.title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{t.settings.subtitle}</p>
      </div>

      {/* Interface & Animations */}
      <section className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <label htmlFor="set-lang" className="text-sm font-medium text-zinc-100">
              {t.settings.languageLabel}
            </label>
          </div>
          <select
            id="set-lang"
            value={settings.language}
            onChange={(e) => onUpdateSettings({ language: e.target.value as Language })}
            className="rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
          >
            <option value="ru">Русский</option>
            <option value="en">English</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#201C30] pt-4">
          <span className="text-sm font-medium text-zinc-100">{t.settings.animationsLabel}</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.animationsEnabled}
            onClick={() => onUpdateSettings({ animationsEnabled: !settings.animationsEnabled })}
            className={`relative h-6 w-11 rounded-full transition-colors ${
              settings.animationsEnabled ? 'bg-violet-600' : 'bg-[#2A263E]'
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                settings.animationsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* GIF preview & cache */}
      <section className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-zinc-100">{t.settings.gifAutoplayLabel}</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.gifAutoplay}
            onClick={() => onUpdateSettings({ gifAutoplay: !settings.gifAutoplay })}
            className={`relative h-6 w-11 rounded-full transition-colors ${
              settings.gifAutoplay ? 'bg-violet-600' : 'bg-[#2A263E]'
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                settings.gifAutoplay ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[#201C30] pt-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-gif-max" className="block text-xs text-zinc-400 mb-1">
              {t.settings.gifMaxSizeLabel}
            </label>
            <input
              id="set-gif-max"
              type="number"
              min={1}
              max={100}
              value={settings.gifMaxSizeMb}
              onChange={(e) => onUpdateSettings({ gifMaxSizeMb: Number(e.target.value) || 12 })}
              className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="set-cache-max" className="block text-xs text-zinc-400 mb-1">
              {t.settings.cacheLimitLabel}
            </label>
            <input
              id="set-cache-max"
              type="number"
              min={16}
              max={2048}
              value={settings.previewCacheLimitMb}
              onChange={(e) => onUpdateSettings({ previewCacheLimitMb: Number(e.target.value) || 128 })}
              className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 font-mono text-sm text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#201C30] pt-4 text-xs text-zinc-400">
          <span className="font-mono tabular-nums">
            {language === 'ru' ? 'Размер кэша на диске' : 'Disk cache size'}: {formatBytes(cacheSizeBytes)}
          </span>
          <button
            type="button"
            onClick={onClearCache}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E2945] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-violet-500/40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.settings.clearCache}</span>
          </button>
        </div>
      </section>

      {/* Whisper defaults */}
      <section className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-4">
        <h2 className="text-sm font-medium text-zinc-100">{t.settings.whisperSection}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-whisper-model" className="block text-xs text-zinc-400 mb-1">
              {t.subtitles.model}
            </label>
            <select
              id="set-whisper-model"
              value={settings.whisperModel}
              onChange={(e) => onUpdateSettings({ whisperModel: e.target.value as WhisperModel })}
              className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white"
            >
              <option value="tiny">tiny</option>
              <option value="base">base</option>
              <option value="small">small</option>
              <option value="medium">medium</option>
              <option value="large-v3">large-v3</option>
            </select>
          </div>
          <div>
            <label htmlFor="set-whisper-dev" className="block text-xs text-zinc-400 mb-1">
              {t.subtitles.device}
            </label>
            <select
              id="set-whisper-dev"
              value={settings.whisperDevice}
              onChange={(e) => onUpdateSettings({ whisperDevice: e.target.value as AppSettings['whisperDevice'] })}
              className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white"
            >
              <option value="auto">Auto</option>
              <option value="cpu">CPU</option>
              <option value="cuda">CUDA</option>
              <option value="mps">MPS</option>
            </select>
          </div>
        </div>
      </section>

      {/* Library & Reset */}
      <section className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-medium text-zinc-100">{t.nav.library}</p>
            <p className="text-xs text-zinc-400">
              {language === 'ru' ? 'Последнее сканирование' : 'Last scan'}: {formatRelativeDate(settings.lastScanAt, language)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenLibrary}
              className="rounded-lg border border-[#2E2945] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-violet-500/40"
            >
              {language === 'ru' ? 'Управление папками' : 'Manage folders'}
            </button>
            <button
              type="button"
              onClick={onRescan}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.settings.rescanLibrary}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-[#201C30] pt-4">
          <button
            type="button"
            onClick={onResetWelcome}
            className="rounded-lg border border-[#2E2945] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-violet-500/40"
          >
            {t.settings.resetWelcome}
          </button>
          <button
            type="button"
            onClick={onResetSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.settings.resetSettings}</span>
          </button>
        </div>

        <div className="border-t border-[#201C30] pt-4 text-xs text-zinc-400 flex flex-wrap items-center justify-between gap-2 font-mono">
          <span>Creative Toolkit v1.0.0</span>
          <span>
            {hostInfo ? `${hostInfo.appName} (${hostInfo.isLiveCep ? 'Live CEP' : 'Standalone'})` : 'Standalone'}
          </span>
        </div>
      </section>
    </div>
  );
}
