import type { LibraryResource } from '../core/types';

export type AdobeHostKind = 'after-effects' | 'premiere-pro' | 'standalone';

export interface HostContextInfo {
  host: AdobeHostKind;
  appName: string;
  appVersion: string;
  isLiveCep: boolean;
  activeTargetName: string | null;
  selectionCount: number;
}

export interface HostActionResult {
  ok: boolean;
  mode: 'live-cep' | 'standalone';
  code: string;
  message: string;
}

declare global {
  interface Window {
    __adobe_cep__?: {
      evalScript: (script: string, callback?: (result: string) => void) => void;
      getHostEnvironment: () => string;
      getSystemPath: (pathType: string) => string;
    };
  }
}

function escapeExtendScriptString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '');
}

let cachedIframeBridge: boolean | null = null;
let bridgeCounter = 0;

function hasDirectCep(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__adobe_cep__);
}

function sendBridgeRequest(payload: { type: 'ping' | 'evalScript'; script?: string }, timeoutMs = 4000): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || window.parent === window) {
      resolve(null);
      return;
    }
    const id = `ct-cep-${++bridgeCounter}-${Date.now()}`;
    const timer = window.setTimeout(() => {
      window.removeEventListener('message', onMessage);
      resolve(null);
    }, timeoutMs);

    function onMessage(event: MessageEvent) {
      const data = event.data;
      if (!data || data.channel !== 'creative-toolkit-cep' || data.id !== id) return;
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      resolve(typeof data.result === 'string' ? data.result : null);
    }

    window.addEventListener('message', onMessage);
    window.parent.postMessage({ channel: 'creative-toolkit-cep', id, ...payload }, '*');
  });
}

async function detectIframeCepBridge(): Promise<boolean> {
  if (cachedIframeBridge !== null) return cachedIframeBridge;
  if (typeof window === 'undefined' || window.parent === window) {
    cachedIframeBridge = false;
    return false;
  }
  const raw = await sendBridgeRequest({ type: 'ping' }, 900);
  try {
    const parsed = raw ? (JSON.parse(raw) as { ok?: boolean; available?: boolean }) : null;
    cachedIframeBridge = Boolean(parsed?.ok && parsed?.available);
  } catch {
    cachedIframeBridge = false;
  }
  return cachedIframeBridge;
}

function evalHostScript<T = Record<string, unknown>>(script: string): Promise<T | null> {
  if (hasDirectCep()) {
    return new Promise((resolve) => {
      window.__adobe_cep__!.evalScript(script, (raw) => {
        try {
          resolve(JSON.parse(raw) as T);
        } catch {
          resolve(null);
        }
      });
    });
  }
  return sendBridgeRequest({ type: 'evalScript', script }).then((raw) => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  });
}

export function isRunningInAdobeCep(): boolean {
  return hasDirectCep() || cachedIframeBridge === true;
}

export async function getAdobeHostContext(): Promise<HostContextInfo> {
  const liveCep = hasDirectCep() || (await detectIframeCepBridge());
  if (!liveCep) {
    return {
      host: 'standalone',
      appName: 'Standalone Browser Preview',
      appVersion: 'CEP Ready',
      isLiveCep: false,
      activeTargetName: null,
      selectionCount: 0,
    };
  }

  const info = await evalHostScript<{ ok: boolean; host: AdobeHostKind; appName: string; appVersion: string }>(
    'ctGetHostInfo()'
  );
  if (!info || !info.ok) {
    return {
      host: 'standalone',
      appName: 'CEP Host (unavailable)',
      appVersion: 'unknown',
      isLiveCep: true,
      activeTargetName: null,
      selectionCount: 0,
    };
  }

  if (info.host === 'after-effects') {
    const ctx = await evalHostScript<{ ok: boolean; compName: string | null; selectedLayerCount: number }>(
      'ctAEGetContext()'
    );
    return {
      host: 'after-effects',
      appName: info.appName,
      appVersion: info.appVersion,
      isLiveCep: true,
      activeTargetName: ctx?.compName ?? null,
      selectionCount: ctx?.selectedLayerCount ?? 0,
    };
  }

  if (info.host === 'premiere-pro') {
    const ctx = await evalHostScript<{ ok: boolean; sequenceName: string | null; selectedClipCount: number }>(
      'ctPProGetContext()'
    );
    return {
      host: 'premiere-pro',
      appName: info.appName,
      appVersion: info.appVersion,
      isLiveCep: true,
      activeTargetName: ctx?.sequenceName ?? null,
      selectionCount: ctx?.selectedClipCount ?? 0,
    };
  }

  return {
    host: 'standalone',
    appName: info.appName,
    appVersion: info.appVersion,
    isLiveCep: true,
    activeTargetName: null,
    selectionCount: 0,
  };
}

export async function applyPresetToHost(resource: LibraryResource, lang: 'ru' | 'en'): Promise<HostActionResult> {
  const safePath = escapeExtendScriptString(resource.filePath);

  if (isRunningInAdobeCep()) {
    const ctx = await getAdobeHostContext();
    if (ctx.host === 'after-effects') {
      if (resource.format === 'aep' || resource.format === 'aet') {
        const res = await evalHostScript<{ ok: boolean; code?: string; message?: string; itemName?: string }>(
          `ctAEImportProject("${safePath}")`
        );
        if (res?.ok) {
          return {
            ok: true,
            mode: 'live-cep',
            code: 'AE_IMPORTED',
            message:
              lang === 'ru'
                ? `Шаблон «${res.itemName ?? resource.name}» импортирован в проект After Effects.`
                : `Template "${res.itemName ?? resource.name}" imported into After Effects project.`,
          };
        }
        return {
          ok: false,
          mode: 'live-cep',
          code: res?.code ?? 'AE_IMPORT_ERROR',
          message: res?.message ?? (lang === 'ru' ? 'Не удалось импортировать проект в After Effects.' : 'Failed to import template in After Effects.'),
        };
      }

      const res = await evalHostScript<{ ok: boolean; code?: string; message?: string; compName?: string; appliedCount?: number }>(
        `ctAEApplyPreset("${safePath}")`
      );
      if (res?.ok) {
        return {
          ok: true,
          mode: 'live-cep',
          code: 'AE_APPLIED',
          message:
            lang === 'ru'
              ? `Пресет применён к ${res.appliedCount ?? 1} слою(ям) в композиции «${res.compName}».`
              : `Preset applied to ${res.appliedCount ?? 1} layer(s) in "${res.compName}".`,
        };
      }
      return {
        ok: false,
        mode: 'live-cep',
        code: res?.code ?? 'AE_ERROR',
        message: res?.message ?? (lang === 'ru' ? 'Не удалось применить пресет в After Effects.' : 'Failed to apply preset in After Effects.'),
      };
    }

    if (ctx.host === 'premiere-pro') {
      const res = await evalHostScript<{ ok: boolean; code?: string; message?: string; sequenceName?: string }>(
        `ctPProApplyResource("${safePath}")`
      );
      if (res?.ok) {
        return {
          ok: true,
          mode: 'live-cep',
          code: 'PPRO_APPLIED',
          message:
            lang === 'ru'
              ? `MOGRT добавлен на таймлайн в «${res.sequenceName}».`
              : `MOGRT inserted into sequence "${res.sequenceName}".`,
        };
      }
      return {
        ok: false,
        mode: 'live-cep',
        code: res?.code ?? 'PPRO_LIMIT',
        message:
          res?.message ??
          (lang === 'ru'
            ? 'Premiere Pro ExtendScript не поддерживает прямое применение .prfpset. Используйте ручной импорт в панель Effects.'
            : 'Premiere Pro ExtendScript does not expose direct .prfpset clip application.'),
      };
    }
  }

  // Standalone mode: honest reporting (does not pretend Adobe host executed ExtendScript)
  if (resource.format === 'prfpset') {
    return {
      ok: false,
      mode: 'standalone',
      code: 'PRF_DOM_LIMITATION',
      message:
        lang === 'ru'
          ? 'В браузерном режиме нет живого подключения к Adobe. Кроме того, ExtendScript DOM Premiere Pro не поддерживает прямое применение .prfpset — импортируйте файл в Effects вручную (подробно в README.md).'
          : 'No live Adobe host detected. Note: Premiere Pro ExtendScript DOM does not support direct .prfpset clip application — import manually via the Effects panel (see README.md).',
    };
  }

  return {
    ok: true,
    mode: 'standalone',
    code: 'STANDALONE_RECORDED',
    message:
      lang === 'ru'
        ? `Запуск вне Adobe host: «${resource.name}» (.${resource.format}) записан в Recent. Внутри After Effects/Premiere Pro будет вызван реальный адаптер CEP.`
        : `Standalone mode: "${resource.name}" (.${resource.format}) logged to Recent. Inside After Effects/Premiere Pro the real CEP adapter runs.`,
  };
}

export async function importAudioToHost(
  resource: LibraryResource,
  addToTimeline: boolean,
  lang: 'ru' | 'en'
): Promise<HostActionResult> {
  const safePath = escapeExtendScriptString(resource.filePath);

  if (isRunningInAdobeCep()) {
    const ctx = await getAdobeHostContext();
    if (ctx.host === 'after-effects') {
      const res = await evalHostScript<{ ok: boolean; code?: string; message?: string; addedToComp?: boolean; compName?: string }>(
        `ctAEImportAudio("${safePath}", ${addToTimeline ? 'true' : 'false'})`
      );
      if (res?.ok) {
        return {
          ok: true,
          mode: 'live-cep',
          code: 'AE_AUDIO_OK',
          message: res.addedToComp
            ? lang === 'ru'
              ? `Аудио добавлено в проект и композицию «${res.compName}».`
              : `Audio imported and added to "${res.compName}".`
            : lang === 'ru'
              ? 'Аудио импортировано в проект After Effects.'
              : 'Audio imported into After Effects project.',
        };
      }
      return {
        ok: false,
        mode: 'live-cep',
        code: res?.code ?? 'AE_AUDIO_ERROR',
        message: res?.message ?? (lang === 'ru' ? 'Ошибка импорта аудио.' : 'Audio import failed.'),
      };
    }

    if (ctx.host === 'premiere-pro') {
      const res = await evalHostScript<{ ok: boolean; code?: string; message?: string; addedToTimeline?: boolean; sequenceName?: string }>(
        `ctPProImportAudio("${safePath}", ${addToTimeline ? 'true' : 'false'})`
      );
      if (res?.ok) {
        return {
          ok: true,
          mode: 'live-cep',
          code: 'PPRO_AUDIO_OK',
          message: res.addedToTimeline
            ? lang === 'ru'
              ? `Аудио добавлено на таймлайн в «${res.sequenceName}».`
              : `Audio placed on timeline in "${res.sequenceName}".`
            : lang === 'ru'
              ? 'Аудио импортировано в проект Premiere Pro.'
              : 'Audio imported into Premiere Pro project.',
        };
      }
      return {
        ok: false,
        mode: 'live-cep',
        code: res?.code ?? 'PPRO_AUDIO_ERROR',
        message: res?.message ?? (lang === 'ru' ? 'Ошибка импорта аудио.' : 'Audio import failed.'),
      };
    }
  }

  return {
    ok: true,
    mode: 'standalone',
    code: 'STANDALONE_AUDIO_LOGGED',
    message:
      lang === 'ru'
        ? `Вне Adobe CEP: действие «${addToTimeline ? 'На таймлайн' : 'В проект'}» для «${resource.name}» сохранено в Recent. При запуске внутри Premiere Pro / After Effects выполняется импорт через ExtendScript.`
        : `Standalone mode: "${addToTimeline ? 'To Timeline' : 'To Project'}" for "${resource.name}" logged to Recent. Inside Adobe CEP it calls ExtendScript directly.`,
  };
}

export type QuickAeToolId = 'null' | 'adjustment' | 'solid' | 'precompose' | 'center-anchor';

export function getPrimaryPresetActionLabel(format: string, lang: 'ru' | 'en'): string {
  const f = format.toLowerCase();
  if (f === 'aep' || f === 'aet') {
    return lang === 'ru' ? 'Импорт проекта' : 'Import Project';
  }
  if (f === 'mogrt') {
    return lang === 'ru' ? 'На таймлайн' : 'Add to Timeline';
  }
  if (f === 'prfpset') {
    return lang === 'ru' ? 'Инструкция' : 'Manual Import';
  }
  return lang === 'ru' ? 'Применить' : 'Apply';
}

export async function runQuickAeTool(toolId: QuickAeToolId, lang: 'ru' | 'en'): Promise<HostActionResult> {
  const labels: Record<QuickAeToolId, { ru: string; en: string }> = {
    null: { ru: 'Null-слой', en: 'Null layer' },
    adjustment: { ru: 'Adjustment-слой', en: 'Adjustment layer' },
    solid: { ru: 'Solid-слой', en: 'Solid layer' },
    precompose: { ru: 'Pre-compose', en: 'Pre-compose' },
    'center-anchor': { ru: 'Центр якоря', en: 'Center anchor' },
  };

  if (isRunningInAdobeCep()) {
    const ctx = await getAdobeHostContext();
    if (ctx.host !== 'after-effects') {
      return {
        ok: false,
        mode: 'live-cep',
        code: 'AE_ONLY_TOOL',
        message:
          lang === 'ru'
            ? 'Быстрые инструменты слоёв доступны только внутри Adobe After Effects.'
            : 'Quick layer tools are available inside Adobe After Effects only.',
      };
    }

    const res = await evalHostScript<{ ok: boolean; code?: string; message?: string; count?: number; compName?: string }>(
      `ctAEQuickTool("${toolId}")`
    );
    if (res?.ok) {
      return {
        ok: true,
        mode: 'live-cep',
        code: 'AE_TOOL_OK',
        message:
          lang === 'ru'
            ? `Готово: ${labels[toolId].ru}${res.compName ? ` в «${res.compName}»` : ''}.`
            : `Done: ${labels[toolId].en}${res.compName ? ` in "${res.compName}"` : ''}.`,
      };
    }
    return {
      ok: false,
      mode: 'live-cep',
      code: res?.code ?? 'AE_TOOL_ERROR',
      message: res?.message ?? (lang === 'ru' ? 'Не удалось выполнить действие в After Effects.' : 'Could not run tool in After Effects.'),
    };
  }

  return {
    ok: true,
    mode: 'standalone',
    code: 'STANDALONE_TOOL',
    message:
      lang === 'ru'
        ? `Инструмент «${labels[toolId].ru}» работает напрямую внутри After Effects через ExtendScript.`
        : `"${labels[toolId].en}" runs directly inside After Effects via ExtendScript.`,
  };
}

