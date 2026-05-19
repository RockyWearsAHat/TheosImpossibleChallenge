import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const encFile = 'impossible-challenge.txt.enc';

let tested = 0;
let startTime = Date.now();

async function tryDecrypt(uuid) {
  tested++;
  try {
    const { stdout, stderr } = await execAsync(
      `bash ./openssl_auto_decrypt.sh "${encFile}" "${uuid}" 2>&1`,
      { timeout: 1000, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    );
    
    // Check if output contains valid ASCII/UTF-8 text
    // Valid UTF-8 should have printable characters, not random bytes
    const output = stdout || stderr;
    
    // Count readable characters (ASCII 32-126 + whitespace + common UTF-8)
    let readableChars = 0;
    for (let i = 0; i < Math.min(output.length, 200); i++) {
      const code = output.charCodeAt(i);
      if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) {
        readableChars++;
      }
    }
    
    const readability = readableChars / Math.min(output.length, 200);
    
    // If > 80% of first 200 chars are readable, it's likely valid
    if (readability > 0.8 && output.length > 20) {
      return { success: true, content: output };
    }
    
    return { success: false, content: null };
  } catch (e) {
    return { success: false, content: null };
  }
}

function generateVariantUUIDs(baseUUID, range = 5000) {
  const uuids = [];
  const parts = baseUUID.split('-');
  
  // Vary the first 8 hex digits (most likely to change between two quick calls)
  const base = parseInt(parts[0], 16);
  for (let i = 0; i < range; i++) {
    const newFirst = (base + i).toString(16).padStart(8, '0');
    const newUUID = `${newFirst}-${parts[1]}-${parts[2]}-${parts[3]}-${parts[4]}`;
    uuids.push(newUUID);
  }
  
  return uuids;
}

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';

console.log('Brute forcing with PROPER validation (checking for readable text)...\n');

const candidates = generateVariantUUIDs(firstUUID, 10000);

for (const uuid of candidates) {
  const result = await tryDecrypt(uuid);
  
  if (result.success) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n✓✓✓ SUCCESS! Found UUID: ${uuid}`);
    console.log(`Tested ${tested} UUIDs in ${elapsed}s`);
    console.log(`\nDecrypted content:\n${result.content.substring(0, 500)}`);
    process.exit(0);
  }
  
  if (tested % 200 === 0) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    const rate = (tested / (Date.now() - startTime) * 1000).toFixed(0);
    console.log(`Tested ${tested} (${rate} UUIDs/sec) - elapsed: ${elapsed}s`);
  }
}

console.log(`\n✗ Tested ${tested} variants without finding valid decryption.`);
