#!/usr/bin/env bash
set -euo pipefail

echo "=== Creative Toolkit: установка плагина в Adobe After Effects / Premiere Pro (macOS) ==="

for ver in 9 10 11 12; do
  defaults write "com.adobe.CSXS.${ver}" PlayerDebugMode 1
done
echo "[OK] PlayerDebugMode=1 включён для CSXS 9/10/11/12."

SOURCE="$(cd "$(dirname "$0")" && pwd)"
EXT_ROOT="/Library/Application Support/Adobe/CEP/extensions"
TARGET="$EXT_ROOT/com.creativetoolkit.panel"

sudo mkdir -p "$TARGET"
sudo rm -rf "$TARGET/CSXS" "$TARGET/dist" "$TARGET/cep"
sudo cp -R "$SOURCE/CSXS" "$TARGET/CSXS"
sudo cp -R "$SOURCE/dist" "$TARGET/dist"
sudo mkdir -p "$TARGET/cep"
sudo cp -R "$SOURCE/cep/js" "$TARGET/cep/js"
sudo cp -R "$SOURCE/cep/jsx" "$TARGET/cep/jsx"

echo "[OK] Плагин установлен: $TARGET"
echo "Никакой Node.js и фоновый сервер НЕ нужны!"
echo "Перезапустите After Effects / Premiere Pro и откройте: Window -> Extensions -> Creative Toolkit"
