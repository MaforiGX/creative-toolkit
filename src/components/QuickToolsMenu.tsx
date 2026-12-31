import { useEffect, useRef, useState } from 'react';
import { Box, Crosshair, Layers, SlidersHorizontal, Square, Wrench } from 'lucide-react';
import type { QuickAeToolId } from '../services/adobeBridge';
import type { Language } from '../core/types';

interface QuickToolsMenuProps {
  language: Language;
  onRunTool: (toolId: QuickAeToolId) => void;
}

const TOOL_ITEMS: Array<{
  id: QuickAeToolId;
  icon: typeof Box;
  ru: string;
  en: string;
  hintRu: string;
  hintEn: string;
}> = [
  { id: 'null', icon: Box, ru: 'Null-слой', en: 'Null Layer', hintRu: 'Создать пустой контроллер', hintEn: 'Add empty controller' },
  { id: 'adjustment', icon: SlidersHorizontal, ru: 'Adjustment', en: 'Adjustment Layer', hintRu: 'Корректирующий слой сверху', hintEn: 'Add adjustment layer on top' },
  { id: 'solid', icon: Square, ru: 'Solid-слой', en: 'Solid Layer', hintRu: 'Заливка по размеру comp', hintEn: 'Dark solid matching comp' },
  { id: 'center-anchor', icon: Crosshair, ru: 'Центр якоря', en: 'Center Anchor', hintRu: 'По центру без сдвига слоя', hintEn: 'Center without moving layer' },
  { id: 'precompose', icon: Layers, ru: 'Pre-compose', en: 'Pre-compose', hintRu: 'Обернуть выделенные слои', hintEn: 'Wrap selected layers' },
];

export function QuickToolsMenu({ language, onRunTool }: QuickToolsMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={language === 'ru' ? 'Быстрые инструменты After Effects' : 'Quick After Effects tools'}
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors whitespace-nowrap ${
          open
            ? 'border-violet-500/60 bg-violet-500/15 text-violet-100'
            : 'border-[#272338] bg-[#14121D] text-zinc-300 hover:border-violet-500/40 hover:text-white'
        }`}
      >
        <Wrench className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
        <span className="hidden lg:inline">{language === 'ru' ? 'Tools' : 'Tools'}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-[60] mt-2 w-64 overflow-hidden rounded-xl border border-[#342D52] bg-[#14111E] p-1.5 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85)]"
        >
          <p className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            {language === 'ru' ? 'Инструменты AE' : 'AE Quick Tools'}
          </p>
          {TOOL_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  onRunTool(item.id);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[#1F1B2F]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#201C30] text-violet-300">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-white">
                    {language === 'ru' ? item.ru : item.en}
                  </span>
                  <span className="block truncate text-[11px] text-zinc-400">
                    {language === 'ru' ? item.hintRu : item.hintEn}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
