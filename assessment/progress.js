/**
 * PROJECT ATLAS — Level Progression, Local Results Persistence & Packed Unsealing
 *
 * Supports a two-tier workflow:
 *   1. Local Light Validator (100% offline on candidate laptops):
 *      - Keeps Levels 2-4 packed in `assessment/level-0X/sealed.atlas.enc` as a progressive
 *        spoiler guard so candidates focus on one task at a time.
 *      - Records pass/override results and metrics in Git-tracked `assessment/results.json`.
 *      - Unlocks the next level immediately on pass (or transparent `--override --reason`).
 *   2. Private Heavy Evaluator (interviewer-side post-submission audit):
 *      - Re-evaluates submitted Git repositories in bulk against the canonical physics engine
 *        and hidden scenarios, and can also verify Ed25519-signed receipts when used.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');
export const ASSESSMENT_DIR = __dirname;
export const PUBLIC_KEY_PATH = path.join(ASSESSMENT_DIR, 'public-key.pem');
export const UNLOCKS_PATH = path.join(ASSESSMENT_DIR, '.atlas-unlocks.json');
export const RESULTS_PATH = path.join(ASSESSMENT_DIR, 'results.json');

export const LEVEL_METADATA = [
  {
    level: 1,
    slug: 'level-01',
    title: 'First Operation',
    timeMinutes: 35,
    objective: 'Understand the codebase (or protocol) and implement a reliable baseline pick-and-place mission controller in any language.',
    criteria: [
      'Pick up designated energy module (EM-01)',
      'Place within documented destination tolerance',
      'Zero collisions or constraint violations',
      'Clean gripper release and reproducible reset',
    ],
  },
  {
    level: 2,
    slug: 'level-02',
    title: 'The Unexpected Obstacle',
    timeMinutes: 45,
    objective: 'Adapt the controller to detect and safely navigate around workspace obstacles across varied layouts.',
    criteria: [
      'Succeed in supplied obstacle scenarios (barrier + tall pillar)',
      'Baseline mission remains functional',
      'Zero collisions; no obstacle bypass or constraint tampering',
      'Generalize to unseen obstacle layouts (verified in final review)',
    ],
  },
  {
    level: 3,
    slug: 'level-03',
    title: 'The Efficiency Challenge',
    timeMinutes: 45,
    objective: 'Benchmark against your Level 2 baseline and improve efficiency while preserving reliability and physical limits.',
    criteria: [
      'Maintain 100% mission success and all physical limits across benchmark suite',
      'Measure and compare before/after performance reproducibly',
      'Explain your engineering hypothesis, metrics, and trade-offs',
    ],
  },
  {
    level: 4,
    slug: 'level-04',
    title: 'The Black Box',
    timeMinutes: 40,
    objective: 'Build a persistent shift-handover context system (any format/language) from imperfect shift records and prepare for fresh-session continuity.',
    criteria: [
      'Context persists across restarts in candidate/black-box/',
      'Relevant findings are retrievable and traceable to shift records/source files',
      'Verified facts and outdated/contradicted claims are clearly distinguished',
      'Fresh session can continue work without repeating debunked hypotheses',
    ],
  },
];

/**
 * Derive the local spoiler-guard packing key for a level bundle (levels 2..4).
 * NOTE: Local packing prevents accidental spoilers during offline candidate work;
 * true security & hidden tests live strictly in the private heavy evaluator.
 */
export function deriveLocalPackKey(level) {
  return crypto
    .createHash('sha256')
    .update(`PROJECT-ATLAS::LOCAL-PACK-V1::LEVEL-${level}`)
    .digest('hex');
}

export function serializeReceiptPayload(payload) {
  return JSON.stringify({
    candidateId: payload.candidateId || 'local',
    passedLevel: payload.passedLevel,
    unlockedLevel: payload.unlockedLevel,
    issuedAt: payload.issuedAt,
    evaluatorVersion: payload.evaluatorVersion || '1.0.0',
    digest: payload.digest || '',
  });
}

export function verifyUnlockReceipt(receipt, publicKeyPem = null) {
  if (!receipt || !receipt.payload || !receipt.signature) {
    return { valid: false, reason: 'Missing receipt payload or signature.' };
  }
  const pem = publicKeyPem || (fs.existsSync(PUBLIC_KEY_PATH) ? fs.readFileSync(PUBLIC_KEY_PATH, 'utf8') : null);
  if (!pem) {
    return { valid: false, reason: 'Evaluator public key (assessment/public-key.pem) not found.' };
  }
  try {
    const data = Buffer.from(serializeReceiptPayload(receipt.payload), 'utf8');
    const sig = Buffer.from(receipt.signature, 'base64');
    const ok = crypto.verify(null, data, pem, sig);
    return ok ? { valid: true } : { valid: false, reason: 'Invalid Ed25519 signature.' };
  } catch (err) {
    return { valid: false, reason: `Signature verification error: ${err.message}` };
  }
}

export function readResultsFile(repoRoot = REPO_ROOT) {
  const resultsPath = path.join(repoRoot, 'assessment', 'results.json');
  if (!fs.existsSync(resultsPath)) {
    return { schemaVersion: 1, levels: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
    return { schemaVersion: 1, levels: {}, ...parsed };
  } catch {
    return { schemaVersion: 1, levels: {} };
  }
}

export function saveLocalLevelResult(level, record, repoRoot = REPO_ROOT) {
  const resultsPath = path.join(repoRoot, 'assessment', 'results.json');
  const store = readResultsFile(repoRoot);
  store.updatedAt = new Date().toISOString();
  store.levels[String(level)] = record;
  fs.mkdirSync(path.dirname(resultsPath), { recursive: true });
  fs.writeFileSync(resultsPath, JSON.stringify(store, null, 2), 'utf8');
  return store;
}

/**
 * Load current level progression combining local `assessment/results.json`
 * and any cryptographically verified `.atlas-unlocks.json` receipts.
 */
export function getProgressState(repoRoot = REPO_ROOT) {
  const assessmentDir = path.join(repoRoot, 'assessment');
  const pubKeyPath = path.join(assessmentDir, 'public-key.pem');
  const unlocksPath = path.join(assessmentDir, '.atlas-unlocks.json');
  const pem = fs.existsSync(pubKeyPath) ? fs.readFileSync(pubKeyPath, 'utf8') : null;

  const completedLevels = new Set();
  const overriddenLevels = new Set();
  const unlockedLevels = new Set([1]);
  const verifiedReceipts = [];
  const rejectedReceipts = [];

  // 1. Read local Git-tracked results.json (written by local light validator)
  const localResults = readResultsFile(repoRoot);
  for (const [lvlStr, rec] of Object.entries(localResults.levels || {})) {
    const lvl = Number(lvlStr);
    if (!Number.isInteger(lvl) || lvl < 1 || lvl > 4) continue;
    if (rec?.status === 'passed') {
      completedLevels.add(lvl);
      if (lvl < 4) unlockedLevels.add(lvl + 1);
    } else if (rec?.status === 'override') {
      completedLevels.add(lvl);
      overriddenLevels.add(lvl);
      if (lvl < 4) unlockedLevels.add(lvl + 1);
    }
  }

  // 2. Also verify any Ed25519 receipts if present (evaluator server / official unlock mode)
  if (fs.existsSync(unlocksPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(unlocksPath, 'utf8'));
      const receipts = Array.isArray(raw.receipts) ? raw.receipts : [];
      for (const r of receipts) {
        const check = verifyUnlockReceipt(r, pem);
        if (check.valid) {
          verifiedReceipts.push(r);
          if (Number.isInteger(r.payload.passedLevel)) completedLevels.add(r.payload.passedLevel);
          if (Number.isInteger(r.payload.unlockedLevel) && r.payload.unlockedLevel <= 4) {
            unlockedLevels.add(r.payload.unlockedLevel);
          }
        } else {
          rejectedReceipts.push({ receipt: r, reason: check.reason });
        }
      }
    } catch (err) {
      rejectedReceipts.push({ reason: `Malformed unlocks file: ${err.message}` });
    }
  }

  const levels = LEVEL_METADATA.map((meta) => {
    const unlocked = unlockedLevels.has(meta.level);
    const completed = completedLevels.has(meta.level);
    const overridden = overriddenLevels.has(meta.level);
    const briefPath = path.join(assessmentDir, meta.slug, 'README.md');
    const briefAvailable = unlocked && fs.existsSync(briefPath);
    return {
      ...meta,
      unlocked,
      completed,
      overridden,
      localResult: localResults.levels?.[String(meta.level)] || null,
      briefAvailable,
      briefExcerpt: briefAvailable ? fs.readFileSync(briefPath, 'utf8').slice(0, 1200) : null,
    };
  });

  const highestUnlocked = Math.max(...unlockedLevels);
  const currentLevel = levels.find((l) => l.unlocked && !l.completed)?.level || highestUnlocked;

  return {
    currentLevel,
    highestUnlocked,
    completedLevels: [...completedLevels].sort((a, b) => a - b),
    overriddenLevels: [...overriddenLevels].sort((a, b) => a - b),
    unlockedLevels: [...unlockedLevels].sort((a, b) => a - b),
    verifiedReceiptCount: verifiedReceipts.length,
    tamperDetected: rejectedReceipts.length > 0,
    rejectedReceipts,
    levels,
  };
}

/**
 * Unpack an AES-256-GCM sealed level bundle into the candidate workspace.
 * Supports both local spoiler-guard key (when `releaseKeyHex` omitted on local-packed bundles)
 * and explicit evaluator-issued `releaseKeyHex`.
 */
export function unsealLevelBundle(level, releaseKeyHex = null, repoRoot = REPO_ROOT) {
  const slug = `level-0${level}`;
  const sealedPath = path.join(repoRoot, 'assessment', slug, 'sealed.atlas.enc');
  if (!fs.existsSync(sealedPath)) {
    return { ok: false, reason: `Sealed bundle not found at ${sealedPath}` };
  }
  try {
    const sealed = JSON.parse(fs.readFileSync(sealedPath, 'utf8'));
    const keyHex = releaseKeyHex || (sealed.mode === 'local-pack' ? deriveLocalPackKey(level) : null);
    if (!keyHex) {
      return { ok: false, reason: `Level ${level} requires an evaluator release key.` };
    }
    const key = Buffer.from(keyHex, 'hex');
    const iv = Buffer.from(sealed.iv, 'base64');
    const tag = Buffer.from(sealed.tag, 'base64');
    const ciphertext = Buffer.from(sealed.ciphertext, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const bundle = JSON.parse(plaintext);

    const extracted = [];
    for (const file of bundle.files || []) {
      const targetPath = path.resolve(repoRoot, file.path);
      if (!targetPath.startsWith(path.resolve(repoRoot) + path.sep)) {
        throw new Error(`Unsafe bundle path rejected: ${file.path}`);
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, file.content, 'utf8');
      extracted.push(file.path);
    }

    const lockedNote = path.join(repoRoot, 'assessment', slug, 'LOCKED.md');
    if (fs.existsSync(lockedNote)) fs.unlinkSync(lockedNote);

    return { ok: true, extracted };
  } catch (err) {
    return { ok: false, reason: `Failed to unseal level ${level}: ${err.message}` };
  }
}

export function applyEvaluatorUnlock(receipt, releaseKeyHex = null, repoRoot = REPO_ROOT) {
  const pubKeyPath = path.join(repoRoot, 'assessment', 'public-key.pem');
  const pem = fs.existsSync(pubKeyPath) ? fs.readFileSync(pubKeyPath, 'utf8') : null;
  const check = verifyUnlockReceipt(receipt, pem);
  if (!check.valid) {
    return { ok: false, reason: `Receipt rejected: ${check.reason}` };
  }

  const unlocksPath = path.join(repoRoot, 'assessment', '.atlas-unlocks.json');
  let store = { receipts: [] };
  if (fs.existsSync(unlocksPath)) {
    try {
      store = JSON.parse(fs.readFileSync(unlocksPath, 'utf8'));
      if (!Array.isArray(store.receipts)) store.receipts = [];
    } catch {
      store = { receipts: [] };
    }
  }

  store.receipts = store.receipts.filter(
    (r) => r?.payload?.passedLevel !== receipt.payload.passedLevel
  );
  store.receipts.push(receipt);
  fs.writeFileSync(unlocksPath, JSON.stringify(store, null, 2), 'utf8');

  let unsealResult = null;
  if (receipt.payload.unlockedLevel && receipt.payload.unlockedLevel <= 4) {
    unsealResult = unsealLevelBundle(receipt.payload.unlockedLevel, releaseKeyHex, repoRoot);
  }

  return { ok: true, unsealResult, progress: getProgressState(repoRoot) };
}
