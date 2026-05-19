# t3challenge

This repo contains experiments for Theo's UUID challenge from the gist:
https://gist.github.com/t3dotgg/94916bea9a51834674a789e3f4fc4ab3

## Solved Result

- Second UUID: `892ca870-c4bf-4d1b-9ebe-c98003454635`
- Decrypted text:
  - `There's literall 0% chance you are able to get into this file.`

## Why Earlier Attempts Failed

The original gist encryption command did not use `-pbkdf2`.
Using pbkdf2-only decrypt tests misses the valid password for this file.

## Quick Verify

Run:

```bash
./verify_solution.sh
```

Expected output includes:

- The solved UUID
- The decrypted challenge text

## Useful Scripts

- `verify_solution.sh`: one-shot verifier for the solved UUID
- `openssl_auto_decrypt.sh`: tries legacy OpenSSL KDF first, then pbkdf2
- `state_linear_solver.py`: seed/state replay search tool with selectable KDF mode

## Notes

Most other scripts are exploratory brute-force attempts kept for reference.
All scripts now use a relative path (`impossible-challenge.txt.enc`) for portability.
