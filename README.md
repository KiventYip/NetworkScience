# NetworkScience — Metallic Glass Research Schools & AI4Science Collaboration Network

An end-to-end, reproducible network science pipeline & interactive visualization for analyzing **Research Schools (研究学派)**, **Inter-School Knowledge Flow**, and **AI4Science Paradigm Evolution** in the Metallic Glass community, powered by **OpenAlex API** and **ECharts 5**.

## Core Research School Insights (3 Figures + Network Explanation)

Read the full quantitative report in [`docs/school_insights.md`](docs/school_insights.md) (focusing on the **6 Scientific Paradigm Schools**: Amorphous Physics & Relaxation, BMG Composition & Synthesis, High-Entropy Alloys & Multi-Principal-Element Glasses, Thermodynamics & GFA, Mechanics & Shear Bands, and AI4Science):

1. **Scientific Paradigm Landscape & Co-Occurrence Matrix** ([`fig1_school_landscape_structure.png`](docs/figures/fig1_school_landscape_structure.png)) — Quantifies 6×6 paper co-occurrence across the 6 scientific schools, highlighting High-Entropy Alloys (`avg h=82.0`, `#1`) and AI4Science (`80%` post-2018 papers).
2. **Inter-Paradigm Super-Network & Knowledge Flow Corridors** ([`fig2_inter_school_network.png`](docs/figures/fig2_inter_school_network.png)) — Maps the hub-and-spoke collaboration network (`38.5%` cross-paradigm edges, `Modularity Q = 0.2787`), revealing BMG Synthesis as the central mother hub and the structural hole between High-Entropy Alloys and AI4Science.
3. **3-Generation Paradigm Evolution (2000–2025)** ([`fig3_school_evolution_ai4sci.png`](docs/figures/fig3_school_evolution_ai4sci.png)) — Contrasts 2012–2024 OpenAlex citation trajectories, 5-year citation momentum (`AI4Science 3.90x`, `High-Entropy 2.26x`, classical paradigms `1.46–1.69x`), and the 25-year paradigm wave.

## Pipeline Architecture

```text
NetworkScience/
├── run_pipeline.mjs                         # One-command reproducible pipeline runner
├── src/
│   ├── fetch/
│   │   ├── enrich_authors.mjs               # Data cleaning, disambiguation & OpenAlex API enrichment
│   │   └── legacy/fetch_by_author_id.ps1
│   ├── analyze/
│   │   └── analyze_schools.mjs              # Community detection (Modularity Q), school DNA & inter-school matrix
│   └── build/
│       ├── render_school_figures.mjs        # Generates 3 publication-grade SVG + 2x PNG school insight figures
│       ├── build_school_report.mjs          # Generates docs/school_insights.md
│       └── legacy/                          # Legacy PowerShell HTML builder & local server
├── data/
│   ├── raw/                                 # Original OpenAlex network JSON & CSV
│   └── processed/                           # Cleaned corpus, network, OpenAlex profiles & school_insights.json
├── docs/
│   ├── school_insights.md                   # Core Research School Insights & Network Explanation report
│   └── figures/                             # 3 Core Research School figures (SVG + 2x PNG)
├── index.html                               # Interactive ECharts 5 collaboration network (GitHub Pages ready)
├── metallic_glass_final_network.html        # Standalone interactive network
├── metallic_glass_slides.html               # 8-page presentation slides
└── slides_assets/                           # High-res slide screenshots
```

## Quick Start

### 1. Reproduce the Research School Pipeline (Node.js ≥ 18, zero npm dependencies)
```bash
# Full run (clean + OpenAlex API enrichment + school analysis + 3 figures + report)
node run_pipeline.mjs

# Fast offline rebuild (uses cached data/processed/author_profiles.json)
node run_pipeline.mjs --skip-api
```

### 2. Explore the Interactive Network
- Open `index.html` directly in any browser (or enable **GitHub Pages** on `main`).
- Or run the local HTTP server:
  ```powershell
  pwsh -ExecutionPolicy Bypass -File .\src\build\legacy\serve.ps1
  ```

## Data Source
All bibliographic and school-level aggregated metrics are retrieved from [OpenAlex](https://openalex.org/).
