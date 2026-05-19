import { randomUUID } from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';
const encFile = 'impossible-challenge.txt.enc';

// Parse the first UUID to extract potential time info
const uuidBytes = firstUUID.replace(/-/g, '');
console.log('First UUID:', firstUUID);
console.log('Hex bytes:', uuidBytes);

// Convert first 4 bytes to decimal
const b0 = parseInt(uuidBytes.substring(0, 2), 16);  // 15 = 21
const b1 = parseInt(uuidBytes.substring(2, 4), 16);  // 04 = 4
const b2 = parseInt(uuidBytes.substring(4, 6), 16);  // 15 = 21
const b3 = parseInt(uuidBytes.substring(6, 8), 16);  // 08 = 8

console.log(`\nFirst 4 bytes as decimal: ${b0}, ${b1}, ${b2}, ${b3}`);
console.log(`Could be: ${b0}:${b1}:${b2}:${b3} or ${b1}/${b2}/${b0} ${b3}:??`);

// The gist was created April 13, 2025
// Let's try April 15, 2025 based on the pattern
const testDates = [
  new Date('2025-04-13T00:00:00Z'),
  new Date('2025-04-14T00:00:00Z'),
  new Date('2025-04-15T00:00:00Z'),
  new Date('2025-04-15T15:04:00Z'),  // Pattern: 15:04
];

console.log('\nTesting strategy: Generate UUIDs with seeded randomness around gist date...');
console.log('This approach requires replicating the exact PRNG state - likely impossible.');
console.log('\nLet me try a different angle: test if there are recognizable patterns.\n');

// Try some UUIDs that might have been generated around that time
// by testing with slight variations

async function tryDecrypt(password) {
  try {
    const result = await execAsync(
      `bash ./openssl_auto_decrypt.sh "${encFile}" "${password}"`,
      { encoding: 'utf8', timeout: 2000, maxBuffer: 10 * 1024 * 1024 }
    );
    return true;
  } catch (e) {
    return false;
  }
}

// Strategy: Brute-force adjacent UUIDs
// The UUID v4 structure has version/variant bits, so we can't just increment randomly
// But we could try UUIDs with minor variations

async function testVariations() {
  // Test a few strategic variations
  const variations = [
    '15041508-fd38-4eda-bc1d-7b74e4738cd9', // original
    '15041509-fd38-4eda-bc1d-7b74e4738cd9', // next second?
    '15041507-fd38-4eda-bc1d-7b74e4738cd9', // prev second?
    '15041508-fd38-4edb-bc1d-7b74e4738cd9', // slight variation
    '15041508-fd38-4edc-bc1d-7b74e4738cd9',
    // Try adjacent milliseconds
    '15041508-fd39-4eda-bc1d-7b74e4738cd9',
    '15041508-fd37-4eda-bc1d-7b74e4738cd9',
  ];

  console.log('Testing adjacent UUID variations...\n');
  for (const uuid of variations) {
    const success = await tryDecrypt(uuid);
    console.log(`${uuid}: ${success ? '✓ SUCCESS!' : '✗'}`);
    if (success) {
      return uuid;
    }
  }
  return null;
}

const result = await testVariations();
if (result) {
  console.log(`\n✓✓✓ FOUND: ${result}`);
  process.exit(0);
} else {
  console.log('\nNo luck with adjacent variations.');
  console.log('\nThe real approach would require:');
  console.log('1. Knowing the exact PRNG state of the machine');
  console.log('2. Knowing the exact timestamp down to nanoseconds');
  console.log('3. Running Node.js crypto.randomUUID() with that state');
  console.log('4. Testing all outputs until finding a match');
  console.log('\nWithout access to the PRNG seed or state, this is cryptographically impossible.');
}
