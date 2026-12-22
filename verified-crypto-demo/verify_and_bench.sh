#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Author: Abdulaziz Akraa (abdulaziz-1akraa)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANTT_BIN="${ANTT_BIN:-$SCRIPT_DIR/../antt/target/release/antt}"
ANTT_CORE_BIN="${ANTT_CORE_BIN:-$SCRIPT_DIR/../antt/target/release/antt-core}"

CACHE_DIR="$(mktemp -d)"
trap 'rm -rf "$CACHE_DIR"' EXIT
export ANTT_CACHE_DIR="$CACHE_DIR"

echo "1) Cold-cache verification (AnTT parallel fast kernel):"
"$ANTT_BIN" check "$SCRIPT_DIR" 2>&1 | tail -n 8

echo ""
echo "2) Warm-cache incremental verification:"
"$ANTT_BIN" check "$SCRIPT_DIR" 2>&1 | tail -n 8

echo ""
echo "3) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — feistel_cipher_correct:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.CipherProofs.feistel_cipher_correct "$CACHE_DIR" | tail -n 4

echo ""
echo "4) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — rx_cipher_correct:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.ArxAndRingBuffer.rx_cipher_correct "$CACHE_DIR" | tail -n 4

echo ""
echo "5) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — cursor_next_wraps:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.ArxAndRingBuffer.cursor_next_wraps "$CACHE_DIR" | tail -n 4

echo ""
echo "6) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — merkle_witness_unique:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.MerkleIntegrity.merkle_witness_unique "$CACHE_DIR" | tail -n 4

echo ""
echo "7) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — merkle_path_injective:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.MerkleIntegrity.merkle_path_injective "$CACHE_DIR" | tail -n 4

echo ""
echo "8) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — high_water_monotonic:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.ReplayGuard.high_water_monotonic "$CACHE_DIR" | tail -n 4

echo ""
echo "9) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — no_double_accept:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.ReplayGuard.no_double_accept "$CACHE_DIR" | tail -n 4

echo ""
echo "10) Minimal Aeneas-verified kernel audit (antt-core --kernel proved) — no_delayed_replay:"
"$ANTT_CORE_BIN" --kernel proved --show verified_crypto.ReplayGuard.no_delayed_replay "$CACHE_DIR" | tail -n 4
