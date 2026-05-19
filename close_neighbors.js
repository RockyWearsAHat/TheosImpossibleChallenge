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

const parts = firstUUID.split('-');

console.log('🔍 Systematic UUID neighborhood search\n');

let tested = 0;
let found = false;

// Strategy 1: Flip individual nibbles (hex digits)
console.log('Strategy 1: Flipping individual hex digits\n');

for (let pos = 0; pos < firstUUID.length && !found; pos++) {
  if (parts.join('-')[pos] === '-') continue;
  
  for (let digit = 0; digit < 16; digit++) {
    const original = firstUUID[pos];
    if (original === '-') continue;
    
    const replaced = firstUUID.substring(0, pos) + digit.toString(16) + firstUUID.substring(pos + 1);
    const newUUID = replaced.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
    tested++;
    
    try {
      const result = execSync(
        `bash ./openssl_auto_decrypt.sh "${encFile}" "${newUUID}" 2>&1`,
        { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, timeout: 1000 }
      );
      
      if (isValidText(result)) {
        console.log(`\n✓✓✓ FOUND: ${newUUID}`);
        console.log(`\nDecrypted:\n${result.substring(0, 500)}`);
        found = true;
        process.exit(0);
      }
    } catch (e) {
      // continue
    }
  }
}

if (!found) {
  console.log(`Tested ${tested} single-digit variations - no match\n`);
  
  // Strategy 2: Vary entire sections by +/- 1
  console.log('Strategy 2: Incrementing each 32-bit section\n');
  
  const sections = [parts[0], parts[1], parts[2], parts[3], parts[4]];
  
  for (let sec = 0; sec < sections.length && !found; sec++) {
    const num = parseInt(sections[sec], 16);
    
    // Try +1 to +1000
    for (let delta = 1; delta <= 1000; delta++) {
      const newNum = ((num + delta) >>> 0).toString(16).padStart(sections[sec].length, '0');
      const newParts = [...sections];
      newParts[sec] = newNum;
      const newUUID = newParts.join('-');
      tested++;
      
      try {
        const result = execSync(
          `bash ./openssl_auto_decrypt.sh "${encFile}" "${newUUID}" 2>&1`,
          { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, timeout: 1000 }
        );
        
        if (isValidText(result)) {
          console.log(`\n✓✓✓ FOUND: ${newUUID}`);
          console.log(`\nDecrypted:\n${result.substring(0, 500)}`);
          found = true;
          process.exit(0);
        }
      } catch (e) {
        // continue
      }
      
      if (tested % 10000 === 0) {
        console.log(`Tested ${tested}...`);
      }
    }
  }
  
  console.log(`\nTested ${tested} variations - no match found`);
  console.log('\nThe second UUID is likely NOT a simple arithmetic variation of the first.');
  console.log('Need a different approach or additional clues.');
}
