# NetworkScience — Dual-Layer Scientific Paradigm & Collaboration Network Insights

An end-to-end, reproducible network science **CLI (`paradigm-net`) & Antigravity Skill (`paradigm-network-insights`)** for mapping **Research Schools (科学范式学派)**, **Inter-Paradigm Collaboration Topology**, **Structural Hole Opportunities ($\text{SHO}_{ij}$)**, and **25-Year Paradigm Evolution**, powered by **OpenAlex API** and **ECharts 5**.

---

## Methodological Innovations (Dual-Layer Paradigm–Collaboration Coupling)

Unlike conventional single-layer bibliometric tools (CiteSpace / VOSviewer), this framework couples the **Conceptual Layer** ($C_{ij}$, paper-level paradigm co-occurrence) with the **Social-Mentorship Layer** ($S_{ij}$, scholar-to-scholar collaboration):

1. **Mentorship-Weighted Paradigm Inheritance ($2\times$ Directed FC + $1\times$ Co-Author)**:
   - Assigns $2\times$ weight to directed `First Author → Corresponding Author` mentorship edges and $1\times$ to undirected co-authorship edges, filtering out peripheral/honorary co-authorship noise and preserving authentic paradigm boundaries (`Modularity Q = 0.2787`, `38.5%` cross-paradigm links).
2. **Paradigm Coupling Index ($\text{PCI}_{ij}$ — True Team Fusion vs. Keyword-Only Overlap)**:
   $$\text{PCI}_{ij} = \frac{S_{ij}}{1 + C_{ij}}$$
   Distinguishes *"buzzword-only co-occurrence"* ($\text{PCI}_{ij} < 1$) from *"genuine cross-paradigm team collaboration"* ($\text{PCI}_{ij} \ge 2$).
3. **Structural Hole Opportunity Score ($\text{SHO}_{ij}$)**:
   $$\text{SHO}_{ij} = \frac{\sqrt{M_i \cdot M_j} \cdot \sqrt{F_i \cdot F_j}}{1 + \log_2(1 + S_{ij} + 2 C_{ij})}$$
   Automatically ranks pairs of high-momentum ($M$, 5-year OpenAlex citation growth) and high-freshness ($F$, post-2018 share) paradigms with sparse existing connections. On the Metallic Glass dataset, $\text{SHO}_{ij}$ automatically surfaces **High-Entropy Alloys × AI4Science** as the **#1 Structural Hole** (`SHO = 54.16`, `PCI = 0.00`, `S = 0`, `C = 2`, `M = 2.97x`).

---

## Core Research School Insights (3 Figures + Quantitative Report)

Read the full report & methodology in [`docs/school_insights.md`](docs/school_insights.md):

1. **Scientific Paradigm Landscape & Co-Occurrence Matrix** ([`fig1_school_landscape_structure.png`](docs/figures/fig1_school_landscape_structure.png)) — 6×6 paper co-occurrence matrix ($C_{ij}$) paired with scholar scale, 2018+ freshness, and OpenAlex average `h-index`.
2. **Inter-Paradigm Super-Network & #1 Structural Hole** ([`fig2_inter_school_network.png`](docs/figures/fig2_inter_school_network.png)) — Hub-and-spoke collaboration network ($S_{ij}$) with the dashed crimson **#1 SHO Structural Hole (`SHO = 54.16`)**, 6×6 social matrix, and cross-paradigm openness bars.
3. **3-Generation Paradigm Evolution (2000–2025)** ([`fig3_school_evolution_ai4sci.png`](docs/figures/fig3_school_evolution_ai4sci.png)) — 2012–2024 OpenAlex citation curves, 5-year citation momentum (`AI4Science 3.90x`, `High-Entropy 2.26x`, classical paradigms `1.46–1.69x`), and 25-year corpus evolution.

---

## Universal CLI (`paradigm-net`) & Antigravity Skill

Zero external npm dependencies (Node.js ≥ 18). Driven by any domain JSON config (see [`configs/metallic_glass.json`](configs/metallic_glass.json)):

```bash
# 1. Offline end-to-end verification on Metallic Glass (analyze + 3 SVG/PNG figures + report)
node cli/paradigm-net.mjs run --config configs/metallic_glass.json --skip-fetch

# 2. Initialize a new domain config (e.g., Solid-State Battery, Perovskites, Embodied AI)
node cli/paradigm-net.mjs init --topic "Solid-State Battery" --out configs/solid_state_battery.json

# 3. Fetch OpenAlex data + compute Q, PCI, SHO + render 3 figures & Markdown report
node cli/paradigm-net.mjs run --config configs/solid_state_battery.json --limit 300

# Individual subcommands
node cli/paradigm-net.mjs fetch   --config configs/<slug>.json --limit 300
node cli/paradigm-net.mjs analyze --config configs/<slug>.json
node cli/paradigm-net.mjs build
```

### Antigravity Skill
Registered at [`.agents/skills/paradigm-network-insights/SKILL.md`](.agents/skills/paradigm-network-insights/SKILL.md). In any Antigravity session in this workspace, simply ask the agent to *"analyze research paradigms and structural holes for `<any scientific topic>`"* to automatically generate `paradigms.json`, run the CLI, and deliver the 3 figures + SHO/PCI report.

---

## Project Structure

```text
NetworkScience/
├── cli/
│   └── paradigm-net.mjs                     # Universal zero-dependency CLI (init/fetch/analyze/build/run)
├── configs/
│   └── metallic_glass.json                  # Sample 6-paradigm domain config
├── .agents/skills/
│   └── paradigm-network-insights/SKILL.md   # Reusable Antigravity Skill specification
├── src/
│   ├── fetch/enrich_authors.mjs             # Data cleaning, disambiguation & OpenAlex Authors API enrichment
│   ├── analyze/analyze_schools.mjs          # Standalone Metallic Glass paradigm analyzer
│   └── build/
│       ├── render_school_figures.mjs        # 3 publication-grade SVG + 2x PNG figure renderer
│       └── build_school_report.mjs          # Quantitative Markdown & methodology report builder
├── data/
│   ├── raw/                                 # Original OpenAlex network JSON & CSV
│   └── processed/                           # Cleaned corpus, OpenAlex profiles & school_insights.json
├── docs/
│   ├── school_insights.md                   # Full report with PCI_ij, SHO_ij & methodology
│   └── figures/                             # 3 Core Insight figures (SVG + 2x PNG)
├── index.html                               # Interactive ECharts 5 network (GitHub Pages ready)
├── metallic_glass_slides.html               # 8-page presentation slides
└── package.json
```

## Data Source
All bibliographic and author-level metrics (`h-index`, citations, `counts_by_year`) are retrieved from [OpenAlex](https://openalex.org/).
