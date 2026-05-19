import crypto from 'crypto';
import { execSync } from 'child_process';

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';
const firstUUIDBytes = [0x15, 0x04, 0x15, 0x08, 0xfd, 0x38, 0x4e, 0xda, 0xbc, 0x1d, 0x7b, 0x74, 0xe4, 0x73, 0x8c, 0xd9];
const encFile = 'impossible-challenge.txt.enc';

// Simple XORShift (very fast)
class XORShift32 {
  constructor(seed) {
    this.state = seed >>> 0 || 1;
  }
  
  next() {
    let x = this.state;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    this.state = x;
    return (x >>> 0) % 256;
  }
  
  nextBytes(n) {
    const bytes = [];
    for (let i = 0; i < n; i++) {
      bytes.push(this.next());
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
let testedSeeds = 0;

console.log('🧙 Fast XORShift search (very wide range)\n');

// Try a massive range quickly with XORShift
for (let seed = 0; seed < 50000000; seed++) {
  testedSeeds++;
  
  const rng = new XORShift32(seed >>> 0);
  const bytes = rng.nextBytes(16);
  
  if (bytesMatch(bytes, firstUUIDBytes)) {
    console.log(`\n✓✓✓ FOUND SEED: ${seed}`);
    console.log(`Tested ${testedSeeds.toLocaleString()} seeds\n`);
    
    const rng2 = new XORShift32(seed >>> 0);
    rng2.nextBytes(16);
    const nextBytes = rng2.nextBytes(16);
    const secondUUID = bytesToUUID(nextBytes);
    
    console.log(`Second UUID: ${secondUUID}`);
    
    try {
      const result = execSync(
        `bash ./openssl_auto_decrypt.sh "${encFile}" "${secondUUID}" 2>&1`,
        { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
      );
      
      if (isValidText(result)) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`\n🎉 SUCCESS in ${elapsed}s!\n`);
        console.log(result.substring(0, 300));
        process.exit(0);
      }
    } catch (e) {
      // continue
    }
  }
  
  if (testedSeeds % 1000000 === 0) {
    const rate = (testedSeeds / (Date.now() - startTime) * 1000).toFixed(0);
    console.log(`Tested ${testedSeeds.toLocaleString()} (${rate}/sec)`);
  }
}
