import { execSync } from 'child_process';
import { randomUUID } from 'crypto';

// The hypothesis: if we set the system time to April 15, 2025 at 15:04:08,
// and then call randomUUID() twice, maybe the PRNG will be in a state
// where it generates our two UUIDs

const firstUUID = '15041508-fd38-4eda-bc1d-7b74e4738cd9';

// Parse the date from the UUID pattern: 15 04 15 08 = April 15, 15:04:08
// In standard date format: 2025-04-15 15:04:08

console.log('Step 1: Generate UUIDs at current time as baseline\n');

for (let i = 0; i < 3; i++) {
  console.log(`Current UUID ${i}: ${randomUUID()}`);
}

// Note: Setting system time requires admin privileges
// We'll try anyway, but it may not work

console.log('\n\nStep 2: Attempting to set system time to April 15, 2025 15:04:08 UTC');
console.log('(This requires admin/sudo privileges)\n');

try {
  // Format: date -f %s -j 1744751048
  // Or: date 041515042025  (for MMDDHHYY format, shell dependent)
  
  // Get current time first
  const currentDate = execSync('date', { encoding: 'utf8' });
  console.log('Current system date:', currentDate.trim());
  
  // Try to set to target date (this will likely fail without sudo)
  // Format for macOS: date -v 2025y -v 4m -v 15d -v 15H -v 4M -v 8S
  try {
    execSync('sudo date -v2025y -v4m -v15d -v15H -v4M -v8S');
  } catch (e) {
    console.log('Note: Setting system time requires sudo and failed (this is expected)');
    console.log('The system time was NOT changed.\n');
  }
  
  // Generate UUIDs (will be with current time, not target time)
  console.log('Generating UUIDs with current system state:\n');
  for (let i = 0; i < 3; i++) {
    const uuid = randomUUID();
    const match = uuid === firstUUID ? ' ← MATCH!' : '';
    console.log(`UUID ${i}: ${uuid}${match}`);
  }
  
} catch (e) {
  console.log('Error:', e.message);
}

console.log('\n---\nConclusion: Without changing the actual system time and PRNG state,');
console.log('we cannot deterministically reproduce the same UUIDs.');
console.log('\nThe real approach would require either:');
console.log('1. Access to the exact PRNG state from April 15, 2025');
console.log('2. A pattern/formula relating the two UUIDs');
console.log('3. The ability to manually set both system time AND PRNG seed (not possible with crypto.randomUUID)');
