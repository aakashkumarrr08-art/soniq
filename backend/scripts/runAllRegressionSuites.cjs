const { execSync } = require('child_process');

console.log('=== RUNNING PHASE 5 REGRESSION SUITE ===\n');

try {
  console.log('[1/4] Running testEraDiscoverySuite.cjs...');
  const out1 = execSync('node backend/scripts/testEraDiscoverySuite.cjs', { cwd: '/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY', encoding: 'utf-8' });
  console.log(out1);
} catch (e) {
  console.error('Error in testEraDiscoverySuite:', e.stdout || e.message);
  process.exit(1);
}

try {
  console.log('[2/4] Running testEraCardSyncSuite.cjs...');
  const out2 = execSync('node backend/scripts/testEraCardSyncSuite.cjs', { cwd: '/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY', encoding: 'utf-8' });
  console.log(out2);
} catch (e) {
  console.error('Error in testEraCardSyncSuite:', e.stdout || e.message);
  process.exit(1);
}

try {
  console.log('[3/4] Running verifyLivePlaybackAuthorization.cjs...');
  const out3 = execSync('node backend/scripts/verifyLivePlaybackAuthorization.cjs', { cwd: '/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY', encoding: 'utf-8' });
  console.log(out3);
} catch (e) {
  console.error('Error in verifyLivePlaybackAuthorization:', e.stdout || e.message);
  process.exit(1);
}

try {
  console.log('[4/4] Running frontend build (vite build)...');
  const out4 = execSync('npm run build', { cwd: '/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY', encoding: 'utf-8' });
  console.log(out4);
} catch (e) {
  console.error('Error in npm run build:', e.stdout || e.message);
  process.exit(1);
}

console.log('=== ALL PHASE 5 REGRESSION CHECKS PASSED SUCCESSFULLY ===');
