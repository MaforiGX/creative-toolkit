import { useEffect, useMemo, useState } from 'react';
import { Check, Edit3, Heart, Play, Save, X } from 'lucide-react';
import { LazyPreview } from './LazyPreview';
import { getTranslations } from '../core/i18n';
import { formatBytes } from '../core/storage';
import { getPrimaryPresetActionLabel } from '../services/adobeBridge';
import { PRESET_CATEGORIES, type AdobeApp, type Language, type LibraryResource, type ResourceMetadata } from '../core/types';

interface PresetDetailDrawerProps {
  resource: LibraryResource | null;
  allResources: LibraryResource[];
  isFavorite: boolean;
  language: Language;
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  onClose: () => void;
  onSelectPreset: (resource: LibraryResource) => void;
  onApply: (resource: LibraryResource) => Promise<void>;
  onToggleFavorite: (resourceId: string) => void;
  onSaveMetadata: (resourceId: string, metadata: ResourceMetadata) => Promise<void>;
}

export function PresetDetailDrawer({
  resource,
  allResources,
  isFavorite,
  language,
  gifAutoplay,
  gifMaxSizeMb,
  onClose,
  onSelectPreset,
  onApply,
  onToggleFavorite,
  onSaveMetadata,
}: PresetDetailDrawerProps) {
  const t = getTranslations(language);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Other');
  const [application, setApplication] = useState<AdobeApp>('Both');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!resource) return;
    setEditing(false);
    setName(resource.name);
    setAuthor(resource.author ?? '');
    setDescription(resource.description ?? '');
    setCategory(resource.category);
    setApplication(resource.application);
    setTagsText(resource.tags.join(', '));
  }, [resource]);

  useEffect(() => {
    if (!resource) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resource, onClose]);

  const related = useMemo(() => {
    if (!resource) return [];
    return allResources
      .filter((r) => r.type === 'preset' && r.status !== 'missing' && r.id !== resource.id)
      .sort((a, b) => {
        const aSame = a.category === resource.category ? 1 : 0;
        const bSame = b.category === resource.category ? 1 : 0;
        return bSame - aSame;
      })
      .slice(0, 4);
  }, [allResources, resource]);

  if (!resource) return null;

  const primaryAction = getPrimaryPresetActionLabel(resource.format, language);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveMetadata(resource.id, {
        name,
        author: author || undefined,
        description: description || undefined,
        category,
        application,
        tags: tagsText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label={resource.name}>
      <button type="button" onClick={onClose} className="flex-1 cursor-default" aria-label="Close detail backdrop" />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-[#28243B] bg-[#110F1A] shadow-2xl ct-animate-drawer">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#221E33] px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-semibold text-white">{resource.name}</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
              <span>{resource.category}</span>
              <span aria-hidden="true">·</span>
              <span>{resource.application}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">.{resource.format}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-[#1E1A2D] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <LazyPreview
            resource={resource}
            gifAutoplay={gifAutoplay}
            gifMaxSizeMb={gifMaxSizeMb}
            forceActive
            className="aspect-[4/3] w-full rounded-xl border border-[#252137]"
          />

          {/* Primary actions */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onApply(resource)}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-white" aria-hidden="true" />
              <span>{primaryAction}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(resource.id)}
              aria-label={isFavorite ? t.presets.removeFavorite : t.presets.addFavorite}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isFavorite
                  ? 'border-violet-500/60 bg-violet-500/15 text-violet-200'
                  : 'border-[#2E2945] bg-[#181524] text-zinc-200 hover:border-violet-500/40'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-violet-400 text-violet-400' : ''}`} aria-hidden="true" />
              <span>{isFavorite ? (language === 'ru' ? 'В избранном' : 'Saved') : (language === 'ru' ? 'В избранное' : 'Save')}</span>
            </button>
          </div>

          {!resource.hasMetadataFile && !editing && (
            <p className="border-b border-[#221E33] pb-3 text-xs text-zinc-400">
              {t.presets.noMetadata}
            </p>
          )}

          {!editing ? (
            <>
              {resource.description && (
                <p className="text-sm leading-relaxed text-zinc-200">{resource.description}</p>
              )}

              <div>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  {language === 'ru' ? 'Что внутри' : "What's inside"}
                </h3>
                <dl className="divide-y divide-[#201C30] rounded-xl border border-[#221E33] bg-[#0D0B14] px-3.5 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-zinc-400">{t.presets.authorLabel}</dt>
                    <dd className="text-zinc-100">{resource.author ?? '—'}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-zinc-400">{t.presets.categoryLabel}</dt>
                    <dd className="text-zinc-100">{resource.category}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-zinc-400">{t.presets.appLabel}</dt>
                    <dd className="text-zinc-100">{resource.application}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-zinc-400">{t.presets.formatLabel}</dt>
                    <dd className="font-mono text-zinc-100">.{resource.format}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-zinc-400">{t.presets.fileLabel}</dt>
                    <dd className="max-w-[60%] truncate font-mono text-xs text-zinc-200" title={resource.fileName}>
                      {resource.fileName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-zinc-400">{t.presets.sizeLabel}</dt>
                    <dd className="font-mono tabular-nums text-zinc-200">{formatBytes(resource.sizeBytes)}</dd>
                  </div>
                  <div className="py-2.5">
                    <dt className="text-zinc-400">{t.presets.pathLabel}</dt>
                    <dd className="mt-1 break-all font-mono text-[11px] text-zinc-400">{resource.filePath}</dd>
                  </div>
                </dl>
              </div>

              {resource.tags.length > 0 && (
                <p className="text-xs text-zinc-400">
                  {resource.tags.join(' · ')}
                </p>
              )}

              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#2C2740] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-violet-500/40 hover:text-white"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{language === 'ru' ? 'Редактировать JSON метаданные' : 'Edit sidecar JSON metadata'}</span>
              </button>

              {related.length > 0 && (
                <div className="border-t border-[#221E33] pt-4">
                  <h3 className="mb-2.5 text-xs font-medium uppercase tracking-wider text-zinc-500">
                    {language === 'ru' ? 'Похожие из библиотеки' : 'More from your library'}
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {related.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectPreset(item)}
                        className="group overflow-hidden rounded-lg border border-[#242035] bg-[#14111D] text-left transition-colors hover:border-violet-500/45"
                      >
                        <LazyPreview
                          resource={item}
                          gifAutoplay={false}
                          gifMaxSizeMb={gifMaxSizeMb}
                          className="aspect-[16/10] w-full"
                        />
                        <span className="block truncate px-2 py-1.5 text-[11px] font-medium text-zinc-200 group-hover:text-violet-200">
                          {item.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs text-zinc-400" htmlFor="meta-name">{language === 'ru' ? 'Название' : 'Name'}</label>
                <input
                  id="meta-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-zinc-400" htmlFor="meta-author">{t.presets.authorLabel}</label>
                  <input
                    id="meta-author"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400" htmlFor="meta-category">{t.presets.categoryLabel}</label>
                  <select
                    id="meta-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                  >
                    {PRESET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400" htmlFor="meta-app">{t.presets.appLabel}</label>
                <select
                  id="meta-app"
                  value={application}
                  onChange={(e) => setApplication(e.target.value as AdobeApp)}
                  className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                >
                  <option value="After Effects">After Effects</option>
                  <option value="Premiere Pro">Premiere Pro</option>
                  <option value="Both">Both</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400" htmlFor="meta-desc">{language === 'ru' ? 'Описание' : 'Description'}</label>
                <textarea
                  id="meta-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400" htmlFor="meta-tags">{language === 'ru' ? 'Теги (через запятую)' : 'Tags (comma separated)'}</label>
                <input
                  id="meta-tags"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="w-full rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  {saving ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                  <span>{language === 'ru' ? 'Сохранить .json' : 'Save .json'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-lg px-3.5 py-2 text-sm text-zinc-400 hover:text-white"
                >
                  {language === 'ru' ? 'Отмена' : 'Cancel'}
                </button>
              </div>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
