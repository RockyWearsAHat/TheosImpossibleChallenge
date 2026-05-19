#!/bin/bash
set -euo pipefail

ENC_FILE="impossible-challenge.txt.enc"
FIRST_UUID="15041508-fd38-4eda-bc1d-7b74e4738cd9"

# Test simple variations
echo "Testing simple password variations..."

# 1. First UUID repeated
echo -n "Testing: ${FIRST_UUID}${FIRST_UUID}... "
RESULT=$(./openssl_auto_decrypt.sh "$ENC_FILE" "${FIRST_UUID}${FIRST_UUID}" 2>/dev/null)
if echo "$RESULT" | grep -q '^[[:print:]]*$'; then
  echo "SUCCESS!"
  echo "$RESULT"
  exit 0
fi
echo "NO"

# 2. No dashes
NO_DASH=$(echo "$FIRST_UUID" | tr -d '-')
echo -n "Testing: ${NO_DASH}... "
RESULT=$(./openssl_auto_decrypt.sh "$ENC_FILE" "${NO_DASH}" 2>/dev/null)
if echo "$RESULT" | grep -q '^[[:print:]]*$'; then
  echo "SUCCESS!"
  echo "$RESULT"
  exit 0
fi
echo "NO"

# 3. Uppercase
UPPER=$(echo "$FIRST_UUID" | tr '[:lower:]' '[:upper:]')
echo -n "Testing: ${UPPER}... "
RESULT=$(./openssl_auto_decrypt.sh "$ENC_FILE" "${UPPER}" 2>/dev/null)
if echo "$RESULT" | grep -q '^[[:print:]]*$'; then
  echo "SUCCESS!"
  echo "$RESULT"
  exit 0
fi
echo "NO"

# 4. Sha256 hash
SHA=$(echo -n "$FIRST_UUID" | shasum -a 256 | cut -d' ' -f1)
echo -n "Testing SHA256: ${SHA}... "
RESULT=$(./openssl_auto_decrypt.sh "$ENC_FILE" "${SHA}" 2>/dev/null)
if echo "$RESULT" | grep -q '^[[:print:]]*$'; then
  echo "SUCCESS!"
  echo "$RESULT"
  exit 0
fi
echo "NO"

# 5. Try the byte values as decimal password
echo -n "Testing: 1504150815fd38... "
BYTES_DEC="1504150815fd384edabc1d7b74e4738cd9"
RESULT=$(./openssl_auto_decrypt.sh "$ENC_FILE" "${BYTES_DEC}" 2>/dev/null)
if echo "$RESULT" | grep -q '^[[:print:]]*$'; then
  echo "SUCCESS!"
  echo "$RESULT"
  exit 0
fi
echo "NO"

echo "No simple variations matched."
