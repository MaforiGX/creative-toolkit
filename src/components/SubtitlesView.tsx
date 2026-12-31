import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Loader2, Plus, StopCircle, Trash2 } from 'lucide-react';
import { getTranslations } from '../core/i18n';
import {
  DEFAULT_SUBTITLE_STYLE,
  exportSrt,
  exportSubtitleJson,
  exportVtt,
  formatSrtTime,
  parseTimecode,
  shiftCueTimestamps,
} from '../core/subtitles';
import {
  cancelWhisperJob,
  fetchWhisperJob,
  fetchWhisperStatus,
  startWhisperJob,
} from '../services/api';
import type {
  AppSettings,
  Language,
  LibraryResource,
  SubtitleCue,
  SubtitleStyle,
  WhisperAvailability,
  WhisperJobState,
  WhisperModel,
} from '../core/types';

interface SubtitlesViewProps {
  language: Language;
  resources: LibraryResource[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SubtitlesView({ language, resources, settings, onUpdateSettings }: SubtitlesViewProps) {
  const t = getTranslations(language);
  const [availability, setAvailability] = useState<WhisperAvailability | null>(null);
  const [job, setJob] = useState<WhisperJobState | null>(null);
  const [mediaPath, setMediaPath] = useState('');
  const [shiftValue, setShiftValue] = useState('0');
  const [style, setStyle] = useState<SubtitleStyle>(DEFAULT_SUBTITLE_STYLE);
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [selectedCueId, setSelectedCueId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioResources = resources.filter((r) => (r.type === 'sfx' || r.type === 'music') && r.status !== 'missing');

  useEffect(() => {
    fetchWhisperStatus().then(setAvailability).catch(() => {});
    fetchWhisperJob().then((state) => {
      setJob(state);
      if (state.cues.length > 0) setCues(state.cues);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!job || job.status !== 'running') return;
    const id = window.setInterval(async () => {
      try {
        const next = await fetchWhisperJob();
        setJob(next);
        if (next.status === 'completed' && next.cues.length > 0) {
          setCues(next.cues);
        }
        if (next.status === 'error' && next.error) {
          setErrorMsg(next.error);
        }
      } catch {
        // ignore transient poll error
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [job]);

  const handleStart = async () => {
    if (!mediaPath.trim()) {
      setErrorMsg(language === 'ru' ? 'Укажите путь к аудио или видеофайлу.' : 'Please specify a media file path.');
      return;
    }
    setErrorMsg(null);
    try {
      const next = await startWhisperJob({
        mediaPath: mediaPath.trim(),
        model: settings.whisperModel,
        language: settings.whisperLanguage,
        device: settings.whisperDevice,
      });
      setJob(next);
      if (next.status === 'error' && next.error) {
        setErrorMsg(next.error);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCancel = async () => {
    const next = await cancelWhisperJob();
    setJob(next);
  };

  const handleAddCue = () => {
    const lastEnd = cues.length > 0 ? Math.max(...cues.map((c) => c.endSec)) : 0;
    const cue: SubtitleCue = {
      id: `cue-${Date.now()}`,
      startSec: Number(lastEnd.toFixed(2)),
      endSec: Number((lastEnd + 2.5).toFixed(2)),
      text: language === 'ru' ? 'Новая строка субтитров' : 'New subtitle line',
    };
    setCues((prev) => [...prev, cue]);
    setSelectedCueId(cue.id);
  };

  const handleShiftAll = () => {
    const delta = Number(shiftValue);
    if (!Number.isFinite(delta) || delta === 0) return;
    setCues((prev) => shiftCueTimestamps(prev, delta));
    setShiftValue('0');
  };

  const previewCue = cues.find((c) => c.id === selectedCueId) ?? cues[0] ?? {
    id: 'preview',
    startSec: 0,
    endSec: 2.5,
    text: language === 'ru' ? 'Пример оформления субтитров' : 'Subtitle style preview line',
  };

  return (
    <div className="space-y-6 ct-animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">{t.subtitles.title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{t.subtitles.subtitle}</p>
      </div>

      {/* Whisper availability banner */}
      <div
        className={`flex flex-col gap-2 rounded-xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between ${
          availability?.installed
            ? 'border-violet-500/35 bg-violet-500/10 text-violet-100'
            : 'border-amber-500/30 bg-amber-500/10 text-amber-100'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {availability?.installed ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          )}
          <div>
            <p className="font-medium">
              {availability?.installed
                ? `${availability.version} · ${availability.gpuAvailable ? `GPU (${availability.gpuBackend.toUpperCase()})` : 'CPU'}`
                : language === 'ru'
                  ? 'Локальный Whisper не обнаружен'
                  : 'Local Whisper not detected'}
            </p>
            <p className="mt-0.5 text-xs opacity-90">{availability?.message ?? '...'}</p>
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Controls & Cue Editor */}
        <div className="space-y-5 xl:col-span-7">
          <div className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="whisper-lang" className="block text-xs text-zinc-400 mb-1">
                  {t.subtitles.language}
                </label>
                <select
                  id="whisper-lang"
                  value={settings.whisperLanguage}
                  onChange={(e) => onUpdateSettings({ whisperLanguage: e.target.value })}
                  className="w-full rounded-lg border border-[#2B2740] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                >
                  <option value="auto">{t.subtitles.autoDetect}</option>
                  <option value="ru">Русский (ru)</option>
                  <option value="en">English (en)</option>
                  <option value="uk">Українська (uk)</option>
                  <option value="de">Deutsch (de)</option>
                  <option value="es">Español (es)</option>
                  <option value="fr">Français (fr)</option>
                </select>
              </div>
              <div>
                <label htmlFor="whisper-model" className="block text-xs text-zinc-400 mb-1">
                  {t.subtitles.model}
                </label>
                <select
                  id="whisper-model"
                  value={settings.whisperModel}
                  onChange={(e) => onUpdateSettings({ whisperModel: e.target.value as WhisperModel })}
                  className="w-full rounded-lg border border-[#2B2740] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                >
                  <option value="tiny">tiny (~75 MB)</option>
                  <option value="base">base (~145 MB)</option>
                  <option value="small">small (~465 MB)</option>
                  <option value="medium">medium (~1.5 GB)</option>
                  <option value="large-v3">large-v3 (~3.1 GB)</option>
                </select>
              </div>
              <div>
                <label htmlFor="whisper-device" className="block text-xs text-zinc-400 mb-1">
                  {t.subtitles.device}
                </label>
                <select
                  id="whisper-device"
                  value={settings.whisperDevice}
                  onChange={(e) => onUpdateSettings({ whisperDevice: e.target.value as AppSettings['whisperDevice'] })}
                  className="w-full rounded-lg border border-[#2B2740] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                >
                  <option value="auto">Auto</option>
                  <option value="cpu">CPU</option>
                  <option value="cuda">CUDA (NVIDIA)</option>
                  <option value="mps">MPS (Apple Silicon)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="whisper-media-path" className="block text-xs text-zinc-400 mb-1">
                {t.subtitles.selectFile}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="whisper-media-path"
                  type="text"
                  value={mediaPath}
                  onChange={(e) => setMediaPath(e.target.value)}
                  placeholder="D:/Projects/interview.mp4"
                  className="flex-1 rounded-lg border border-[#2B2740] bg-[#0B0A10] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
                />
                {audioResources.length > 0 && (
                  <select
                    aria-label="Pick audio from library"
                    onChange={(e) => {
                      if (e.target.value) setMediaPath(e.target.value);
                    }}
                    defaultValue=""
                    className="rounded-lg border border-[#2B2740] bg-[#0B0A10] px-3 py-2 text-xs text-zinc-200 focus:border-violet-500 focus:outline-none sm:max-w-[180px]"
                  >
                    <option value="">{language === 'ru' ? 'Из библиотеки...' : 'From library...'}</option>
                    {audioResources.map((r) => (
                      <option key={r.id} value={r.filePath}>{r.name}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {job?.status === 'running' ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500"
                >
                  <StopCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{t.subtitles.cancel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
                >
                  <span>{t.subtitles.start}</span>
                </button>
              )}

              {job?.status === 'running' && (
                <div className="flex flex-1 items-center gap-2.5 min-w-[180px]">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-400 shrink-0" aria-hidden="true" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#242035]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 to-purple-300 transition-all duration-300"
                      style={{ width: `${job.progress}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs tabular-nums text-zinc-300">{job.progress}%</span>
                </div>
              )}
            </div>

            {errorMsg && (
              <p className="rounded-lg bg-rose-500/10 p-3 text-xs text-rose-200">{errorMsg}</p>
            )}
          </div>

          {/* Cue editor */}
          <div className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-zinc-200">
                {language === 'ru' ? 'Редактор реплик' : 'Cue Editor'} ({cues.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    value={shiftValue}
                    onChange={(e) => setShiftValue(e.target.value)}
                    aria-label={t.subtitles.shiftLabel}
                    className="w-20 rounded-lg border border-[#2B2740] bg-[#0B0A10] px-2 py-1 font-mono text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleShiftAll}
                    className="rounded-lg border border-[#2B2740] px-2.5 py-1 text-xs text-zinc-300 hover:text-white"
                  >
                    {t.subtitles.shiftLabel}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleAddCue}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#201C30] px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600 hover:text-white transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.subtitles.addCue}</span>
                </button>
              </div>
            </div>

            {cues.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">{t.subtitles.emptyCues}</p>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {cues.map((cue) => (
                  <div
                    key={cue.id}
                    onClick={() => setSelectedCueId(cue.id)}
                    className={`rounded-lg border p-3 transition-colors ${
                      selectedCueId === cue.id
                        ? 'border-violet-500/50 bg-[#1A1629]'
                        : 'border-[#231F35] bg-[#0F0D17]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <input
                        type="text"
                        defaultValue={formatSrtTime(cue.startSec)}
                        aria-label="Start timestamp"
                        onBlur={(e) => {
                          const parsed = parseTimecode(e.target.value);
                          if (parsed !== null) {
                            setCues((prev) => prev.map((c) => (c.id === cue.id ? { ...c, startSec: parsed } : c)));
                          }
                        }}
                        className="w-28 rounded border border-[#2B2740] bg-[#14111F] px-2 py-1 font-mono text-[11px] tabular-nums text-zinc-200"
                      />
                      <span className="text-xs text-zinc-500">→</span>
                      <input
                        type="text"
                        defaultValue={formatSrtTime(cue.endSec)}
                        aria-label="End timestamp"
                        onBlur={(e) => {
                          const parsed = parseTimecode(e.target.value);
                          if (parsed !== null) {
                            setCues((prev) => prev.map((c) => (c.id === cue.id ? { ...c, endSec: parsed } : c)));
                          }
                        }}
                        className="w-28 rounded border border-[#2B2740] bg-[#14111F] px-2 py-1 font-mono text-[11px] tabular-nums text-zinc-200"
                      />
                      <button
                        type="button"
                        onClick={() => setCues((prev) => prev.filter((c) => c.id !== cue.id))}
                        aria-label="Delete cue"
                        className="ml-auto rounded p-1 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={cue.text}
                      aria-label="Subtitle text"
                      onChange={(e) =>
                        setCues((prev) => prev.map((c) => (c.id === cue.id ? { ...c, text: e.target.value } : c)))
                      }
                      className="w-full rounded border border-[#2B2740] bg-[#14111F] px-2.5 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Export buttons */}
            <div className="flex flex-wrap items-center gap-2 border-t border-[#221E33] pt-4">
              <button
                type="button"
                disabled={cues.length === 0}
                onClick={() => downloadTextFile('subtitles.srt', exportSrt(cues), 'text/plain;charset=utf-8')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.subtitles.exportSrt}</span>
              </button>
              <button
                type="button"
                disabled={cues.length === 0}
                onClick={() => downloadTextFile('subtitles.vtt', exportVtt(cues), 'text/vtt;charset=utf-8')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E2945] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-violet-500/40 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.subtitles.exportVtt}</span>
              </button>
              <button
                type="button"
                disabled={cues.length === 0}
                onClick={() =>
                  downloadTextFile('subtitles.json', exportSubtitleJson(cues, style, settings.whisperLanguage), 'application/json;charset=utf-8')
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E2945] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-violet-500/40 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.subtitles.exportJson}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Style & Preview stage */}
        <div className="space-y-5 xl:col-span-5">
          <div className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-4">
            <h2 className="text-sm font-medium text-zinc-200">{t.subtitles.previewTitle}</h2>
            <div
              className={`relative flex aspect-video w-full flex-col overflow-hidden rounded-lg border border-[#262238] bg-gradient-to-br from-[#19142B] via-[#0E0C16] to-[#08070C] p-5 ${
                style.position === 'top'
                  ? 'justify-start'
                  : style.position === 'center'
                    ? 'justify-center'
                    : 'justify-end'
              } items-center`}
            >
              <span
                className="max-w-[90%] rounded px-3 py-1.5 text-center leading-snug"
                style={{
                  fontFamily: style.fontFamily,
                  fontSize: `${Math.min(34, Math.max(14, Math.round(style.fontSize * 0.6)))}px`,
                  color: style.textColor,
                  fontWeight: style.bold ? 700 : 500,
                  backgroundColor: `rgba(11, 10, 16, ${style.backgroundOpacity})`,
                  textShadow: style.outline ? '0 1px 4px rgba(0,0,0,0.9)' : 'none',
                }}
              >
                {previewCue.text}
              </span>
            </div>

            <h3 className="pt-2 text-xs font-medium text-zinc-400">{t.subtitles.styleTitle}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1" htmlFor="sub-size">Font size ({style.fontSize}px)</label>
                <input
                  id="sub-size"
                  type="range"
                  min={18}
                  max={64}
                  value={style.fontSize}
                  onChange={(e) => setStyle((s) => ({ ...s, fontSize: Number(e.target.value) }))}
                  className="w-full accent-violet-500"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1" htmlFor="sub-opacity">BG Opacity ({Math.round(style.backgroundOpacity * 100)}%)</label>
                <input
                  id="sub-opacity"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={style.backgroundOpacity}
                  onChange={(e) => setStyle((s) => ({ ...s, backgroundOpacity: Number(e.target.value) }))}
                  className="w-full accent-violet-500"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1" htmlFor="sub-pos">Position</label>
                <select
                  id="sub-pos"
                  value={style.position}
                  onChange={(e) => setStyle((s) => ({ ...s, position: e.target.value as SubtitleStyle['position'] }))}
                  className="w-full rounded-lg border border-[#2B2740] bg-[#0B0A10] px-2.5 py-1.5 text-white"
                >
                  <option value="bottom">Bottom</option>
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1" htmlFor="sub-color">Text color</label>
                <input
                  id="sub-color"
                  type="color"
                  value={style.textColor}
                  onChange={(e) => setStyle((s) => ({ ...s, textColor: e.target.value }))}
                  className="h-8 w-full cursor-pointer rounded border border-[#2B2740] bg-[#0B0A10]"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={style.bold}
                onChange={(e) => setStyle((s) => ({ ...s, bold: e.target.checked }))}
                className="rounded accent-violet-500"
              />
              <span>{language === 'ru' ? 'Жирное начертание' : 'Bold text'}</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
