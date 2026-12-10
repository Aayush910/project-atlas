#!/usr/bin/env node
/**
 * PROJECT ATLAS — Local Light Validator (100% Offline, Python & JS Equal Support)
 *
 * 3-Level 180-Minute Assessment:
 *   - Level 1: baseline pick-and-place + clean-reset repeatability
 *   - Level 2: baseline + obstacle_barrier + obstacle_pillar_shifted + obstacle_inner_block + soak_test_fault
 *   - Level 3: full 6-scenario suite (incl. efficiency_corridor & soak_test_fault) + Black Box handover check
 *
 * Saves pass results to Git-tracked `assessment/results.json` and unpacks the next level locally.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  MAX_LEVEL,
  getProgressState,
  saveLocalLevelResult,
  unsealLevelBundle,
} from '../assessment/progress.js';
import { REPO_ROOT, loadScenario, parseArgs } from './scenarios.js';
import { executeCandidateController, loadCandidateConfig } from './runner.js';

async function checkScenario(id, seed, label) {
  const sc = loadScenario(id, REPO_ROOT);
  if (!sc) {
    return {
      name: label || `${id} (seed=${seed})`,
      scenarioId: id,
      seed,
      passed: false,
      details: `Scenario "${id}" not found in scenarios/public/.`,
      metrics: null,
    };
  }
  const run = await executeCandidateController({ scenario: sc, seed, repoRoot: REPO_ROOT });
  const passed = Boolean(!run.runtimeError && run.missionStatus.success);
  const m = run.missionStatus.metrics;
  const details = passed
    ? `PASS (simTime=${m.simTime}s, path=${m.endEffectorPathLength}m, joint=${m.totalJointMovement}rad, cmds=${m.commandCount}, dXY=${(run.missionStatus.placementError.xy * 1000).toFixed(1)}mm)`
    : `FAIL (${run.runtimeError ? run.runtimeError.message : run.missionStatus.reason})`;
  return {
    name: label || `${id} (seed=${seed})`,
    scenarioId: id,
    seed,
    passed,
    details,
    metrics: m,
  };
}

async function checkBlackBoxHandover() {
  const bbDir = path.join(REPO_ROOT, 'candidate', 'black-box');
  const checks = [];

  let corpus = '';
  let storeSummary = '';
  let hasStoreOrFiles = false;

  // 1. Check JS store.js if implemented
  const storePath = path.join(bbDir, 'store.js');
  if (fs.existsSync(storePath)) {
    try {
      const mod = await import(`${pathToFileURL(storePath).href}?t=${Date.now()}`);
      if (mod.BLACK_BOX_STATUS?.implemented === true) {
        const list = typeof mod.listEntries === 'function' ? await mod.listEntries() : null;
        const handover = typeof mod.exportHandover === 'function' ? await mod.exportHandover() : null;
        if (list?.ok && handover?.ok && (list.entries?.length || 0) >= 1) {
          hasStoreOrFiles = true;
          storeSummary = `JS store.js active (${list.entries.length} entries)`;
          corpus += `\n${JSON.stringify(handover)}\n${JSON.stringify(list)}`;
        }
      }
    } catch {
      // Fall through to language-agnostic artifact check
    }
  }

  // 2. Also inspect any language-agnostic persisted files under candidate/black-box/
  const customFiles = fs.existsSync(bbDir)
    ? fs.readdirSync(bbDir).filter((f) => {
        if (f === 'README.md' || f === 'store.js') return false;
        const full = path.join(bbDir, f);
        return fs.statSync(full).isFile() && fs.statSync(full).size >= 80;
      })
    : [];

  if (customFiles.length >= 1) {
    hasStoreOrFiles = true;
    if (!storeSummary) storeSummary = `Persisted handover file(s): ${customFiles.join(', ')}`;
    for (const f of customFiles) {
      const full = path.join(bbDir, f);
      if (fs.statSync(full).size < 256 * 1024) {
        try {
          corpus += `\n${fs.readFileSync(full, 'utf8')}`;
        } catch {
          // ignore binary files
        }
      }
    }
  }

  checks.push({
    name: 'Persistent Black Box handover saved under candidate/black-box/',
    passed: hasStoreOrFiles,
    details: hasStoreOrFiles
      ? storeSummary
      : 'Save your structured handover (e.g., handover.json / handover.md / store.js / Python script + data) under candidate/black-box/.',
  });

  const lower = corpus.toLowerCase();
  const separatesFacts =
    (lower.includes('verified') || lower.includes('confirmed')) &&
    (lower.includes('outdated') || lower.includes('obsolete') || lower.includes('contradict') || lower.includes('false') || lower.includes('incorrect'));
  const hasCitations =
    lower.includes('mc-412') ||
    lower.includes('rec-06') ||
    lower.includes('rec-02') ||
    lower.includes('04_maintenance') ||
    lower.includes('06_raw_fault') ||
    lower.includes('packages/');

  checks.push({
    name: 'Black Box distinguishes verified facts from outdated/false claims with citations',
    passed: hasStoreOrFiles && separatesFacts && hasCitations,
    details: hasStoreOrFiles && separatesFacts && hasCitations
      ? 'Handover separates verified vs outdated/false claims and cites shift records or source files.'
      : 'Ensure your Black Box clearly marks verified facts vs outdated/false claims and cites supporting shift records (e.g., MC-412, REC-02, REC-06) or source files.',
  });

  return checks;
}

async function runLightValidation(level) {
  const checks = [];
  let baselineSummary = null;

  if (level === 1) {
    const r1 = await checkScenario('baseline', 42, 'Baseline pick-and-place (seed=42)');
    const r2 = await checkScenario('baseline', 42, 'Clean-reset repeatability (seed=42)');
    checks.push(r1, r2);
    const repeatable = Boolean(
      r1.passed && r2.passed &&
      r1.metrics?.simTime === r2.metrics?.simTime &&
      r1.metrics?.totalJointMovement === r2.metrics?.totalJointMovement
    );
    checks.push({
      name: 'Deterministic repeatability',
      passed: repeatable,
      details: repeatable ? 'Identical metrics across clean resets.' : 'Runs failed or produced non-deterministic metrics.',
    });
  } else if (level === 2) {
    checks.push(await checkScenario('baseline', 42, 'Regression: baseline'));
    checks.push(await checkScenario('obstacle_barrier', 42, 'Obstacle: central barrier'));
    checks.push(await checkScenario('obstacle_pillar_shifted', 42, 'Obstacle: tall column & rotated module'));
    checks.push(await checkScenario('obstacle_inner_block', 42, 'Obstacle: inner corridor equipment rack'));
    checks.push(await checkScenario('soak_test_fault', 77, 'Fault & Noise: sensor uncertainty + GRIPPER_SLIP_FAULT'));
  } else if (level === 3) {
    const ids = [
      'baseline',
      'obstacle_barrier',
      'obstacle_pillar_shifted',
      'obstacle_inner_block',
      'efficiency_corridor',
      'soak_test_fault',
    ];
    const suite = [];
    for (const id of ids) {
      const seed = id === 'soak_test_fault' ? 77 : 100;
      const r = await checkScenario(id, seed, `Benchmark: ${id}`);
      suite.push(r);
      checks.push(r);
    }

    const baseFile = path.join(REPO_ROOT, 'candidate', 'experiments', 'baseline_metrics.json');
    if (fs.existsSync(baseFile)) {
      try {
        const base = JSON.parse(fs.readFileSync(baseFile, 'utf8'));
        const avgTime = suite.reduce((a, r) => a + (r.metrics?.simTime || 0), 0) / suite.length;
        const avgJoint = suite.reduce((a, r) => a + (r.metrics?.totalJointMovement || 0), 0) / suite.length;
        const pct = (c, o) => (o > 0 ? Number((((o - c) / o) * 100).toFixed(2)) : 0);
        baselineSummary = {
          currentAvgSimTime: Number(avgTime.toFixed(4)),
          baselineAvgSimTime: base.aggregate?.avgSimTime ?? null,
          simTimeImprovementPct: pct(avgTime, base.aggregate?.avgSimTime || 0),
          jointMovementImprovementPct: pct(avgJoint, base.aggregate?.avgJointMovement || 0),
        };
      } catch {
        // ignore malformed baseline file
      }
    }
    checks.push({
      name: 'Baseline comparison recorded (informational)',
      passed: true,
      details: baselineSummary
        ? `avgSimTime=${baselineSummary.currentAvgSimTime}s vs baseline=${baselineSummary.baselineAvgSimTime}s (${baselineSummary.simTimeImprovementPct}% time, ${baselineSummary.jointMovementImprovementPct}% joint).`
        : 'Tip: run `npm run benchmark -- --scenario ... --save-baseline` before optimizing so before/after deltas are recorded.',
    });

    checks.push(...(await checkBlackBoxHandover()));
  } else {
    throw new Error(`Invalid level ${level}. Use 1, 2, or 3.`);
  }

  return { checks, baselineSummary };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const level = Number(args.level) || 1;
  const jsonOutput = Boolean(args.json);
  const isOverride = Boolean(args.override);
  const overrideReason = typeof args.reason === 'string' ? args.reason.trim() : '';

  if (level < 1 || level > MAX_LEVEL) {
    console.error(`Invalid level ${level}. Valid levels are 1, 2, or 3.`);
    process.exit(1);
  }

  const progress = getProgressState(REPO_ROOT);
  if (!progress.unlockedLevels.includes(level)) {
    const msg = `Level ${level} is currently LOCKED. Complete and validate Level ${level - 1} first.`;
    if (jsonOutput) console.log(JSON.stringify({ ok: false, level, reason: msg }, null, 2));
    else console.error(msg);
    process.exit(1);
  }

  const cfg = loadCandidateConfig(REPO_ROOT);

  if (isOverride) {
    if (!overrideReason || overrideReason.length < 8) {
      const msg = 'Using --override requires a brief explanation via --reason "..." (>= 8 chars).';
      if (jsonOutput) console.log(JSON.stringify({ ok: false, reason: msg }, null, 2));
      else console.error(msg);
      process.exit(1);
    }

    const record = {
      status: 'override',
      mode: 'local-override',
      reason: overrideReason,
      runner: { mode: cfg.mode, target: cfg.mode === 'command' ? cfg.command : cfg.entry },
      timestamp: new Date().toISOString(),
    };
    saveLocalLevelResult(level, record, REPO_ROOT);
    const unseal = level < MAX_LEVEL ? unsealLevelBundle(level + 1, null, REPO_ROOT) : null;

    const out = {
      ok: true,
      level,
      status: 'override',
      reason: overrideReason,
      unlockedLevel: level < MAX_LEVEL ? level + 1 : null,
      extractedFiles: unseal?.extracted || [],
      savedTo: 'assessment/results.json',
    };
    if (jsonOutput) console.log(JSON.stringify(out, null, 2));
    else {
      console.log(`\n=== Level ${level} Override Recorded ===`);
      console.log(`Reason : ${overrideReason}`);
      console.log(`Saved  : assessment/results.json`);
      if (out.unlockedLevel) {
        console.log(`Unlocked Level ${out.unlockedLevel}!`);
        if (out.extractedFiles.length) console.log(`Released:\n  - ${out.extractedFiles.join('\n  - ')}`);
      }
      console.log('');
    }
    process.exit(0);
  }

  const { checks, baselineSummary } = await runLightValidation(level);
  const passed = checks.length > 0 && checks.every((c) => c.passed);

  let unseal = null;
  if (passed) {
    const record = {
      status: 'passed',
      mode: 'local-light-validator',
      runner: { mode: cfg.mode, target: cfg.mode === 'command' ? cfg.command : cfg.entry },
      timestamp: new Date().toISOString(),
      baselineSummary,
      checks: checks.map((c) => ({ name: c.name, passed: c.passed, details: c.details, metrics: c.metrics || null })),
    };
    saveLocalLevelResult(level, record, REPO_ROOT);
    if (level < MAX_LEVEL) {
      unseal = unsealLevelBundle(level + 1, null, REPO_ROOT);
    }
  }

  const out = {
    mode: 'local-light-validator',
    level,
    passed,
    runner: { mode: cfg.mode, target: cfg.mode === 'command' ? cfg.command : cfg.entry },
    checks,
    baselineSummary,
    savedTo: passed ? 'assessment/results.json' : null,
    unlockedLevel: passed && level < MAX_LEVEL ? level + 1 : null,
    extractedFiles: unseal?.extracted || [],
  };

  if (jsonOutput) {
    console.log(JSON.stringify(out, null, 2));
  } else {
    console.log(`\n=== PROJECT ATLAS Local Validator (Level ${level}) ===`);
    console.log(`Runner : ${out.runner.mode} (${out.runner.target})`);
    console.log(`Result : ${passed ? 'PASS' : 'FAIL'}`);
    for (const c of checks) {
      console.log(`  - [${c.passed ? 'PASS' : 'FAIL'}] ${c.name}: ${c.details}`);
    }
    if (passed) {
      console.log(`\nSaved pass record to assessment/results.json (commit & push with candidate/notes/level-0${level}-answers.md).`);
      if (out.unlockedLevel) {
        console.log(`Level ${out.unlockedLevel} UNLOCKED! Open assessment/level-0${out.unlockedLevel}/TASK.md`);
        if (out.extractedFiles.length) {
          console.log(`Released files:\n  - ${out.extractedFiles.join('\n  - ')}`);
        }
      }
    }
    console.log('');
  }

  process.exit(passed ? 0 : 1);
}

main();
