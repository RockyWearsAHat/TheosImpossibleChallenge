import { execSync } from 'child_process';

const encFile = 'impossible-challenge.txt.enc';
const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';

function isValidText(text) {
  if (!text || text.length < 10) return false;
  let readableChars = 0;
  for (let i = 0; i < Math.min(text.length, 300); i++) {
    const code = text.charCodeAt(i);
    if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) {
      readableChars++;
    }
  }
  return readableChars / Math.min(text.length, 300) > 0.7;
}

const parts = firstUUID.split('-');
let tested = 0;

console.log('Strategy 1: Varying the middle section (likely most random)...\n');

// Vary the second and third parts most aggressively (most likely to change)
for (let i = 0; i < 200; i++) {
  for (let j = 0; j < 50; j++) {
    const p1Num = (parseInt(parts[1], 16) + i) & 0xFFFF;
    const p2Num = (parseInt(parts[2], 16) + j) & 0xFFFF;
    
    // Keep version bits (0100 for v4)
    const p2WithVersion = (p2Num & 0x0FFF) | 0x4000;
    
    const uuid = `${parts[0]}-${p1Num.toString(16).padStart(4, '0')}-${p2WithVersion.toString(16).padStart(4, '0')}-${parts[3]}-${parts[4]}`;
    tested++;
    
    try {
      const result = execSync(
        `bash ./openssl_auto_decrypt.sh "${encFile}" "${uuid}" 2>&1`,
        { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
      );
      
      if (isValidText(result)) {
        console.log(`\n✓✓✓ FOUND IT! UUID: ${uuid}`);
        console.log(`\nDecrypted content:\n${result.substring(0, 500)}`);
        process.exit(0);
      }
    } catch (e) {
      // continue
    }
    
    if (tested % 500 === 0) {
      console.log(`Tested ${tested}...`);
    }
  }
}

console.log(`\nTested ${tested} combinations without success`);
console.log('\nTrying strategy 2: Varying the last section (random bits)...\n');

tested = 0;

// Try varying the last section most aggressively
for (let i = 0; i < 500; i++) {
  const p4Num = (parseInt(parts[3], 16) + i) & 0xFFFF;
  const p4WithVariant = (p4Num & 0x3FFF) | 0x8000; // variant bits 10
  
  const uuid = `${parts[0]}-${parts[1]}-${parts[2]}-${p4WithVariant.toString(16).padStart(4, '0')}-${parts[4]}`;
  tested++;
  
  try {
    const result = execSync(
      `bash ./openssl_auto_decrypt.sh "${encFile}" "${uuid}" 2>&1`,
      { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    );
    
    if (isValidText(result)) {
      console.log(`\n✓✓✓ FOUND IT! UUID: ${uuid}`);
      console.log(`\nDecrypted content:\n${result.substring(0, 500)}`);
      process.exit(0);
    }
  } catch (e) {
    // continue
  }
  
  if (tested % 100 === 0) {
    console.log(`Tested ${tested}...`);
  }
}

console.log(`\nTested ${tested} more combinations without success`);
