/**
 * SONIQ — Offline / Static Database Configuration Verification
 *
 * Verifies local and MongoDB Atlas connection string configurations statically.
 * Strictly READ-ONLY: Never connects to or modifies any local or remote database.
 * Strictly SECURE: Never prints, logs, or exposes passwords.
 */

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Load environment from backend/.env
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const TARGET_DB = 'vasufy';

function maskUri(uri) {
  if (!uri) return '';
  try {
    const parsed = new URL(uri);
    if (parsed.password) {
      parsed.password = '********';
    }
    return parsed.toString();
  } catch {
    return uri.replace(/(\/\/[^:]+:)([^@]+)@([^/?]+)/, '$1********@$3');
  }
}

function normalizeMongoUri(rawUri, targetDb = TARGET_DB) {
  if (!rawUri || !rawUri.trim()) return '';
  const trimmed = rawUri.trim();
  try {
    const parsed = new URL(trimmed);
    const pathname = (parsed.pathname || '').trim();
    if (!pathname || pathname === '/' || pathname.toLowerCase() === '/test') {
      parsed.pathname = '/' + targetDb;
    }
    return parsed.toString();
  } catch {
    if (!trimmed.includes(`/${targetDb}`)) {
      return trimmed.replace(/\/(\?|$)/, `/${targetDb}$1`);
    }
    return trimmed;
  }
}

function staticallyAuditUri(rawUri, label, expectedEnv) {
  const issues = [];
  const findings = [];

  if (!rawUri || !rawUri.trim()) {
    return {
      label,
      configured: false,
      maskedUri: '(Not configured)',
      valid: false,
      issues: ['Environment variable is not set or empty'],
      findings: [],
    };
  }

  const trimmed = rawUri.trim();
  const normalized = normalizeMongoUri(trimmed, TARGET_DB);
  const masked = maskUri(normalized);

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (err) {
    issues.push(`Malformed URI syntax: ${err.message}`);
    return {
      label,
      configured: true,
      maskedUri: maskUri(trimmed),
      valid: false,
      issues,
      findings,
    };
  }

  const protocol = parsed.protocol;
  const isSrv = protocol === 'mongodb+srv:';
  const isStandard = protocol === 'mongodb:';

  if (!isSrv && !isStandard) {
    issues.push(`Invalid protocol: expected mongodb: or mongodb+srv:, got ${protocol}`);
  } else {
    findings.push(`Protocol: ${protocol.replace(':', '')} (valid)`);
  }

  // Host verification
  if (!parsed.hostname) {
    issues.push('Missing hostname in connection string');
  } else {
    findings.push(`Host: ${parsed.hostname}`);
  }

  // Database verification
  const originalPath = (parsed.pathname || '').replace(/^\//, '');
  if (!originalPath || originalPath === 'test') {
    findings.push(`Database: Automatically normalized to '${TARGET_DB}' (was '${originalPath || 'empty'}')`);
  } else if (originalPath === TARGET_DB) {
    findings.push(`Database: Explicitly targets '${TARGET_DB}' (valid)`);
  } else {
    findings.push(`Database: Specified '${originalPath}' (SONIQ production enforces '${TARGET_DB}')`);
  }

  // Authentication check (without printing password)
  const hasUser = Boolean(parsed.username);
  const hasPass = Boolean(parsed.password);

  if (expectedEnv === 'production' || isSrv) {
    if (!hasUser || !hasPass) {
      issues.push('Production Atlas requires username and password in connection string');
    } else {
      findings.push(`Auth: User '${parsed.username}' with secured credentials (pass: [PROTECTED])`);
    }
  } else {
    findings.push(hasUser ? `Auth: User '${parsed.username}'` : 'Auth: No authentication required for local instance');
  }

  // Query parameter inspection
  const searchParams = parsed.searchParams;
  if (isSrv) {
    if (searchParams.get('retryWrites') !== 'true') {
      findings.push('Recommendation: Consider appending retryWrites=true for Atlas resilience');
    }
  }

  return {
    label,
    configured: true,
    maskedUri: masked,
    valid: issues.length === 0,
    issues,
    findings,
    isLocal: parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1',
  };
}

function runAudit() {
  console.log('='.repeat(75));
  console.log('  SONIQ — Static Database Configuration Verification');
  console.log('  [Mode: 100% Offline | Zero Network Calls | Zero Mutations | Passwords Masked]');
  console.log('='.repeat(75));

  // 1. Audit Local Config
  const localRaw = process.env.LOCAL_MONGODB_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/vasufy?directConnection=true';
  const localAudit = staticallyAuditUri(localRaw, 'Local Development (Preserved)', 'development');

  console.log(`\n1. LOCAL ENVIRONMENT CONFIGURATION`);
  console.log('-'.repeat(50));
  console.log(`  Target:           ${localAudit.label}`);
  console.log(`  Connection URI:   ${localAudit.maskedUri}`);
  console.log(`  Status:           ${localAudit.valid ? '✓ VALID & PRESERVED' : '✗ INVALID'}`);
  for (const f of localAudit.findings) {
    console.log(`    • ${f}`);
  }
  for (const issue of localAudit.issues) {
    console.log(`    ! Issue: ${issue}`);
  }

  // 2. Audit Production / Atlas Config
  const atlasRaw = process.env.MONGODB_ATLAS_URI || process.env.ATLAS_MONGODB_URI;
  const atlasAudit = staticallyAuditUri(atlasRaw, 'MongoDB Atlas (Production)', 'production');

  console.log(`\n2. MONGODB ATLAS PRODUCTION CONFIGURATION`);
  console.log('-'.repeat(50));
  console.log(`  Target:           ${atlasAudit.label}`);
  console.log(`  Connection URI:   ${atlasAudit.maskedUri}`);

  if (!atlasAudit.configured) {
    console.log(`  Status:           PENDING USER ATLAS URI`);
    console.log(`\n  How to securely provide your Atlas URI locally:`);
    console.log(`  Option A (Recommended): Add to backend/.env (protected by .gitignore):`);
    console.log(`    MONGODB_ATLAS_URI="mongodb+srv://<username>:<password>@cluster0.xxxx.mongodb.net/vasufy?retryWrites=true&w=majority"`);
    console.log(`\n  Option B: Export in your active terminal session:`);
    console.log(`    export MONGODB_ATLAS_URI="mongodb+srv://<username>:<password>@cluster0.xxxx.mongodb.net/vasufy?retryWrites=true&w=majority"`);
  } else {
    console.log(`  Status:           ${atlasAudit.valid ? '✓ VALID & READY' : '✗ HAS CONFIGURATION ISSUES'}`);
    for (const f of atlasAudit.findings) {
      console.log(`    • ${f}`);
    }
    for (const issue of atlasAudit.issues) {
      console.log(`    ! Issue: ${issue}`);
    }
  }

  console.log('\n' + '='.repeat(75));
  console.log(`  Verification Summary:`);
  console.log(`  • Local Database Config : ${localAudit.valid ? 'PRESERVED & INTACT' : 'NEEDS ATTENTION'}`);
  console.log(`  • Production Target DB  : vasufy (enforced across all environments)`);
  console.log(`  • Security Protocol     : Passwords masked, 0 network connections made`);
  console.log('='.repeat(75) + '\n');
}

runAudit();
