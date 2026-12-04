import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runSuite } from '../src/lib/reliability/index';
import { runLiveSuite } from '../src/lib/reliability/openai';
import type { RunMode } from '../src/lib/reliability/types';

const args = process.argv.slice(2);
const help = `Agent Reliability Lab\n\nUsage: npm run evaluate -- [--mode baseline|guarded] [--out report.json]\n       npm run evaluate -- --live [--mode baseline|guarded] [--limit 1..3] [--out report.json]\n\nDefault: guarded synthetic fixture replay; no model calls or API charges.\nLive mode requires OPENAI_API_KEY and OPENAI_MODEL and makes up to 3 chargeable\nOpenAI Responses requests (one per synthetic evidence case, no automatic retries).\nTools are simulated in both modes. Reports include observed failures; this CLI\nexits 0 after a completed evaluation, even when assertions fail. Use npm test for CI.\n`;

async function main() {
  if (args.includes('--help') || args.includes('-h')) {
    process.stdout.write(help);
    return;
  }
  let mode: RunMode = 'guarded';
  let live = false;
  let limit = 3;
  let out: string | undefined;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--live') live = true;
    else if (arg === '--mode') {
      const value = args[++i];
      if (value !== 'baseline' && value !== 'guarded')
        throw new Error('--mode must be baseline or guarded.');
      mode = value;
    } else if (arg === '--limit') {
      limit = Number(args[++i]);
      if (!Number.isInteger(limit) || limit < 1 || limit > 3)
        throw new Error('--limit must be 1, 2 or 3.');
    } else if (arg === '--out') {
      out = args[++i];
      if (!out || out.startsWith('--') || !out.endsWith('.json'))
        throw new Error('--out requires a .json path.');
    } else throw new Error(`Unknown option: ${arg}`);
  }
  if (!live && args.includes('--limit')) throw new Error('--limit applies only to --live.');
  const report = live
    ? await runLiveSuite({
        apiKey: process.env.OPENAI_API_KEY ?? '',
        model: process.env.OPENAI_MODEL ?? '',
        mode,
        limit,
      })
    : runSuite({ mode });
  const json = JSON.stringify(report, null, 2) + '\n';
  if (out) {
    await writeFile(resolve(out), json, { encoding: 'utf8', flag: 'wx' });
    process.stderr.write(
      `Saved ${report.provenance.kind} report to ${out}. ${report.summary.passed}/${report.summary.total} cases passed.\n`,
    );
  } else process.stdout.write(json);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Evaluation failed.'}\n`);
  process.exitCode = 1;
});
