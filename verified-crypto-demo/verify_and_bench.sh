#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANTT_BIN="${ANTT_BIN:-$SCRIPT_DIR/../antt/target/release/antt}"
ANTT_CORE_BIN="${ANTT_CORE_BIN:-$SCRIPT_DIR/../antt/target/release/antt-core}"

CACHE_DIR="$(mktemp -d)"
trap 'rm -rf "$CACHE_DIR"' EXIT
export ANTT_CACHE_DIR="$CACHE_DIR"

echo "1) Cold-cache verification (AnTT parallel fast kernel):"
"$ANTT_BIN" check "$SCRIPT_DIR" | tail -n 5

echo ""
echo "2) Warm-cache incremental verification:"
"$ANTT_BIN" check "$SCRIPT_DIR" | tail -n 5

echo ""
echo "3) Minimal Aeneas-verified slow kernel audit (antt-core):"
"$ANTT_CORE_BIN" --show verified_crypto.CipherProofs.feistel_cipher_correct "$CACHE_DIR" | tail -n 5
