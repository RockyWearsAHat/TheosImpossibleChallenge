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

console.log('🔬 Single-Byte Mutation Search\n');
console.log(`Testing: 16 * 256 = 4,096 single-byte variations\n`);

const bytes = firstUUID.split('-').join('').match(/.{2}/g).map(x => parseInt(x, 16));

let tested = 0;

// Test each byte position
for (let pos = 0; pos < 16; pos++) {
  for (let val = 0; val < 256; val++) {
    const mutated = [...bytes];
    mutated[pos] = val;
    
    const uuid = mutated.map((b, i) => {
      const hex = b.toString(16).padStart(2, '0');
      if (i === 3) return hex + '-';
      if (i === 5) return hex + '-';
      if (i === 7) return hex + '-';
      if (i === 9) return hex + '-';
      return hex;
    }).join('').split('').slice(0, -1).join('');
    
    const formatted = `${uuid.substring(0, 8)}-${uuid.substring(8, 12)}-${uuid.substring(12, 16)}-${uuid.substring(16, 20)}-${uuid.substring(20)}`;
    
    tested++;
    
    try {
      const result = execSync(
        `bash ./openssl_auto_decrypt.sh "${encFile}" "${formatted}" 2>&1`,
        { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, timeout: 500 }
      );
      
      if (isValidText(result)) {
        console.log(`\n✓✓✓ FOUND!\n`);
        console.log(`UUID: ${formatted}`);
        console.log(`\nDecrypted:\n${result.substring(0, 400)}\n`);
        process.exit(0);
      }
    } catch (e) {
      // continue
    }
  }
  
  console.log(`Byte position ${pos}/16 complete (${tested} tested)`);
}

console.log(`\n✗ No match found in ${tested} variations`);
