import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  Captions,
  FolderOpen,
  Heart,
  History,
  Home,
  Layers,
  Music2,
  Search,
  Settings,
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
import { QuickToolsMenu } from './components/QuickToolsMenu';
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
import {
  applyPresetToHost,
  getAdobeHostContext,
  importAudioToHost,
  runQuickAeTool,
  type HostContextInfo,
  type QuickAeToolId,
} from './services/adobeBridge';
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveSection('search');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  const handleRunQuickTool = async (toolId: QuickAeToolId) => {
    const lang = state?.settings.language ?? 'ru';
    const result = await runQuickAeTool(toolId, lang);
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

  const topTabs: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'presets', label: t.nav.presets, icon: Layers },
    { id: 'sfx', label: t.nav.sfx, icon: AudioWaveform },
    { id: 'music', label: t.nav.music, icon: Music2 },
    { id: 'subtitles', label: languageLabel(state.settings.language, 'Субтитры', 'Subtitles'), icon: Captions },
    { id: 'favorites', label: languageLabel(state.settings.language, 'Избранное', 'Favorites'), icon: Heart },
    { id: 'recent', label: languageLabel(state.settings.language, 'Недавние', 'Recent'), icon: History },
    { id: 'library', label: languageLabel(state.settings.language, 'Папки', 'Library'), icon: FolderOpen },
  ];

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0A10] text-[#F1EFFA]">
      {/* Hidden shared HTML5 audio element */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => setIsPlaying(false)}
        preload="none"
      />

      {/* Unified compact top navigation bar (fits ALL 8 tabs even inside a medium AE panel) */}
      <header className="sticky top-0 z-30 border-b border-[#1F1B2E] bg-[#0D0B14]/95 backdrop-blur-md">
        <div className="mx-auto flex h-11 w-full max-w-[1600px] items-center gap-1.5 px-2.5 sm:gap-2 sm:px-4">
          {/* Brand button */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex shrink-0 items-center gap-2 rounded-lg pr-0.5 transition-opacity hover:opacity-90"
            title={t.appName}
          >
            <BrandLogo size={24} />
            <span className="hidden font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap xl:inline">
              {t.appName}
            </span>
          </button>

          {/* Adaptive single-row tabs: icon+label for active & wide, icon+tooltip for inactive on medium/narrow */}
          <nav
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto py-1"
            aria-label="Main navigation"
          >
            {topTabs.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-violet-600/20 px-2.5 text-violet-100 ring-1 ring-violet-500/40'
                      : 'w-8 px-0 text-zinc-400 hover:bg-[#191626] hover:text-zinc-100 lg:w-auto lg:px-2.5'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-violet-300' : 'text-zinc-400'}`} aria-hidden="true" />
                  <span className={active ? 'inline' : 'hidden lg:inline'}>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right compact utility actions */}
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => handleNavigate('search')}
              title={state.settings.language === 'ru' ? 'Поиск по всей библиотеке (Ctrl+K)' : 'Search Everything (Ctrl+K)'}
              aria-label="Search Everything"
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs transition-colors ${
                activeSection === 'search'
                  ? 'border-violet-500/60 bg-violet-500/15 text-violet-100'
                  : 'border-[#272338] bg-[#14121D] text-zinc-300 hover:border-violet-500/40 hover:text-white'
              }`}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden font-mono text-[10px] text-zinc-500 xl:inline">Ctrl+K</span>
            </button>

            <QuickToolsMenu language={state.settings.language} onRunTool={handleRunQuickTool} />

            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              title={t.nav.settings}
              aria-label={t.nav.settings}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                activeSection === 'settings'
                  ? 'border-violet-500/60 bg-violet-500/15 text-violet-200'
                  : 'border-[#272338] bg-[#14121D] text-zinc-400 hover:border-violet-500/40 hover:text-white'
              }`}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main full-width viewport */}
      <main className={`flex-1 px-3 py-3.5 sm:px-5 sm:py-4 lg:px-6 ${currentTrack ? 'pb-24' : 'pb-8'}`}>
        <div className="mx-auto w-full max-w-[1600px]">
          {activeSection === 'home' && (
            <HomeView
              language={state.settings.language}
              resources={state.resources}
              favorites={state.favorites}
              recent={state.recent}
              gifAutoplay={state.settings.gifAutoplay}
              gifMaxSizeMb={state.settings.gifMaxSizeMb}
              playingId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              onNavigate={handleNavigate}
              onQuickSearch={(q) => {
                setSearchSeed(q);
                setActiveSection('search');
              }}
              onSelectPreset={setSelectedPreset}
              onApplyPreset={handleApplyPreset}
              onToggleFavorite={handleToggleFavorite}
              onPlayAudio={handleTogglePlay}
              onImportAudio={handleImportAudio}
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
              onApplyPreset={handleApplyPreset}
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

      {/* Preset detail drawer */}
      <PresetDetailDrawer
        resource={selectedPreset}
        allResources={state.resources}
        isFavorite={selectedPreset ? state.favorites.includes(selectedPreset.id) : false}
        language={state.settings.language}
        gifAutoplay={state.settings.gifAutoplay}
        gifMaxSizeMb={state.settings.gifMaxSizeMb}
        onClose={() => setSelectedPreset(null)}
        onSelectPreset={setSelectedPreset}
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
          className={`fixed left-4 z-50 max-w-sm rounded-xl border px-4 py-3 text-xs leading-relaxed shadow-xl ct-animate-scale-in ${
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

function languageLabel(lang: 'ru' | 'en', ru: string, en: string): string {
  return lang === 'ru' ? ru : en;
}
