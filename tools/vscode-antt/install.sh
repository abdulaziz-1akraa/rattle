#!/usr/bin/env bash
# Copyright 2026 Abdulaziz Akraa (abdulaziz-1akraa)
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXT_ID="abdulaziz-1akraa.antt-language-support-0.1.0"
EXT_PREFIX="abdulaziz-1akraa.antt-language-support-"

MODE="symlink"
for arg in "$@"; do
  case "$arg" in
    --copy)
      MODE="copy"
      ;;
    --uninstall)
      MODE="uninstall"
      ;;
    -h|--help)
      echo "Usage: ./install.sh [--copy | --uninstall]"
      echo "  (default)    Symlink extension into VS Code / Remote / Cursor / Antigravity"
      echo "  --copy       Copy extension files instead of symlinking"
      echo "  --uninstall  Remove installed extension entries"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 2
      ;;
  esac
done

install_into() {
  local ext_root="$1"
  mkdir -p "$ext_root"

  for old in "$ext_root/${EXT_PREFIX}"*; do
    if [ -e "$old" ] || [ -L "$old" ]; then
      rm -rf "$old"
    fi
  done

  if [ "$MODE" = "uninstall" ]; then
    echo "Removed ${EXT_PREFIX}* from $ext_root"
    return
  fi

  local dest="$ext_root/$EXT_ID"
  if [ "$MODE" = "copy" ]; then
    mkdir -p "$dest"
    cp -R "$SCRIPT_DIR/package.json" \
          "$SCRIPT_DIR/language-configuration.json" \
          "$SCRIPT_DIR/extension.js" \
          "$SCRIPT_DIR/README.md" \
          "$SCRIPT_DIR/syntaxes" \
          "$dest/"
    if [ -d "$SCRIPT_DIR/node_modules" ]; then
      cp -R "$SCRIPT_DIR/node_modules" "$dest/"
    fi
    echo "Copied  -> $dest"
  else
    ln -s "$SCRIPT_DIR" "$dest"
    echo "Linked  -> $dest"
  fi
}

# Primary local VS Code extensions folder (always targeted)
install_into "$HOME/.vscode/extensions"

# Remote / WSL / fork extension folders (installed whenever their root exists)
OPTIONAL_ROOTS=(
  "$HOME/.vscode-server"
  "$HOME/.vscode-server-insiders"
  "$HOME/.cursor"
  "$HOME/.cursor-server"
  "$HOME/.antigravity"
  "$HOME/.antigravity-server"
)

for root in "${OPTIONAL_ROOTS[@]}"; do
  if [ -d "$root" ]; then
    install_into "$root/extensions"
  fi
done

if [ "$MODE" != "uninstall" ]; then
  echo ""
  echo "Done. Reload your editor window ('Developer: Reload Window') and open any .antt file."
fi
