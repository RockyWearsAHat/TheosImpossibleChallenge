import { execSync } from 'child_process';

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';
const encFile = 'impossible-challenge.txt.enc';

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

console.log('🎯 Final Comprehensive UUID Search\n');

const parts = firstUUID.split('-');
let tested = 0;
let batchSize = 50000;

// UUID v4 format: 15041508-fd38-4eda-bc1d-7b74e4738cd9
// Parts: [0]=timestamp_hi [1]=timestamp_mid [2]=timestamp_lo_version [3]=clock_variant [4]=node

// Strategy: The random parts are in [2] (lower 12 bits), [3] (6 bits variant + 10 bits clock), and [4]
// For sequential UUIDs generated close in time, [0] and [1] likely stay same
// [2], [3], [4] contain most randomness

console.log('Testing variants of sections [3] and [4] (the random parts):\n');

const p0 = parts[0]; // likely constant
const p1 = parts[1]; // likely constant  
const p2 = parts[2]; // version bits stay same
const p3_base = parseInt(parts[3], 16);
const p4_base = parseInt(parts[4], 16);

const startTime = Date.now();

// Test variations in a systematic grid
for (let d3 = 1; d3 < 50000; d3++) {
  for (let d4 = 0; d4 < 10; d4++) {
    const p3_new = ((p3_base + d3) >>> 0) % 0x10000;
    const p4_new = ((p4_base + d4) >>> 0).toString(16).padStart(12, '0');
    
    const testUUID = `${p0}-${p1}-${p2}-${p3_new.toString(16).padStart(4, '0')}-${p4_new}`;
    tested++;
    
    try {
      const result = execSync(
        `bash ./openssl_auto_decrypt.sh "${encFile}" "${testUUID}" 2>&1`,
        { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, timeout: 500 }
      );
      
      if (isValidText(result)) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`\n✓✓✓ SUCCESS in ${elapsed}s!`);
        console.log(`\nUUID: ${testUUID}`);
        console.log(`\nContent:\n${result.substring(0, 400)}`);
        process.exit(0);
      }
    } catch (e) {
      // continue
    }
  }
  
  if (d3 % 5000 === 0) {
    const rate = (tested / (Date.now() - startTime) * 1000).toFixed(0);
    console.log(`Tested ${tested.toLocaleString()} (${rate}/sec)`);
  }
}

console.log(`\n✗ No match found in ${tested.toLocaleString()} tests`);
