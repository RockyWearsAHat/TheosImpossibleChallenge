#!/usr/bin/env bash
set -euo pipefail

# Command: openssl_auto_decrypt.sh
# Usage: ./openssl_auto_decrypt.sh <encrypted_file> <password>
# Description: Attempts OpenSSL AES-256-CBC decrypt with legacy KDF first, then PBKDF2.
# Options: none
# Examples:
#   ./openssl_auto_decrypt.sh impossible-challenge.txt.enc 892ca870-c4bf-4d1b-9ebe-c98003454635

if [[ "$#" -ne 2 ]]; then
  echo "Usage: $0 <encrypted_file> <password>" >&2
  exit 1
fi

enc_file="$1"
password="$2"

if openssl enc -aes-256-cbc -d -salt -in "$enc_file" -pass "pass:${password}" 2>/dev/null; then
  exit 0
fi

openssl enc -aes-256-cbc -d -salt -in "$enc_file" -pass "pass:${password}" -pbkdf2 2>/dev/null
