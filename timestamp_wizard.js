import crypto from 'crypto';
import { execSync } from 'child_process';

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';
const firstUUIDBytes = [0x15, 0x04, 0x15, 0x08, 0xfd, 0x38, 0x4e, 0xda, 0xbc, 0x1d, 0x7b, 0x74, 0xe4, 0x73, 0x8c, 0xd9];
const encFile = 'impossible-challenge.txt.enc';

console.log('🧙 Timestamp-seeded PRNG Wizard\n');

// MT19937 seeded with timestamp
class MT19937 {
  constructor(seed) {
    this.N = 624;
    this.M = 397;
    this.MATRIX_A = 0x9908b0df;
    this.UPPER_MASK = 0x80000000;
    this.LOWER_MASK = 0x7fffffff;
    this.mt = new Array(this.N);
    this.mti = this.N + 1;
    this.init_genrand(seed >>> 0);
  }
  
  init_genrand(s) {
    this.mt[0] = s;
    for (this.mti = 1; this.mti < this.N; this.mti++) {
      s = this.mt[this.mti - 1] ^ (this.mt[this.mti - 1] >>> 30);
      this.mt[this.mti] = (((((s & 0xffff0000) >>> 16) * 1812433253) << 16) + (s & 0xffff) * 1812433253) + this.mti;
      this.mt[this.mti] >>>= 0;
    }
  }
  
  genrand_int32() {
    let y;
    const mag01 = [0x0, this.MATRIX_A];
    
    if (this.mti >= this.N) {
      let kk;
      for (kk = 0; kk < this.N - this.M; kk++) {
        y = (this.mt[kk] & this.UPPER_MASK) | (this.mt[kk + 1] & this.LOWER_MASK);
        this.mt[kk] = this.mt[kk + this.M] ^ (y >>> 1) ^ mag01[y & 0x1];
      }
      for (; kk < this.N - 1; kk++) {
        y = (this.mt[kk] & this.UPPER_MASK) | (this.mt[kk + 1] & this.LOWER_MASK);
        this.mt[kk] = this.mt[kk + (this.M - this.N)] ^ (y >>> 1) ^ mag01[y & 0x1];
      }
      y = (this.mt[this.N - 1] & this.UPPER_MASK) | (this.mt[0] & this.LOWER_MASK);
      this.mt[this.N - 1] = this.mt[this.M - 1] ^ (y >>> 1) ^ mag01[y & 0x1];
      this.mti = 0;
    }
    
    y = this.mt[this.mti++];
    y ^= (y >>> 11);
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= (y >>> 18);
    return y >>> 0;
  }
  
  nextBytes(n) {
    const bytes = [];
    let bits = 0, bitCount = 0;
    for (let i = 0; i < n; i++) {
      if (bitCount === 0) {
        bits = this.genrand_int32();
        bitCount = 32;
      }
      bytes.push((bits >>> (bitCount - 8)) & 0xFF);
      bitCount -= 8;
    }
    return bytes;
  }
}

function bytesMatch(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function bytesToUUID(bytes) {
  const hex = bytes.map(b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}`;
}

function isValidText(text) {
  if (!text || text.length < 10) return false;
  let readable = 0;
  for (let i = 0; i < Math.min(text.length, 300); i++) {
    const code = text.charCodeAt(i);
    if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) {
      readable++;
    }
  }
  return readable / Math.min(text.length, 300) > 0.7;
}

const startTime = Date.now();
let testedTimestamps = 0;

// April 15, 2025 timestamp range (a few days before/after gist date)
// Gist was published April 13, UUIDs likely generated around April 14-15
const april13_2025 = new Date('2025-04-13T00:00:00Z').getTime();
const april20_2025 = new Date('2025-04-20T23:59:59Z').getTime();

console.log(`Searching timestamp range: April 13-20, 2025`);
console.log(`Timestamp range: ${april13_2025} to ${april20_2025}\n`);

for (let ts = april13_2025; ts <= april20_2025; ts += 1000) { // Test every second
  testedTimestamps++;
  
  // Use timestamp as seed
  const rng = new MT19937(ts);
  const bytes = rng.nextBytes(16);
  
  if (bytesMatch(bytes, firstUUIDBytes)) {
    console.log(`\n✓✓✓ FOUND TIMESTAMP SEED: ${ts}`);
    console.log(`Date: ${new Date(ts).toISOString()}`);
    console.log(`Tested ${testedTimestamps.toLocaleString()} timestamps\n`);
    
    const rng2 = new MT19937(ts);
    rng2.nextBytes(16); // Consume first
    const nextBytes = rng2.nextBytes(16);
    const secondUUID = bytesToUUID(nextBytes);
    
    console.log(`Second UUID candidate: ${secondUUID}`);
    
    try {
      const result = execSync(
        `bash ./openssl_auto_decrypt.sh "${encFile}" "${secondUUID}" 2>&1`,
        { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
      );
      
      if (isValidText(result)) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`\n🎉 SUCCESS in ${elapsed}s!\n`);
        console.log(result.substring(0, 500));
        process.exit(0);
      }
    } catch (e) {
      // continue
    }
  }
  
  if (testedTimestamps % 50 === 0) {
    const rate = (testedTimestamps / (Date.now() - startTime) * 1000).toFixed(0);
    console.log(`Tested ${testedTimestamps.toLocaleString()} (${rate}/sec) - ${new Date(ts).toISOString()}`);
  }
}

console.log(`\n❌ Not found in timestamp range`);
