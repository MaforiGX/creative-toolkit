# Creative Toolkit

Локальная библиотека ресурсов и расширение **CEP** для **Adobe After Effects** и **Adobe Premiere Pro**.

Creative Toolkit объединяет в одной панели:
- **Presets** (Shakes, Text, Transitions, Color Correction, LUTs, Glitch & Distortion, Zoom & Blur, Motion Graphics, Cinematic, Other)
- **SFX** (WAV, MP3, AIFF, M4A, OGG, FLAC с прослушиванием и импортом)
- **Music** (жанры, BPM, автор, длительность, прослушивание, импорт)
- **Auto Subtitles** (локальный запуск Whisper, прогресс, отмена, редактор реплик и таймкодов, стиль, экспорт SRT / VTT / JSON)
- **Favorites** и **Recent** (общие для пресетов, SFX и музыки, сохраняются между запусками)
- **My Library** (подключение существующих папок без копирования, перемещения и удаления оригиналов + инкрементальная индексация)
- **Search Everything** (многословный поиск по имени, метаданным, автору, категории, тегам и формату)
- **Settings** (язык RU/EN, анимации, GIF-превью и лимит кэша, настройки Whisper, сброс Welcome Screen и настроек)

Проект полностью **offline-first**: без аккаунтов, обязательного интернета и облачного хранилища.

---

## Реализованные модули и архитектура

| Модуль | Расположение | Назначение |
| --- | --- | --- |
| UI Layer | `src/App.tsx`, `src/components/*` | Адаптивный интерфейс (от узкой панели Adobe `320px` до десктопа) |
| Library Core & Metadata Manager | `src/core/library.ts` | Типы файлов, автоклассификация категорий, безопасное слияние JSON-метаданных, инкрементальный diff (добавлено/обновлено/перемещено/отсутствует) |
| Search Engine | `src/core/search.ts` | Взвешенный поиск и фильтрация по типу, приложению и категории |
| Subtitles Core | `src/core/subtitles.ts` | Форматирование и парсинг таймкодов, сдвиг реплик, экспорт SRT/VTT/JSON |
| Storage Utilities | `src/core/storage.ts` | Форматирование размеров/времени, проверка границ путей и безопасных URL |
| Preview Manager | `src/services/previewManager.ts`, `src/components/LazyPreview.tsx` | Ленивая загрузка `IntersectionObserver`, LRU-кэш, лимит размера GIF, обработка повреждённых файлов |
| Adobe Adapters | `src/services/adobeBridge.ts`, `cep/jsx/host_ae.jsx`, `cep/jsx/host_ppro.jsx` | Отдельные ExtendScript-адаптеры для After Effects и Premiere Pro |
| Local Server & Indexer | `server.ts`, `server/scanner.ts`, `server/demoSeed.ts` | Сканирование папок, потоковая отдача аудио (HTTP Range) и превью, сохранение индекса в `.creative-toolkit-data/library-index.json` |
| Whisper Engine | `server/whisper.ts` | Проверка установленного `whisper`/`whisper-cli`, GPU-проверка (CUDA/MPS), фоновый процесс с отменой |
| CEP Manifest | `cep/CSXS/manifest.xml`, `cep/js/CSInterface.js` | Подключение расширения в AEFT и PPRO (CEP 11+) |

---

## Технические ограничения Adobe API (честно о том, что возможно)

1. **After Effects (`.ffx`)**: полностью поддерживается через официальный ExtendScript DOM (`layer.applyPreset(file)`), проверка активной композиции и выбранных слоёв, группа отмены (`UndoGroup`), импорт аудио и добавление слоя в активную композицию.
2. **Premiere Pro (`.mogrt`)**: поддерживается вставка на активную последовательность через `seq.importMGT(...)`.
3. **Premiere Pro (аудио)**: поддерживается импорт в проект и вставка на таймлайн (`targetTrack.overwriteClip(...)`).
4. **Premiere Pro (`.prfpset`)**: **ограничение официального API Adobe**. Стандартный Premiere Pro ExtendScript DOM **не предоставляет** метода для программного применения `.prfpset` напрямую к выбранному клипу. Расширение **не имитирует** успех, а честно сообщает об этом ограничении. Workaround: импортируйте `.prfpset` вручную в панель *Effects -> Presets* один раз и применяйте перетаскиванием.
5. **Браузерный режим (Standalone)**: когда интерфейс открыт вне Adobe CEP, реальные вызовы ExtendScript недоступны — действия логируются в `Recent`, а в уведомлении явно указано, что панель запущена в standalone-режиме.
6. **Форматы `.cube`, `.3dl`, `.look`**: индексируются, ищутся, просматриваются и хранятся в категории `LUTs`. Автоматическое применение LUT к Lumetri Color через ExtendScript требует ручного выбора в панели Lumetri или отдельной настройки шаблона эффекта.

---

## Формат sidecar-метаданных (JSON)

Рядом с любым ресурсом можно положить файл `<имя_файла>.json`:

```json
{
  "name": "Smooth Camera Shake",
  "author": "Creator Name",
  "description": "Smooth camera shake animation",
  "category": "Shakes",
  "application": "After Effects",
  "format": "ffx",
  "preview": "preview.gif",
  "tags": ["shake", "camera", "impact"]
}
```

Если JSON отсутствует, Creative Toolkit **не придумывает** метаданные — показываются реальные свойства файла (имя, формат, размер, путь). Редактировать или создавать sidecar `.json` можно прямо из панели деталей пресета.

---

## Установка и запуск

### 1. Локальный запуск (для разработки и проверки интерфейса)

```bash
npm install
npm test
npm run build
npm run dev
```

Приложение откроется на `http://localhost:3000`.  
При первом запуске автоматически создаётся изолированная демо-библиотека `./demo-library` (сгенерированные превью и реальные PCM `.wav` аудиофайлы для SFX и музыки), чтобы вы могли сразу проверить индексацию, поиск, избранное и плеер.

### 2. Автономная установка в Adobe After Effects / Premiere Pro (БЕЗ сервера и Node.js)

Для конечных пользователей **не нужен** ни Node.js, ни `npm run dev`, ни открытый PowerShell. Внутри Adobe CEP используется встроенный движок Node.js (`--enable-nodejs --mixed-context`).

**Как собрать лёгкий готовый пакет для раздачи (~1–3 МБ, без `node_modules`):**
```bash
npm install
npm run package
```
Готовая папка появится здесь: `release/com.creativetoolkit.panel/` — её можно просто заархивировать в `.zip` и отправить другим пользователям.

**Как установить готовый плагин (один раз):**
- **Windows**: запустите `install-windows.bat` (от имени администратора). Он включит `PlayerDebugMode=1` для CSXS 9–12 и скопирует плагин в `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\com.creativetoolkit.panel`.
- **macOS**: выполните `chmod +x install-macos.sh && ./install-macos.sh`.
- Перезапустите After Effects / Premiere Pro и откройте **Window → Extensions → Creative Toolkit**.

Индекс библиотеки, избранное, история и настройки сохраняются в домашней папке пользователя: `~/.creative-toolkit/library-index.json`.

---

## Зависимости и настройка Whisper (Auto Subtitles)

| Компонент | Требуемая версия | Назначение |
| --- | --- | --- |
| Node.js | 20+ (рекомендуется 22+) | Локальный сервер, сборка, тесты |
| Adobe After Effects / Premiere Pro | 2020 (AE 17.0 / PPRO 14.0) и новее | CEP 11/12 хост |
| Python | 3.10 – 3.12 | Локальный OpenAI Whisper (опционально) |
| ffmpeg | актуальная сборка в `PATH` | Извлечение аудиодорожки для Whisper |

### Установка Whisper

```bash
pip install -U openai-whisper
```

Проверка установки:

```bash
whisper --help
ffmpeg -version
```

### Модели Whisper

Модель загружается автоматически при первом запуске или вручную:
- `tiny` (~75 MB) — максимально быстро
- `base` (~145 MB) — базовый баланс
- `small` (~465 MB) — рекомендуется по умолчанию
- `medium` (~1.5 GB) — высокая точность
- `large-v3` (~3.1 GB) — максимальное качество

### GPU (опционально)

- **NVIDIA CUDA (Windows/Linux)**: установите PyTorch с поддержкой CUDA:
  ```bash
  pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu121
  ```
  В настройках Creative Toolkit выберите устройство `CUDA` или `Auto`.
- **Apple Silicon (macOS)**: выберите `MPS` или `Auto`.
- Если GPU недоступен, используйте `CPU`.

---

## Первоначальная настройка My Library

1. При первом запуске появится **Welcome Screen** → нажмите **Get Started**.
2. В мастере настройки подключите существующие папки на диске:
   - **Add Presets Folder** (например, `D:/Editing/Presets`)
   - **Add SFX Folder** (например, `D:/Editing/SFX`)
   - **Add Music Folder** (например, `D:/Editing/Music`)
   - **Add Custom Folder** (смешанные папки, например `E:/My Assets`)
3. Или нажмите **Подключить локальный демо-каталог**, чтобы протестировать работу без своих файлов.
4. Нажмите **Начать сканирование**, проверьте счётчики найденных и обработанных файлов.
5. Оригинальные файлы **никогда не копируются, не перемещаются, не переименовываются и не удаляются**.

---

## What I Need From You

Чтобы завершить боевую настройку на вашем рабочем компьютере и провести живую проверку внутри Adobe:

1. **Установить ПО (если ещё не установлено)**:
   - Node.js 20+ (22+ предпочтительнее).
   - Adobe After Effects и/или Premiere Pro (версии 2020+).
   - Для Auto Subtitles: Python 3.10–3.12, `ffmpeg` в системном `PATH` и `pip install -U openai-whisper`.
   - При наличии видеокарты NVIDIA: PyTorch с поддержкой CUDA.
2. **Включить загрузку неподписанного CEP-расширения**:
   - Установить `PlayerDebugMode = 1` для `CSXS.11` / `CSXS.12` (команды выше) и скопировать папку проекта в директорию Adobe CEP Extensions.
3. **Указать ваши реальные папки с ресурсами**:
   - Пути к вашим папкам Presets, SFX, Music и смешанным архивам (например, `D:/Editing/...`, `E:/My Assets`).
   - При желании добавить рядом с пресетами preview `.gif` и `.json` метаданные.
4. **Провести ручную проверку внутри установленных Adobe-приложений** (я не имею доступа к установленному Adobe GUI в этой среде):
   - After Effects: открыть композицию, выделить слой, применить реальный `.ffx` из панели Creative Toolkit, импортировать `.wav` в проект и на активную композицию.
   - Premiere Pro: открыть последовательность, вставить `.mogrt`, импортировать `.wav` в проект и на таймлайн; убедиться, что для `.prfpset` отображается корректное предупреждение об ограничении DOM.
   - Auto Subtitles: прогнать реальный видеофайл с речью через локальный Whisper и проверить прогресс, отмену и экспорт SRT в Premiere Pro/After Effects.
5. **Что прислать при обнаружении ошибок**:
   - Скриншот проблемы, название приложения (AE/PPRO) и его версию, точный текст сообщения об ошибке.
   - Содержимое логов CEP (см. раздел ниже) и файл `.creative-toolkit-data/library-index.json`, если проблема связана с индексацией.

---

## Диагностика

- **Индекс библиотеки и настройки**: `.creative-toolkit-data/library-index.json`
- **Логи Adobe CEP**:
  - Windows: `%TEMP%\CEPHtmlEngine11-AEFT-*.log` / `%TEMP%\CEPHtmlEngine11-PPRO-*.log`
  - macOS: `~/Library/Logs/CSXS/CEPHtmlEngine11-*.log`
- **Запуск модульных тестов**:
  ```bash
  npm test
  ```
- **Проверка типов**:
  ```bash
  npm run lint
  ```
- **Проверка Whisper API**: откройте раздел **Auto Subtitles** или запросите `http://localhost:3000/api/whisper/status`.
