import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const skipApi = process.argv.includes('--skip-api');
const svgOnly = process.argv.includes('--svg-only');

const steps = [
  {
    name: '1/4 Fetch & Clean (data/raw -> data/processed + OpenAlex Authors API)',
    script: path.join(__dirname, 'src', 'fetch', 'enrich_authors.mjs'),
    args: skipApi ? ['--skip-api'] : [],
  },
  {
    name: '2/4 Detect Research Schools & Compute School Metrics (Modularity Q, Cohesion, Evolution)',
    script: path.join(__dirname, 'src', 'analyze', 'analyze_schools.mjs'),
    args: [],
  },
  {
    name: '3/4 Render 3 Core Research School Figures (SVG + 2x PNG)',
    script: path.join(__dirname, 'src', 'build', 'render_school_figures.mjs'),
    args: svgOnly ? ['--svg-only'] : [],
  },
  {
    name: '4/4 Build Research School Insights Report (docs/school_insights.md)',
    script: path.join(__dirname, 'src', 'build', 'build_school_report.mjs'),
    args: [],
  },
];

for (const step of steps) {
  console.log(`\n=== ${step.name} ===`);
  execFileSync(process.execPath, [step.script, ...step.args], { stdio: 'inherit' });
}

console.log('\nPipeline completed successfully.');
