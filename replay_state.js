import crypto from 'crypto';

// The first UUID: 15041508-fd38-4eda-bc1d-7b74e4738cd9
// Hex bytes: 15 04 15 08 fd 38 4e da bc 1d 7b 74 e4 73 8c d9
// This could encode: April 15, 2025, 15:04:08

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';
const firstUUIDBytes = [
  0x15, 0x04, 0x15, 0x08, 0xfd, 0x38, 0x4e, 0xda,
  0xbc, 0x1d, 0x7b, 0x74, 0xe4, 0x73, 0x8c, 0xd9
];

console.log('First UUID:', firstUUID);
console.log('First UUID bytes:', firstUUIDBytes);

// Extract timestamp: 15 04 15 08
// Could mean: April 15, 2025 at 15:04:08
const month = 4;
const day = 15;
const year = 2025;
const hour = 15;
const minute = 4;
const second = 8;

const targetDate = new Date(year, month - 1, day, hour, minute, second, 0);
console.log('\nTarget date/time:', targetDate.toISOString());

const timestamp = targetDate.getTime();
console.log('Timestamp (ms):', timestamp);
console.log('Timestamp (hex):', timestamp.toString(16));

// Now the challenge: we need to somehow replay the PRNG state
// Node.js crypto.randomUUID() uses crypto.getRandomValues()
// which uses the OS PRNG and can't be seeded directly

// However, we can try to use the timestamp as a seed for a PRNG
// and generate UUIDs that way

// Install/use seedrandom or similar
// For now, let's try a different approach:
// Use the timestamp and other data as input to derive the UUID

// Actually, let's try to literally set the system time and call randomUUID()
// If we can match the PRNG state, this would work

console.log('\nApproach: Generate UUIDs with timestamp-seeded randomness');
console.log('and see if we can match the first UUID\n');

// Try various combinations of the date components as seeds
const seeds = [
  timestamp,
  timestamp.toString(),
  `${year}${month}${day}${hour}${minute}${second}`,
  Buffer.from(firstUUIDBytes).toString('hex'),
];

// Actually, let's try a simpler approach:
// Use Node's built-in crypto with explicit seed via seeded RNG
// But crypto.randomUUID() doesn't support seeds...

// Alternative: parse the bytes as a seed value
// and generate the next 16 bytes using that

// Let's use a simple deterministic approach
// Hash the timestamp multiple times to generate a sequence

import { createHmac } from 'crypto';

function seedBasedUUID(seed, index) {
  // Generate bytes deterministically from seed
  let hash = createHmac('sha256', Buffer.from(seed.toString()));
  
  for (let i = 0; i < index; i++) {
    hash = createHmac('sha256', hash.digest());
  }
  
  const bytes = hash.digest();
  
  // Format as UUID v4
  // Set version bits to 0100 (v4)
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  
  // Set variant bits to 10
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  
  const hex = bytes.toString('hex');
  return `${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}`;
}

console.log('Testing seeded UUID generation with timestamp as seed:\n');

for (let i = 0; i < 5; i++) {
  const uuid = seedBasedUUID(timestamp, i);
  const match = uuid === firstUUID ? ' ← MATCHES FIRST!' : '';
  console.log(`UUID ${i}: ${uuid}${match}`);
}

// If none match, try with other seed variants
console.log('\nTrying with year+month+day+hour+minute+second seed:\n');
const datetimeSeed = `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}${String(second).padStart(2, '0')}`;

for (let i = 0; i < 5; i++) {
  const uuid = seedBasedUUID(datetimeSeed, i);
  const match = uuid === firstUUID ? ' ← MATCHES FIRST!' : '';
  console.log(`UUID ${i}: ${uuid}${match}`);
}
