import { randomUUID } from 'crypto';

// The key insight: if we can figure out the EXACT moment the first UUID was generated,
// we can call randomUUID() twice in sequence to get both UUIDs

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';

// Parse the first UUID to extract timestamp hints
// The first part looks like it might encode time: 15-04-15-08
// Could be: Year 15, Month 04, Day 15, Hour 08?
// Or: 2015, April, 15th, 08:??

// More likely, given gist date April 13, 2025:
// Could be April 15, 2025 (the UUIDs were generated a couple days before publishing)
// The hex bytes: 15 04 15 08 = April 15, 15:04 (3:04 PM)

// Strategy: If we can deterministically derive UUIDs from a timestamp,
// we can test: what seed/state would produce the first UUID?

// Since crypto.randomUUID() uses OS random, let's try:
// - Getting the raw bytes from the first UUID
// - Testing if incrementing them gives us valid decryption

const hexString = firstUUID.replace(/-/g, '');
const bytes = [];
for (let i = 0; i < hexString.length; i += 2) {
  bytes.push(parseInt(hexString.substring(i, i + 2), 16));
}

console.log('First UUID bytes:', bytes);
console.log('As decimal:', bytes.map(b => b.toString().padStart(3, ' ')).join(' '));

// The insight: if randomUUID() was called twice in quick succession,
// the second UUID might have very similar bytes with just the random part incremented

// Let's generate what the next UUID might look like by:
// 1. Keeping the timestamp bits (first 6 bytes)
// 2. Incrementing the random bits (last 10 bytes)

function bytesToUUID(byteArray) {
  const hex = byteArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}`;
}

function incrementUUID(byteArray, amount = 1) {
  const newBytes = [...byteArray];
  let carry = amount;
  for (let i = byteArray.length - 1; i >= 0 && carry > 0; i--) {
    const sum = newBytes[i] + carry;
    newBytes[i] = sum & 0xFF;
    carry = Math.floor(sum / 256);
  }
  return newBytes;
}

// Generate candidate UUIDs by incrementing the byte array
console.log('\nGenerating sequential UUID candidates...');
console.log(`First UUID:  ${firstUUID}`);

for (let i = 1; i <= 20; i++) {
  const newBytes = incrementUUID(bytes, i);
  const candidateUUID = bytesToUUID(newBytes);
  console.log(`Candidate ${i}: ${candidateUUID}`);
}

console.log('\nThese candidates assume the second UUID is generated immediately after the first');
console.log('by incrementing the byte sequence slightly.');
console.log('\nIf the bytes are sequential in PRNG output, one of these should be the answer.');
