import { execSync } from 'child_process';

const encFile = 'impossible-challenge.txt.enc';
const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';

// Parse and generate sequential candidates
const hexString = firstUUID.replace(/-/g, '');
const bytes = [];
for (let i = 0; i < hexString.length; i += 2) {
  bytes.push(parseInt(hexString.substring(i, i + 2), 16));
}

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

function isValidText(text) {
  if (!text || text.length < 10) return false;
  
  let readableChars = 0;
  for (let i = 0; i < Math.min(text.length, 300); i++) {
    const code = text.charCodeAt(i);
    // Printable ASCII, newline, tab, or common UTF-8
    if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) {
      readableChars++;
    }
  }
  
  const readability = readableChars / Math.min(text.length, 300);
  return readability > 0.7;
}

console.log('Testing sequential UUID candidates...\n');

for (let i = 1; i <= 50; i++) {
  const newBytes = incrementUUID(bytes, i);
  const uuid = bytesToUUID(newBytes);
  
  try {
    const result = execSync(
      `bash ./openssl_auto_decrypt.sh "${encFile}" "${uuid}" 2>&1`,
      { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    );
    
    if (isValidText(result)) {
      console.log(`✓✓✓ FOUND IT! UUID: ${uuid}`);
      console.log(`\nDecrypted content:\n${result.substring(0, 500)}`);
      process.exit(0);
    }
  } catch (e) {
    // Bad decrypt, continue
  }
  
  if (i % 10 === 0) {
    console.log(`Tested ${i} candidates...`);
  }
}

console.log(`\n✗ No valid decryption found in first 50 sequential increments`);
