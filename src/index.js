import { agent, tool, runAgent } from "@future-agi/omega-sdk";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const SRC_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.dirname(SRC_DIR);
const MS_DIR = path.resolve(WORKSPACE_ROOT, "..", "ms");
const STRYKER_BIN = path.join(MS_DIR, "node_modules", "@stryker-mutator", "core", "bin", "stryker.js");
const REPORT_PATH = path.join(MS_DIR, "reports", "mutation", "mutation.json");
const RUNS_DIR = path.join("runs");
const SCOUT_LOG = path.join(RUNS_DIR, "scout.log");
const STATE_PATH = path.join(RUNS_DIR, "state.json");

function now() {
  return new Date().toISOString();
}

function logStep(step, message) {
  const line = `[${now()}] [Scout] ${step}: ${message}`;
  fs.appendFileSync(SCOUT_LOG, line + "\n");
  console.log(line);
}

const runStryker = tool({
  name: "run_stryker",
  description: "Runs Stryker mutation testing in ../ms and returns the mutation report.",
  inputSchema: {},
  execute: async () => {
    logStep("run_stryker", "Running Stryker in " + MS_DIR);
    const result = spawnSync("node", [STRYKER_BIN, "run"], {
      cwd: MS_DIR,
      encoding: "utf8",
      timeout: 600000,
      maxBuffer: 100 * 1024 * 1024,
      windowsHide: true
    });
    logStep("run_stryker", `Stryker exit code: ${result.status}`);
    if (result.stdout) {
      logStep("run_stryker", "stdout: " + result.stdout.trim());
    }
    if (result.stderr) {
      logStep("run_stryker", "stderr: " + result.stderr.trim());
    }
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`Stryker failed (code ${result.status}): ${result.stderr}`);
    }
    if (!fs.existsSync(REPORT_PATH)) {
      throw new Error("Mutation report not found: " + REPORT_PATH);
    }
    return JSON.parse(fs.readFileSync(REPORT_PATH, "utf8"));
  }
});

const parseSurviving = tool({
  name: "parse_surviving",
  description: "Extracts surviving mutants from a Stryker report.",
  inputSchema: { report: "object" },
  execute: async ({ report }) => {
    const surviving = [];
    for (const [file, data] of Object.entries(report.files ?? {})) {
      for (const mutant of data.mutants ?? []) {
        if (mutant.status === "Survived") {
          surviving.push({
            id: mutant.id,
            file,
            type: mutant.mutatorName,
            status: mutant.status,
            line: mutant.location?.start?.line,
            column: mutant.location?.start?.column,
            replacement: mutant.replacement,
            coveredBy: mutant.coveredBy ?? []
          });
        }
      }
    }
    logStep("parse_surviving", `Found ${surviving.length} surviving mutants`);
    return surviving;
  }
});

const scoutAgent = agent({
  name: "scout",
  instructions: "You are the Scout agent. Run Stryker mutation testing in ../ms, then extract and report the surviving mutants. Use run_stryker to run Stryker, then parse_surviving on the report.",
  model: "echo",
  tools: [runStryker, parseSurviving]
});

async function main() {
  if (!fs.existsSync(RUNS_DIR)) {
    fs.mkdirSync(RUNS_DIR, { recursive: true });
  }
  logStep("start", "Scout agent started");

  // Run Stryker for real: no mocks, no fake results.
  const report = await runStryker.execute({});
  const surviving = await parseSurviving.execute({ report });

  // Persist surviving mutants to state.json.
  const state = {
    survived: surviving,
    count: surviving.length,
    ranAt: now()
  };
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
  logStep("save", `Saved ${surviving.length} surviving mutants to state.json`);

  logStep("done", "Scout agent finished");
  console.log("\n=== SCOUT RESULT ===");
  console.log(`Surviving mutants: ${surviving.length}`);
  for (const m of surviving) {
    console.log(
      `  ${m.id} | ${m.file}:${m.line} | ${m.type} | replacement=${m.replacement}`
    );
  }
}

main().catch((err) => {
  logStep("error", err.message);
  console.error("Scout error:", err);
  process.exitCode = 1;
});
