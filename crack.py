import subprocess
import sys

encrypted_file = "impossible-challenge.txt.enc"
first_uuid = "15041508-fd38-4eda-bc1d-7b74e4738cd9"

def try_password(password):
    """Try to decrypt with a given password using legacy then pbkdf2 KDF."""
    for mode in ("legacy", "pbkdf2"):
        cmd = [
            "openssl", "enc", "-aes-256-cbc", "-d", "-salt",
            "-in", encrypted_file,
            "-pass", f"pass:{password}",
        ]
        if mode == "pbkdf2":
            cmd.append("-pbkdf2")

        try:
            result = subprocess.run(
                cmd,
                capture_output=True,
                timeout=2,
                text=False
            )
        except Exception:
            continue

        if result.returncode == 0:
            decrypted = result.stdout.decode('utf-8', errors='ignore')
            return True, password, f"[{mode}] {decrypted}"

    return False, password, None

# Strategy 1: Try variations on the first UUID
print("Trying variations on first UUID...")
variations = [
    first_uuid,  # exact
    first_uuid.replace("-", ""),  # no dashes
    first_uuid.upper(),  # uppercase
    first_uuid.upper().replace("-", ""),  # uppercase no dashes
]

for var in variations:
    success, pwd, content = try_password(var)
    if success:
        print(f"✓ SUCCESS with password: {pwd}")
        print(f"Content: {content[:200]}")
        sys.exit(0)
    else:
        print(f"✗ Failed: {var}")

# Strategy 2: Try some common UUID-like patterns
print("\nTrying common patterns...")
common_attempts = [
    "00000000-0000-0000-0000-000000000000",
    "ffffffff-ffff-ffff-ffff-ffffffffffff",
    "12345678-1234-1234-1234-123456789012",
    "11111111-1111-1111-1111-111111111111",
]

for attempt in common_attempts:
    success, pwd, content = try_password(attempt)
    if success:
        print(f"✓ SUCCESS with password: {pwd}")
        print(f"Content: {content[:200]}")
        sys.exit(0)

print("\nNo luck with quick attempts.")
print("\nTo brute force 2^128 UUIDs would take impossibly long.")
print("Can you provide a hint or the second UUID? 😄")
