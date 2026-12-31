import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  Captions,
  FolderOpen,
  Heart,
  History,
  Home,
  Layers,
  Menu,
  Music2,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { WelcomeScreen } from './components/WelcomeScreen';
import { LibrarySetupWizard } from './components/LibrarySetupWizard';
import { HomeView } from './components/HomeView';
import { PresetsView } from './components/PresetsView';
import { AudioView } from './components/AudioView';
import { SubtitlesView } from './components/SubtitlesView';
import { FavoritesView, RecentView } from './components/FavoritesRecentView';
import { LibraryView } from './components/LibraryView';
import { SearchView } from './components/SearchView';
import { SettingsView } from './components/SettingsView';
import { PresetDetailDrawer } from './components/PresetDetailDrawer';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { getTranslations } from './core/i18n';
import {
  addLibraryFolder,
  clearPreviewCache,
  clearRecent,
  connectDemoLibrary,
  fetchLibraryState,
  recordRecent,
  removeLibraryFolder,
  resetSettings,
  saveResourceMetadata,
  toggleFavorite,
  toggleLibraryFolder,
  triggerLibraryScan,
  updateSettings,
} from './services/api';
import { applyPresetToHost, getAdobeHostContext, importAudioToHost, type HostContextInfo } from './services/adobeBridge';
import { previewManager } from './services/previewManager';
import type {
  AppSettings,
  FolderRole,
  LibraryResource,
  LibraryStatePayload,
  NavSection,
  ResourceMetadata,
} from './core/types';

interface ToastState {
  message: string;
  tone: 'info' | 'success' | 'warning';
}

export default function App() {
  const [state, setState] = useState<LibraryStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<LibraryResource | null>(null);
  const [searchSeed, setSearchSeed] = useState('');
  const [hostInfo, setHostInfo] = useState<HostContextInfo | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<LibraryResource | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const loadState = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await fetchLibraryState();
      // Support ?autostart=1 to bypass Welcome Screen cleanly during testing
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && !data.settings.onboardingCompleted) {
        const updated = await updateSettings({ onboardingCompleted: true });
        data.settings = updated.settings;
      }
      setState(data);
      previewManager.setLimitMb(data.settings.previewCacheLimitMb);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
    getAdobeHostContext().then(setHostInfo).catch(() => {});
  }, [loadState]);

  useEffect(() => {
    if (!state) return;
    document.documentElement.lang = state.settings.language;
    document.documentElement.classList.toggle('reduce-motion', !state.settings.animationsEnabled);
    previewManager.setLimitMb(state.settings.previewCacheLimitMb);
  }, [state?.settings.language, state?.settings.animationsEnabled, state?.settings.previewCacheLimitMb, state]);

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const res = await updateSettings(patch);
    setState((prev) => (prev ? { ...prev, settings: res.settings } : prev));
  };

  const handleAddFolder = async (folderPath: string, role: FolderRole) => {
    const next = await addLibraryFolder({ path: folderPath, role });
    setState(next);
  };

  const handleConnectDemo = async () => {
    const next = await connectDemoLibrary();
    setState(next);
    showToast(
      next.settings.language === 'ru'
        ? `Демо-библиотека подключена: ${next.resources.length} ресурсов.`
        : `Demo library connected: ${next.resources.length} assets indexed.`,
      'success'
    );
  };

  const handleRemoveFolder = async (id: string) => {
    const next = await removeLibraryFolder(id);
    setState(next);
  };

  const handleToggleFolder = async (id: string, enabled: boolean) => {
    const next = await toggleLibraryFolder(id, enabled);
    setState(next);
  };

  const handleScan = async (folderId?: string) => {
    const next = await triggerLibraryScan(folderId);
    setState(next);
    showToast(
      next.settings.language === 'ru'
        ? `Сканирование завершено: +${next.scan.added}, обновлено ${next.scan.updated}, перемещено ${next.scan.moved}.`
        : `Scan complete: +${next.scan.added} added, ${next.scan.updated} updated, ${next.scan.moved} moved.`,
      'info'
    );
  };

  const handleToggleFavorite = async (resourceId: string) => {
    const res = await toggleFavorite(resourceId);
    setState((prev) => (prev ? { ...prev, favorites: res.favorites } : prev));
  };

  const handleRecordRecent = async (resourceId: string, action: 'applied' | 'imported' | 'played') => {
    const res = await recordRecent({
      resourceId,
      action,
      host: hostInfo?.host ?? 'standalone',
    });
    setState((prev) => (prev ? { ...prev, recent: res.recent } : prev));
  };

  const handleClearRecent = async () => {
    const res = await clearRecent();
    setState((prev) => (prev ? { ...prev, recent: res.recent } : prev));
  };

  const handleApplyPreset = async (resource: LibraryResource) => {
    const lang = state?.settings.language ?? 'ru';
    const result = await applyPresetToHost(resource, lang);
    await handleRecordRecent(resource.id, 'applied');
    showToast(result.message, result.ok ? 'success' : 'warning');
  };

  const handleImportAudio = async (resource: LibraryResource, addToTimeline: boolean) => {
    const lang = state?.settings.language ?? 'ru';
    const result = await importAudioToHost(resource, addToTimeline, lang);
    await handleRecordRecent(resource.id, 'imported');
    showToast(result.message, result.ok ? 'success' : 'warning');
  };

  const handleSaveMetadata = async (resourceId: string, metadata: ResourceMetadata) => {
    const next = await saveResourceMetadata(resourceId, metadata);
    setState(next);
    const updated = next.resources.find((r) => r.id === resourceId) ?? null;
    if (updated) setSelectedPreset(updated);
    showToast(
      next.settings.language === 'ru' ? 'Метаданные сохранены в sidecar .json.' : 'Metadata saved to sidecar .json.',
      'success'
    );
  };

  const handleTogglePlay = async (resource: LibraryResource) => {
    const el = audioRef.current;
    if (!el || !resource.audioUrl) return;

    if (currentTrack?.id === resource.id) {
      if (isPlaying) {
        el.pause();
        setIsPlaying(false);
      } else {
        await el.play().catch(() => {});
        setIsPlaying(true);
      }
      return;
    }

    setCurrentTrack(resource);
    setCurrentTime(0);
    setDuration(resource.durationSec ?? 0);
    el.src = resource.audioUrl;
    el.load();
    try {
      await el.play();
      setIsPlaying(true);
      handleRecordRecent(resource.id, 'played');
    } catch {
      setIsPlaying(false);
    }
  };

  const handleCloseAudio = () => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    setCurrentTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0A10] text-zinc-300">
        <div className="flex flex-col items-center gap-4">
          <BrandLogo size={52} animated />
          <p className="text-sm text-zinc-400">Creative Toolkit</p>
        </div>
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0A10] p-6 text-center text-zinc-200">
        <div className="max-w-md space-y-3 rounded-xl border border-rose-500/30 bg-[#14111D] p-6">
          <h1 className="font-display text-lg font-semibold text-white">Creative Toolkit</h1>
          <p className="text-sm text-rose-200">{loadError || 'Unable to load local library state.'}</p>
          <button
            type="button"
            onClick={loadState}
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const t = getTranslations(state.settings.language);

  if (!state.settings.onboardingCompleted) {
    if (wizardOpen) {
      return (
        <LibrarySetupWizard
          language={state.settings.language}
          folders={state.folders}
          scan={state.scan}
          demoRootPath={state.demoRootPath}
          onAddFolder={handleAddFolder}
          onRemoveFolder={handleRemoveFolder}
          onConnectDemo={handleConnectDemo}
          onStartScan={() => handleScan()}
          onComplete={async () => {
            await handleUpdateSettings({ onboardingCompleted: true });
            setWizardOpen(false);
            setActiveSection('home');
          }}
        />
      );
    }
    return (
      <WelcomeScreen
        language={state.settings.language}
        onGetStarted={() => setWizardOpen(true)}
        onToggleLanguage={() =>
          handleUpdateSettings({ language: state.settings.language === 'ru' ? 'en' : 'ru' })
        }
      />
    );
  }

  const navItems: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'presets', label: t.nav.presets, icon: Layers },
    { id: 'sfx', label: t.nav.sfx, icon: AudioWaveform },
    { id: 'music', label: t.nav.music, icon: Music2 },
    { id: 'subtitles', label: t.nav.subtitles, icon: Captions },
    { id: 'favorites', label: t.nav.favorites, icon: Heart },
    { id: 'recent', label: t.nav.recent, icon: History },
    { id: 'library', label: t.nav.library, icon: FolderOpen },
    { id: 'search', label: t.nav.search, icon: Search },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#0B0A10] text-[#F1EFFA]">
      {/* Hidden shared HTML5 audio element */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => setIsPlaying(false)}
        preload="none"
      />

      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#1F1B2E] bg-[#0F0D16] md:flex">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[#1D192B]">
          <BrandLogo size={32} />
          <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap">
            {t.appName}
          </span>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-violet-600/18 text-violet-100 ring-1 ring-violet-500/35'
                    : 'text-zinc-400 hover:bg-[#191626] hover:text-zinc-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-violet-300' : 'text-zinc-500'}`} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile / narrow Adobe panel drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-black/65" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <aside className="flex h-full w-64 flex-col border-r border-[#242035] bg-[#0F0D16] p-4">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={28} />
                <span className="font-display text-sm font-semibold text-white">{t.appName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-violet-600/20 text-violet-100' : 'text-zinc-400 hover:bg-[#1A1727] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
          <button type="button" className="flex-1" onClick={() => setMobileNavOpen(false)} aria-label="Close menu backdrop" />
        </div>
      )}

      {/* Main viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact mobile / narrow panel header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#1F1B2E] bg-[#0B0A10]/90 px-4 py-3 backdrop-blur-md md:hidden">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-lg p-1.5 text-zinc-300 hover:bg-[#1A1727]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="font-display text-sm font-semibold text-white whitespace-nowrap">{t.appName}</span>
          <button
            type="button"
            onClick={() => handleNavigate('search')}
            aria-label="Search Everything"
            className="rounded-lg p-1.5 text-zinc-300 hover:bg-[#1A1727]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <main className={`flex-1 px-4 py-6 sm:px-7 lg:px-9 ${currentTrack ? 'pb-24' : 'pb-10'}`}>
          <div className="mx-auto w-full max-w-6xl">
            {activeSection === 'home' && (
              <HomeView
                language={state.settings.language}
                resources={state.resources}
                favorites={state.favorites}
                recent={state.recent}
                gifAutoplay={state.settings.gifAutoplay}
                gifMaxSizeMb={state.settings.gifMaxSizeMb}
                onNavigate={handleNavigate}
                onQuickSearch={(q) => {
                  setSearchSeed(q);
                  setActiveSection('search');
                }}
                onSelectPreset={setSelectedPreset}
                onPlayAudio={handleTogglePlay}
              />
            )}

            {activeSection === 'presets' && (
              <PresetsView
                language={state.settings.language}
                resources={state.resources}
                favorites={state.favorites}
                recent={state.recent}
                gifAutoplay={state.settings.gifAutoplay}
                gifMaxSizeMb={state.settings.gifMaxSizeMb}
                onSelectPreset={setSelectedPreset}
                onToggleFavorite={handleToggleFavorite}
              />
            )}

            {activeSection === 'sfx' && (
              <AudioView
                mode="sfx"
                language={state.settings.language}
                resources={state.resources}
                favorites={state.favorites}
                playingId={currentTrack?.id ?? null}
                isPlaying={isPlaying}
                onTogglePlay={handleTogglePlay}
                onToggleFavorite={handleToggleFavorite}
                onImport={handleImportAudio}
              />
            )}

            {activeSection === 'music' && (
              <AudioView
                mode="music"
                language={state.settings.language}
                resources={state.resources}
                favorites={state.favorites}
                playingId={currentTrack?.id ?? null}
                isPlaying={isPlaying}
                onTogglePlay={handleTogglePlay}
                onToggleFavorite={handleToggleFavorite}
                onImport={handleImportAudio}
              />
            )}

            {activeSection === 'subtitles' && (
              <SubtitlesView
                language={state.settings.language}
                resources={state.resources}
                settings={state.settings}
                onUpdateSettings={handleUpdateSettings}
              />
            )}

            {activeSection === 'favorites' && (
              <FavoritesView
                language={state.settings.language}
                resources={state.resources}
                favorites={state.favorites}
                gifAutoplay={state.settings.gifAutoplay}
                gifMaxSizeMb={state.settings.gifMaxSizeMb}
                playingId={currentTrack?.id ?? null}
                isPlaying={isPlaying}
                onSelectPreset={setSelectedPreset}
                onTogglePlay={handleTogglePlay}
                onToggleFavorite={handleToggleFavorite}
              />
            )}

            {activeSection === 'recent' && (
              <RecentView
                language={state.settings.language}
                resources={state.resources}
                recent={state.recent}
                gifAutoplay={state.settings.gifAutoplay}
                gifMaxSizeMb={state.settings.gifMaxSizeMb}
                onSelectPreset={setSelectedPreset}
                onTogglePlay={handleTogglePlay}
                onClearRecent={handleClearRecent}
              />
            )}

            {activeSection === 'library' && (
              <LibraryView
                language={state.settings.language}
                folders={state.folders}
                resources={state.resources}
                scan={state.scan}
                demoRootPath={state.demoRootPath}
                onAddFolder={handleAddFolder}
                onConnectDemo={handleConnectDemo}
                onToggleFolder={handleToggleFolder}
                onRemoveFolder={handleRemoveFolder}
                onScan={handleScan}
              />
            )}

            {activeSection === 'search' && (
              <SearchView
                language={state.settings.language}
                resources={state.resources}
                initialQuery={searchSeed}
                gifAutoplay={state.settings.gifAutoplay}
                gifMaxSizeMb={state.settings.gifMaxSizeMb}
                onSelectPreset={setSelectedPreset}
                onTogglePlay={handleTogglePlay}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsView
                language={state.settings.language}
                settings={state.settings}
                cacheSizeBytes={state.cacheSizeBytes}
                hostInfo={hostInfo}
                onUpdateSettings={handleUpdateSettings}
                onClearCache={async () => {
                  previewManager.clear();
                  const res = await clearPreviewCache();
                  setState((prev) => (prev ? { ...prev, cacheSizeBytes: res.cacheSizeBytes } : prev));
                  showToast(state.settings.language === 'ru' ? 'Кэш превью очищен.' : 'Preview cache cleared.', 'success');
                }}
                onRescan={() => handleScan()}
                onResetWelcome={async () => {
                  const res = await updateSettings({ onboardingCompleted: false });
                  setState((prev) => (prev ? { ...prev, settings: res.settings } : prev));
                  setWizardOpen(false);
                }}
                onResetSettings={async () => {
                  const res = await resetSettings(false);
                  setState((prev) => (prev ? { ...prev, settings: res.settings } : prev));
                  showToast(state.settings.language === 'ru' ? 'Настройки сброшены.' : 'Settings reset.', 'info');
                }}
                onOpenLibrary={() => handleNavigate('library')}
              />
            )}
          </div>
        </main>
      </div>

      {/* Preset detail drawer */}
      <PresetDetailDrawer
        resource={selectedPreset}
        isFavorite={selectedPreset ? state.favorites.includes(selectedPreset.id) : false}
        language={state.settings.language}
        gifAutoplay={state.settings.gifAutoplay}
        gifMaxSizeMb={state.settings.gifMaxSizeMb}
        onClose={() => setSelectedPreset(null)}
        onApply={handleApplyPreset}
        onToggleFavorite={handleToggleFavorite}
        onSaveMetadata={handleSaveMetadata}
      />

      {/* Active audio transport */}
      <AudioPlayerBar
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        onTogglePlay={() => currentTrack && handleTogglePlay(currentTrack)}
        onSeek={(time) => {
          if (audioRef.current) {
            audioRef.current.currentTime = time;
            setCurrentTime(time);
          }
        }}
        onClose={handleCloseAudio}
      />

      {/* Transient host action feedback toast */}
      {toast && (
        <div
          role="status"
          className={`fixed left-4 md:left-[16rem] z-50 max-w-sm rounded-xl border px-4 py-3 text-xs leading-relaxed shadow-xl ct-animate-scale-in ${
            currentTrack ? 'bottom-20' : 'bottom-5'
          } ${
            toast.tone === 'warning'
              ? 'border-amber-500/40 bg-[#1F1814] text-amber-100'
              : toast.tone === 'success'
                ? 'border-violet-500/45 bg-[#171324] text-violet-100'
                : 'border-[#2E2945] bg-[#151220] text-zinc-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
