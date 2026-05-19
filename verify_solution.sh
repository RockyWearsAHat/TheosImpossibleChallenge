#!/usr/bin/env bash
set -euo pipefail

# Command: verify_solution.sh
# Usage: ./verify_solution.sh
# Description: Verifies the solved UUID and prints the decrypted challenge text.
# Options: none
# Examples:
#   ./verify_solution.sh

ENC_FILE="impossible-challenge.txt.enc"
SOLVED_UUID="892ca870-c4bf-4d1b-9ebe-c98003454635"

if [[ ! -f "$ENC_FILE" ]]; then
  echo "Missing file: $ENC_FILE" >&2
  exit 1
fi

echo "UUID: $SOLVED_UUID"
echo "Decrypting $ENC_FILE ..."
./openssl_auto_decrypt.sh "$ENC_FILE" "$SOLVED_UUID"
