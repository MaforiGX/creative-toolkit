import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SubtitleCue, WhisperAvailability, WhisperJobState, WhisperModel } from '../src/core/types';

function probeCommand(cmd: string, args: string[], timeoutMs = 4000): Promise<{ ok: boolean; stdout: string }> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs }, (err, stdout, stderr) => {
      if (err) {
        resolve({ ok: false, stdout: '' });
        return;
      }
      resolve({ ok: true, stdout: (stdout || stderr || '').trim() });
    });
  });
}

function parseSrtToCues(srtText: string): SubtitleCue[] {
  const blocks = srtText.replace(/\r/g, '').trim().split(/\n\n+/);
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const match = /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/.exec(lines[timeLineIdx]);
    if (!match) continue;
    const startSec = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
    const endSec = Number(match[5]) * 3600 + Number(match[6]) * 60 + Number(match[7]) + Number(match[8]) / 1000;
    const text = lines.slice(timeLineIdx + 1).join(' ').trim();
    if (!text) continue;
    cues.push({
      id: `cue-${i + 1}`,
      startSec: Number(startSec.toFixed(3)),
      endSec: Number(endSec.toFixed(3)),
      text,
    });
  }
  return cues;
}

class WhisperRunner {
  private activeProcess: ChildProcess | null = null;
  private job: WhisperJobState = {
    id: null,
    status: 'idle',
    progress: 0,
    stage: 'idle',
    fileName: null,
    model: 'small',
    language: 'auto',
    device: 'auto',
    detectedLanguage: null,
    cues: [],
    error: null,
    startedAt: null,
    finishedAt: null,
  };

  async detectAvailability(): Promise<WhisperAvailability> {
    const nvidia = await probeCommand('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader']);
    const isAppleArm = process.platform === 'darwin' && process.arch === 'arm64';
    const gpuAvailable = nvidia.ok || isAppleArm;
    const gpuBackend = nvidia.ok ? 'cuda' : isAppleArm ? 'mps' : 'none';

    const whisperCli = await probeCommand('whisper', ['--help']);
    if (whisperCli.ok) {
      const modelsDir = path.join(os.homedir(), '.cache', 'whisper');
      const installedModels = fs.existsSync(modelsDir)
        ? fs.readdirSync(modelsDir).filter((f) => f.endsWith('.pt')).map((f) => f.replace(/\.pt$/, ''))
        : [];
      return {
        installed: true,
        binaryPath: 'whisper',
        mode: 'python-whisper',
        gpuAvailable,
        gpuBackend,
        installedModels,
        version: 'OpenAI Whisper CLI',
        message: 'Локальный Whisper обнаружен и готов к работе.',
      };
    }

    const whisperCpp = await probeCommand('whisper-cli', ['--help']);
    if (whisperCpp.ok) {
      return {
        installed: true,
        binaryPath: 'whisper-cli',
        mode: 'whisper-cli',
        gpuAvailable,
        gpuBackend,
        installedModels: [],
        version: 'whisper.cpp CLI',
        message: 'Локальный whisper.cpp обнаружен и готов к работе.',
      };
    }

    return {
      installed: false,
      binaryPath: null,
      mode: 'unavailable',
      gpuAvailable,
      gpuBackend,
      installedModels: [],
      version: null,
      message:
        'Whisper не найден в системе. Установите openai-whisper (pip install -U openai-whisper) и ffmpeg согласно README.md. Редактор и экспорт SRT/VTT/JSON работают уже сейчас.',
    };
  }

  getJobState(): WhisperJobState {
    return { ...this.job, cues: [...this.job.cues] };
  }

  async startJob(params: {
    mediaPath: string;
    model: WhisperModel;
    language: string;
    device: string;
  }): Promise<WhisperJobState> {
    if (this.activeProcess) {
      throw new Error('Another Whisper transcription job is already running.');
    }

    const availability = await this.detectAvailability();
    const resolvedMedia = path.resolve(params.mediaPath);
    if (!fs.existsSync(resolvedMedia)) {
      throw new Error(`Media file not found: ${params.mediaPath}`);
    }

    if (!availability.installed || !availability.binaryPath) {
      this.job = {
        id: `job-${Date.now()}`,
        status: 'error',
        progress: 0,
        stage: 'unavailable',
        fileName: path.basename(resolvedMedia),
        model: params.model,
        language: params.language,
        device: params.device,
        detectedLanguage: null,
        cues: [],
        error: availability.message,
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      };
      return this.getJobState();
    }

    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-whisper-'));
    const jobId = `job-${Date.now()}`;

    this.job = {
      id: jobId,
      status: 'running',
      progress: 8,
      stage: 'initializing',
      fileName: path.basename(resolvedMedia),
      model: params.model,
      language: params.language,
      device: params.device,
      detectedLanguage: null,
      cues: [],
      error: null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };

    const allowedModels = new Set(['tiny', 'base', 'small', 'medium', 'large-v3']);
    const safeModel = allowedModels.has(params.model) ? params.model : 'small';
    const args = [resolvedMedia, '--model', safeModel, '--output_format', 'srt', '--output_dir', outDir];
    if (params.language && params.language !== 'auto' && /^[a-z]{2}$/.test(params.language)) {
      args.push('--language', params.language);
    }
    if (params.device === 'cpu' || params.device === 'cuda' || params.device === 'mps') {
      args.push('--device', params.device);
    }

    const proc = spawn(availability.binaryPath, args, { shell: false });
    this.activeProcess = proc;

    let stderrBuf = '';
    proc.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      const langMatch = /Detected language:\s*([A-Za-z-]+)/i.exec(text);
      if (langMatch) {
        this.job.detectedLanguage = langMatch[1];
      }
      if (this.job.progress < 90) {
        this.job.progress = Math.min(90, this.job.progress + 12);
        this.job.stage = 'transcribing';
      }
    });

    proc.stderr.on('data', (chunk: Buffer) => {
      stderrBuf += chunk.toString('utf8');
      if (stderrBuf.length > 8000) stderrBuf = stderrBuf.slice(-4000);
      if (this.job.progress < 85 && /%\|/.test(chunk.toString('utf8'))) {
        this.job.progress = Math.min(85, this.job.progress + 8);
        this.job.stage = 'transcribing';
      }
    });

    proc.on('close', (code) => {
      this.activeProcess = null;
      if (this.job.status === 'cancelled') {
        fs.rmSync(outDir, { recursive: true, force: true });
        return;
      }
      if (code !== 0) {
        this.job.status = 'error';
        this.job.stage = 'error';
        this.job.error = stderrBuf.trim() || `Whisper exited with status ${code}`;
        this.job.finishedAt = new Date().toISOString();
        fs.rmSync(outDir, { recursive: true, force: true });
        return;
      }

      const base = path.basename(resolvedMedia, path.extname(resolvedMedia));
      const srtPath = path.join(outDir, `${base}.srt`);
      if (fs.existsSync(srtPath)) {
        const srtText = fs.readFileSync(srtPath, 'utf8');
        this.job.cues = parseSrtToCues(srtText);
      }
      this.job.status = 'completed';
      this.job.progress = 100;
      this.job.stage = 'completed';
      this.job.finishedAt = new Date().toISOString();
      fs.rmSync(outDir, { recursive: true, force: true });
    });

    proc.on('error', (err) => {
      this.activeProcess = null;
      this.job.status = 'error';
      this.job.stage = 'error';
      this.job.error = String(err);
      this.job.finishedAt = new Date().toISOString();
      fs.rmSync(outDir, { recursive: true, force: true });
    });

    return this.getJobState();
  }

  cancel(): WhisperJobState {
    if (this.activeProcess) {
      this.job.status = 'cancelled';
      this.job.stage = 'cancelled';
      this.job.finishedAt = new Date().toISOString();
      this.activeProcess.kill('SIGTERM');
      this.activeProcess = null;
    }
    return this.getJobState();
  }
}

export const whisperRunner = new WhisperRunner();
