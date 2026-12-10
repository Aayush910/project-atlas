#!/usr/bin/env node
/**
 * PROJECT ATLAS — Local Light Validator (100% Offline, Language-Agnostic)
 *
 * Runs outcome-only checks on your configured controller (JS, Python, C++, Go, Rust, etc.)
 * via `candidate/atlas.config.json`. When a level passes:
 *   1. Saves the pass result & metrics into Git-tracked `assessment/results.json`.
 *   2. Automatically unlocks the next level locally (brief, questionnaire, scenarios).
 *
 * Creative / Unconventional Escape Hatch:
 *   If you solved a level with an unconventional architecture that doesn't match the default
 *   light validator hook, run:
 *     npm run validate -- --level 2 --override --reason "Explain your approach"
 *   This records an honest "override" entry in `assessment/results.json` and unlocks the
 *   next level so you are never blocked; your interviewer reviews it in the final walkthrough.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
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

async function checkLevel4Artifacts() {
  const bbDir = path.join(REPO_ROOT, 'candidate', 'black-box');
  const checks = [];

  // 1. Check JS store.js if candidate implemented it
  const storePath = path.join(bbDir, 'store.js');
  let jsImplemented = false;
  if (fs.existsSync(storePath)) {
    try {
      const mod = await import(`${pathToFileURL(storePath).href}?t=${Date.now()}`);
      if (mod.BLACK_BOX_STATUS?.implemented === true) {
        const list = typeof mod.listEntries === 'function' ? await mod.listEntries() : null;
        const handover = typeof mod.exportHandover === 'function' ? await mod.exportHandover() : null;
        jsImplemented = Boolean(list?.ok && handover?.ok && (list.entries?.length || 0) >= 1);
      }
    } catch {
      // Ignore if candidate replaced store.js or built in another language
    }
  }

  // 2. Otherwise accept ANY language-agnostic Black Box files created by candidate under candidate/black-box/
  const customFiles = fs.existsSync(bbDir)
    ? fs.readdirSync(bbDir).filter((f) => {
        if (f === 'README.md' || f === 'store.js') return false;
        const full = path.join(bbDir, f);
        return fs.statSync(full).isFile() && fs.statSync(full).size >= 60;
      })
    : [];

  checks.push({
    name: 'Persistent Black Box implementation or artifacts in candidate/black-box/',
    passed: jsImplemented || customFiles.length >= 1,
    details: jsImplemented
      ? 'Verified implemented store.js with stored entries and handover export.'
      : customFiles.length >= 1
        ? `Detected candidate Black Box artifact(s): ${customFiles.join(', ')}`
        : 'Implement candidate/black-box/store.js OR save your persistent Black Box store & handover files under candidate/black-box/.',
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
  } else if (level === 3) {
    const ids = ['baseline', 'obstacle_barrier', 'obstacle_pillar_shifted', 'efficiency_corridor'];
    const suite = [];
    for (const id of ids) {
      const r = await checkScenario(id, 100, `Benchmark: ${id}`);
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
      name: 'Baseline comparison recorded (informational — non-blocking for already-fast L2)',
      passed: true,
      details: baselineSummary
        ? `avgSimTime=${baselineSummary.currentAvgSimTime}s vs baseline=${baselineSummary.baselineAvgSimTime}s (${baselineSummary.simTimeImprovementPct}% time, ${baselineSummary.jointMovementImprovementPct}% joint).`
        : 'Tip: run `npm run benchmark -- --scenario baseline,obstacle_barrier,obstacle_pillar_shifted,efficiency_corridor --runs 3 --save-baseline` before optimizing so before/after deltas are recorded.',
    });
  } else if (level === 4) {
    checks.push(...(await checkLevel4Artifacts()));
  } else {
    throw new Error(`Invalid level ${level}. Use 1, 2, 3, or 4.`);
  }

  return { checks, baselineSummary };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const level = Number(args.level) || 1;
  const jsonOutput = Boolean(args.json);
  const isOverride = Boolean(args.override);
  const overrideReason = typeof args.reason === 'string' ? args.reason.trim() : '';

  const progress = getProgressState(REPO_ROOT);
  if (!progress.unlockedLevels.includes(level)) {
    const msg = `Level ${level} is currently LOCKED. Pass Level ${level - 1} first (or use --override --reason "..." on Level ${level - 1} if using an unconventional setup).`;
    if (jsonOutput) console.log(JSON.stringify({ ok: false, level, reason: msg }, null, 2));
    else console.error(msg);
    process.exit(1);
  }

  const cfg = loadCandidateConfig(REPO_ROOT);

  // Transparent creative escape hatch
  if (isOverride) {
    if (!overrideReason || overrideReason.length < 8) {
      const msg = 'Using --override requires a brief explanation via --reason "..." (>= 8 chars) so your interviewer understands your unconventional approach.';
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
    const unseal = level < 4 ? unsealLevelBundle(level + 1, null, REPO_ROOT) : null;

    const out = {
      ok: true,
      level,
      status: 'override',
      reason: overrideReason,
      unlockedLevel: level < 4 ? level + 1 : null,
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

  // Standard offline local light validation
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
    if (level < 4) {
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
    unlockedLevel: passed && level < 4 ? level + 1 : null,
    extractedFiles: unseal?.extracted || [],
  };

  if (jsonOutput) {
    console.log(JSON.stringify(out, null, 2));
  } else {
    console.log(`\n=== PROJECT ATLAS Local Light Validator (Level ${level}) ===`);
    console.log(`Runner : ${out.runner.mode} (${out.runner.target})`);
    console.log(`Result : ${passed ? 'PASS' : 'FAIL'}`);
    for (const c of checks) {
      console.log(`  - [${c.passed ? 'PASS' : 'FAIL'}] ${c.name}: ${c.details}`);
    }
    if (passed) {
      console.log(`\nSaved pass record to assessment/results.json (commit & push with candidate/notes/level-0${level}-answers.md).`);
      if (out.unlockedLevel) {
        console.log(`Level ${out.unlockedLevel} UNLOCKED!`);
        if (out.extractedFiles.length) {
          console.log(`Released files:\n  - ${out.extractedFiles.join('\n  - ')}`);
        }
      }
    } else {
      console.log(`\nTip: If you used an unconventional architecture outside this light check, you can proceed transparently with:\n  npm run validate -- --level ${level} --override --reason "<brief explanation>"`);
    }
    console.log('');
  }

  process.exit(passed ? 0 : 1);
}

main();
