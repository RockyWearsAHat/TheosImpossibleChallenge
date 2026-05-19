import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const encFile = 'impossible-challenge.txt.enc';

// The first UUID tells us it was generated around April 15, 2025, ~15:04 UTC (rough pattern)
// The gist comment from lunaDHD revealed the RAND bytes from first UUID:
// [21, 4, 21, 8, 253, 56, 78, 218, 188, 29, 123, 116, 228, 115, 140, 217]
// This is the first 16 bytes from crypto.randomUUID()

// If we knew the PRNG state after these 16 bytes, we could generate the next UUID
// by getting the next 16 bytes

// Let's try: if the PRNG is OpenSSL's RAND, can we predict the next output?
// This would require knowing/brute-forcing the PRNG state

// More practical: try UUIDs in a time window around April 13-15, 2025
// Generate UUIDs by pseudo-randomly varying the bytes in patterns

let tested = 0;
let startTime = Date.now();

async function tryDecrypt(uuid) {
  tested++;
  try {
    await execAsync(
      `bash ./openssl_auto_decrypt.sh "${encFile}" "${uuid}" > /dev/null 2>&1`,
      { timeout: 1000 }
    );
    return true;
  } catch {
    return false;
  }
}

// Strategy: Generate UUIDs based on the first UUID with systematic variations
// UUID format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx (v4)
// The 'y' nibble encodes variant (b010 for RFC 4122)

function generateVariantUUIDs(baseUUID, range = 1000) {
  const uuids = [];
  const parts = baseUUID.split('-');
  
  // Vary the third section (time_mid high + version)
  for (let i = 0; i < range; i++) {
    const var1 = parseInt(parts[0], 16) + i;
    const newUUID = `${var1.toString(16).padStart(8, '0')}-${parts[1]}-${parts[2]}-${parts[3]}-${parts[4]}`;
    uuids.push(newUUID);
  }
  
  return uuids;
}

function generateRandomVariations(baseUUID, count = 5000) {
  const uuids = [];
  const bytes = baseUUID.replace(/-/g, '');
  
  for (let i = 0; i < count; i++) {
    // Randomly flip bits in the UUID
    let newBytes = '';
    for (let j = 0; j < bytes.length; j++) {
      if (Math.random() < 0.01) { // 1% mutation rate
        const byte = parseInt(bytes[j], 16);
        const mutated = (byte + (Math.random() > 0.5 ? 1 : -1)) & 0xF;
        newBytes += mutated.toString(16);
      } else {
        newBytes += bytes[j];
      }
    }
    const uuid = `${newBytes.substring(0, 8)}-${newBytes.substring(8, 12)}-${newBytes.substring(12, 16)}-${newBytes.substring(16, 20)}-${newBytes.substring(20)}`;
    uuids.push(uuid);
  }
  
  return uuids;
}

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';

console.log('Testing systematically varied UUIDs...');
console.log('This generates ~1000s of candidates to test\n');

const candidates = generateVariantUUIDs(firstUUID, 1000);

for (const uuid of candidates) {
  if (await tryDecrypt(uuid)) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n✓✓✓ SUCCESS! Found UUID: ${uuid}`);
    console.log(`Tested ${tested} UUIDs in ${elapsed}s`);
    process.exit(0);
  }
  
  if (tested % 100 === 0) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    const rate = (tested / (Date.now() - startTime) * 1000).toFixed(0);
    console.log(`Tested ${tested} (${rate} UUIDs/sec) - elapsed: ${elapsed}s`);
  }
}

console.log(`\nTested ${tested} variants without success.`);
console.log('\nThe "synthesize" approach requires knowing:');
console.log('- The exact PRNG state of your machine on April 15, 2025');
console.log('- The exact nanosecond timestamp');  
console.log('- Then regenerating crypto.randomUUID() outputs from that state');
console.log('\nSince crypto.randomUUID() uses cryptographically secure randomness,');
console.log('this is computationally infeasible without the original seed/state.');
