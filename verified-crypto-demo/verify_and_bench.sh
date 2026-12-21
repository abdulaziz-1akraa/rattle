#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANTT_BIN="${ANTT_BIN:-$SCRIPT_DIR/../antt/target/release/antt}"
ANTT_CORE_BIN="${ANTT_CORE_BIN:-$SCRIPT_DIR/../antt/target/release/antt-core}"

CACHE_DIR="$(mktemp -d)"
trap 'rm -rf "$CACHE_DIR"' EXIT
export ANTT_CACHE_DIR="$CACHE_DIR"

echo "1) Cold-cache verification (AnTT parallel fast kernel):"
"$ANTT_BIN" check "$SCRIPT_DIR" 2>&1 | tail -n 6

echo ""
echo "2) Warm-cache incremental verification:"
"$ANTT_BIN" check "$SCRIPT_DIR" 2>&1 | tail -n 6

echo ""
echo "3) Minimal Aeneas-verified slow kernel audit (antt-core) — feistel_cipher_correct:"
"$ANTT_CORE_BIN" --show verified_crypto.CipherProofs.feistel_cipher_correct "$CACHE_DIR" | tail -n 4

echo ""
echo "4) Minimal Aeneas-verified slow kernel audit (antt-core) — rx_cipher_correct:"
"$ANTT_CORE_BIN" --show verified_crypto.ArxAndRingBuffer.rx_cipher_correct "$CACHE_DIR" | tail -n 4

echo ""
echo "5) Minimal Aeneas-verified slow kernel audit (antt-core) — cursor_next_wraps:"
"$ANTT_CORE_BIN" --show verified_crypto.ArxAndRingBuffer.cursor_next_wraps "$CACHE_DIR" | tail -n 4
