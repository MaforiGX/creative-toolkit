import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates valid 16-bit PCM mono WAV buffers so the bundled demo library
 * provides real, playable SFX and music previews with zero external network calls.
 */
function buildWavBuffer(sampleRate: number, durationSec: number, generator: (t: number, d: number) => number): Buffer {
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  buffer.writeUInt16LE(2, 32); // Block align
  buffer.writeUInt16LE(16, 34); // Bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const raw = generator(t, durationSec);
    const clamped = Math.max(-1, Math.min(1, raw));
    buffer.writeInt16LE(Math.round(clamped * 30000), 44 + i * 2);
  }
  return buffer;
}

function writeIfMissing(filePath: string, content: string | Buffer): void {
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
  }
}

export function ensureDemoLibrary(demoRoot: string): void {
  const presetsDir = path.join(demoRoot, 'presets');
  const sfxDir = path.join(demoRoot, 'sfx');
  const musicDir = path.join(demoRoot, 'music');

  if (fs.existsSync(path.join(demoRoot, '.seeded-v1'))) {
    return;
  }

  fs.mkdirSync(presetsDir, { recursive: true });
  fs.mkdirSync(sfxDir, { recursive: true });
  fs.mkdirSync(musicDir, { recursive: true });

  // Copy generated preview images from src/assets/images into demo-library/presets when present
  const imageAssets = [
    { prefix: 'preset_shake_preview_', target: 'smooth_shake_preview.jpg' },
    { prefix: 'preset_text_preview_', target: 'kinetic_title_preview.jpg' },
    { prefix: 'preset_transition_preview_', target: 'prism_wipe_preview.jpg' },
    { prefix: 'preset_color_preview_', target: 'indigo_film_lut_preview.jpg' },
    { prefix: 'preset_glitch_preview_', target: 'crt_scanline_glitch_preview.jpg' },
    { prefix: 'preset_cinematic_preview_', target: 'anamorphic_blue_hour_preview.jpg' },
  ];

  const assetsDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
  const availableAssets = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

  for (const mapping of imageAssets) {
    const found = availableAssets.find((name) => name.startsWith(mapping.prefix) && /\.(jpg|jpeg|png|webp)$/i.test(name));
    if (found) {
      const dest = path.join(presetsDir, mapping.target);
      if (!fs.existsSync(dest)) {
        fs.copyFileSync(path.join(assetsDir, found), dest);
      }
    }
  }

  // Presets (mix of rich metadata JSON and honest bare files without metadata)
  const presets = [
    {
      dir: 'Shakes',
      file: 'Smooth_Camera_Shake.ffx',
      meta: {
        name: 'Smooth Camera Shake',
        author: 'Creative Toolkit Studio',
        description: 'Плавная органичная тряска камеры с контроллерами амплитуды и частоты для динамичных склеек.',
        category: 'Shakes',
        application: 'After Effects',
        format: 'ffx',
        preview: '../smooth_shake_preview.jpg',
        tags: ['camera', 'shake', 'handheld', 'impact'],
      },
    },
    {
      dir: 'Text',
      file: 'Kinetic_Split_Title.mogrt',
      meta: {
        name: 'Kinetic Split Title',
        author: 'Creative Toolkit Studio',
        description: 'Минималистичный титр с раздвижным появлением и редактируемым трекингом.',
        category: 'Text',
        application: 'Both',
        format: 'mogrt',
        preview: '../kinetic_title_preview.jpg',
        tags: ['title', 'typography', 'minimal', 'text'],
      },
    },
    {
      dir: 'Transitions',
      file: 'Optical_Prism_Wipe.prfpset',
      meta: {
        name: 'Optical Prism Wipe',
        author: 'Elena Morozova',
        description: 'Световой призматический переход для Premiere Pro с мягкой хроматической каймой.',
        category: 'Transitions',
        application: 'Premiere Pro',
        format: 'prfpset',
        preview: '../prism_wipe_preview.jpg',
        tags: ['transition', 'prism', 'light leak', 'wipe'],
      },
    },
    {
      dir: 'LUTs',
      file: 'Indigo_Arch_2383.cube',
      meta: {
        name: 'Indigo Arch 2383',
        author: 'Color Lab',
        description: 'Контрастный плёночный LUT с глубокими холодными тенями и чистыми нейтральными светами.',
        category: 'LUTs',
        application: 'Both',
        format: 'cube',
        preview: '../indigo_film_lut_preview.jpg',
        tags: ['lut', 'film', 'kodak', 'grade'],
      },
    },
    {
      dir: 'Glitch & Distortion',
      file: 'CRT_Scanline_Drift.ffx',
      meta: {
        name: 'CRT Scanline Drift',
        author: 'Dmitry Volkov',
        description: 'Сдержанное аналоговое смещение строк и мягкий RGB-сдвиг для заставок и клипов.',
        category: 'Glitch & Distortion',
        application: 'After Effects',
        format: 'ffx',
        preview: '../crt_scanline_glitch_preview.jpg',
        tags: ['glitch', 'crt', 'scanline', 'analog'],
      },
    },
    {
      dir: 'Cinematic',
      file: 'Anamorphic_Blue_Hour.cube',
      meta: {
        name: 'Anamorphic Blue Hour',
        author: 'Color Lab',
        description: 'Кинематографичный баланс синих сумерек с мягким свечением источников света.',
        category: 'Cinematic',
        application: 'Both',
        format: 'cube',
        preview: '../anamorphic_blue_hour_preview.jpg',
        tags: ['cinematic', 'anamorphic', 'night', 'blue'],
      },
    },
    {
      dir: 'Zoom & Blur',
      file: 'Radial_Whip_Zoom.ffx',
      meta: null, // Intentionally no sidecar JSON to verify honest fallback UI
    },
    {
      dir: 'Motion Graphics',
      file: 'Lower_Third_Slate.mogrt',
      meta: null,
    },
  ];

  for (const preset of presets) {
    const filePath = path.join(presetsDir, preset.dir, preset.file);
    const placeholderBody =
      preset.file.endsWith('.cube')
        ? 'TITLE "Creative Toolkit Demo LUT"\nLUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n'
        : `Creative Toolkit sample descriptor for ${preset.file}\n`;
    writeIfMissing(filePath, placeholderBody);
    if (preset.meta) {
      const jsonPath = filePath.replace(/\.[^.]+$/, '.json');
      writeIfMissing(jsonPath, JSON.stringify(preset.meta, null, 2));
    }
  }

  // Real playable SFX WAV files
  const sr = 22050;
  writeIfMissing(
    path.join(sfxDir, 'Deep_Air_Whoosh.wav'),
    buildWavBuffer(sr, 1.35, (t, d) => {
      const env = Math.sin((t / d) * Math.PI) ** 1.8;
      const noise = (Math.sin(t * 971) + Math.sin(t * 1733) + Math.sin(t * 3191) * 0.6) / 2.6;
      const sweep = Math.sin(2 * Math.PI * (90 + 280 * Math.sin((t / d) * Math.PI)) * t);
      return (noise * 0.55 + sweep * 0.45) * env * 0.65;
    })
  );
  writeIfMissing(
    path.join(sfxDir, 'Deep_Air_Whoosh.json'),
    JSON.stringify({ name: 'Deep Air Whoosh', author: 'Foley Desk', category: 'Whoosh', tags: ['whoosh', 'transition', 'air'] }, null, 2)
  );

  writeIfMissing(
    path.join(sfxDir, 'Sub_Bass_Impact.wav'),
    buildWavBuffer(sr, 1.8, (t) => {
      const freq = 42 + 95 * Math.exp(-t * 9);
      const env = Math.exp(-t * 2.6);
      return Math.sin(2 * Math.PI * freq * t) * env * 0.85;
    })
  );
  writeIfMissing(
    path.join(sfxDir, 'Sub_Bass_Impact.json'),
    JSON.stringify({ name: 'Sub Bass Impact', author: 'Foley Desk', category: 'Impact', tags: ['hit', 'boom', 'sub', 'trailer'] }, null, 2)
  );

  writeIfMissing(
    path.join(sfxDir, 'UI_Soft_Click.wav'),
    buildWavBuffer(sr, 0.22, (t) => {
      const env = Math.exp(-t * 38);
      return (Math.sin(2 * Math.PI * 1120 * t) * 0.7 + Math.sin(2 * Math.PI * 2240 * t) * 0.3) * env * 0.75;
    })
  );

  writeIfMissing(
    path.join(sfxDir, 'Tension_Riser_Build.wav'),
    buildWavBuffer(sr, 2.8, (t, d) => {
      const prog = t / d;
      const freq = 110 * Math.pow(6, prog);
      const env = Math.pow(prog, 1.9) * (t > d - 0.12 ? (d - t) / 0.12 : 1);
      return (Math.sin(2 * Math.PI * freq * t) * 0.55 + Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.25) * env * 0.7;
    })
  );

  // Real playable Music WAV loops
  writeIfMissing(
    path.join(musicDir, 'Midnight_Obsidian_Pulse.wav'),
    buildWavBuffer(sr, 6.0, (t) => {
      const beat = (t * 2) % 1;
      const kick = Math.sin(2 * Math.PI * (48 + 70 * Math.exp(-beat * 18)) * beat) * Math.exp(-beat * 6) * 0.5;
      const chordIdx = Math.floor(t / 1.5) % 4;
      const roots = [110, 98, 87.31, 103.83];
      const f = roots[chordIdx];
      const pad =
        (Math.sin(2 * Math.PI * f * t) +
          Math.sin(2 * Math.PI * f * 1.5 * t) * 0.6 +
          Math.sin(2 * Math.PI * f * 1.89 * t) * 0.4) *
        0.16;
      const arp = Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-((t * 4) % 1) * 9) * 0.14;
      const fade = Math.min(1, t * 4, (6 - t) * 4);
      return (kick + pad + arp) * fade;
    })
  );
  writeIfMissing(
    path.join(musicDir, 'Midnight_Obsidian_Pulse.json'),
    JSON.stringify(
      {
        name: 'Midnight Obsidian Pulse',
        author: 'N. Sokolov',
        genre: 'Electronic',
        bpm: 120,
        description: 'Сдержанный электронный луп для динамичного монтажа и презентаций.',
        tags: ['electronic', 'pulse', 'dark', 'loop'],
      },
      null,
      2
    )
  );

  writeIfMissing(
    path.join(musicDir, 'Violet_Horizon_Ambient.wav'),
    buildWavBuffer(sr, 6.0, (t) => {
      const slow = 0.75 + 0.25 * Math.sin(2 * Math.PI * 0.25 * t);
      const tone =
        Math.sin(2 * Math.PI * 130.81 * t) * 0.25 +
        Math.sin(2 * Math.PI * 196.0 * t) * 0.18 +
        Math.sin(2 * Math.PI * 246.94 * t) * 0.15 +
        Math.sin(2 * Math.PI * 329.63 * t) * 0.1;
      const fade = Math.min(1, t * 1.5, (6 - t) * 1.5);
      return tone * slow * fade;
    })
  );
  writeIfMissing(
    path.join(musicDir, 'Violet_Horizon_Ambient.json'),
    JSON.stringify(
      {
        name: 'Violet Horizon Ambient',
        author: 'Aura Tape',
        genre: 'Ambient',
        bpm: 78,
        tags: ['ambient', 'calm', 'cinematic', 'pad'],
      },
      null,
      2
    )
  );

  fs.writeFileSync(path.join(demoRoot, '.seeded-v1'), new Date().toISOString());
}
