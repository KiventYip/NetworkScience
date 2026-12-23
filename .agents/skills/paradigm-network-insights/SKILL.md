---
name: paradigm-network-insights
description: >-
  Analyze scientific research schools (paradigms), inter-paradigm collaboration topology,
  structural hole opportunities (SHO score), and 25-year evolution for any academic field
  using OpenAlex data and a dual-layer network architecture. Outputs 3 publication-grade
  figures (SVG + 2x PNG) and a quantitative Markdown report. Use when the user asks to
  analyze research schools/paradigms, find interdisciplinary structural holes, or map
  AI4Science penetration in a scientific domain.
---

# Paradigm Network Insights Skill

This skill runs the **Dual-Layer Scientific Paradigm & Collaboration Network** pipeline (`cli/paradigm-net.mjs`) to analyze **research paradigms/schools** (e.g. High-Entropy Alloys, Amorphous Physics, Solid-State Electrolytes, AI4Science — never individual rankings or university lists) and automatically discover high-value **Structural Hole Opportunities**.

## Core Algorithmic Architecture

1. **Multiplex Paradigm–Collaboration Coupling**:
   - **Conceptual Layer ($C_{ij}$)**: Paper-level co-occurrence of two scientific paradigms in the same publication.
   - **Social-Mentorship Layer ($S_{ij}$)**: Collaboration edges weighted by directed `First Author → Corresponding Author` mentorship links ($2\times$) + co-authorship links ($1\times$), aggregated to paradigm communities.
2. **Structural Hole Opportunity Score ($\text{SHO}_{ij}$)**:
   $$\text{SHO}_{ij} = \frac{\sqrt{M_i \cdot M_j} \cdot \sqrt{F_i \cdot F_j}}{1 + \log_2(1 + S_{ij} + 2 C_{ij})}$$
   Automatically ranks pairs of high-momentum ($M$), high-freshness ($F$) paradigms with sparse existing social ($S_{ij}$) and conceptual ($C_{ij}$) connections — pinpointing under-explored frontier intersections.
3. **Paradigm Coupling Authenticity ($\text{PCA}_{ij} = S_{ij} / (1 + C_{ij})$)**:
   Distinguishes genuine cross-community team collaboration from single-lab keyword co-occurrence.

## Workflow

### Step 1: Prepare or Select a Domain Config
- For Metallic Glass, use the built-in config: `configs/metallic_glass.json`.
- For any new scientific field (e.g., Solid-State Batteries, Perovskites, Embodied AI):
  1. Generate a template:
     ```bash
     node cli/paradigm-net.mjs init --topic "<Topic Name>" --out configs/<slug>.json
     ```
  2. Populate `paradigms` with 4–6 distinct **scientific paradigms/schools** (each with a concise `shortName`, `color`, and regex `pattern` targeting paper titles/abstracts).

### Step 2: Run the Pipeline
- **With existing/cached local data**:
  ```bash
  node cli/paradigm-net.mjs run --config configs/metallic_glass.json --skip-fetch
  ```
- **For a brand-new field (fetches from OpenAlex Works API)**:
  ```bash
  node cli/paradigm-net.mjs run --config configs/<slug>.json --limit 300
  ```
- **Analyze-only (prints Top 5 Structural Hole Opportunities & Modularity Q)**:
  ```bash
  node cli/paradigm-net.mjs analyze --config configs/<slug>.json
  ```

### Step 3: Inspect & Deliver Outputs
The CLI generates:
- `data/processed/school_insights.json` — full quantitative dataset including `structuralHoles`, `schoolMatrix`, `coOccurMatrix`, and `yearlySchoolPapers`.
- `docs/figures/fig1_school_landscape_structure.{svg,png}` — 6×6 Paradigm Co-Occurrence & Freshness/Impact Profile.
- `docs/figures/fig2_inter_school_network.{svg,png}` — Hub-and-Spoke Inter-Paradigm Super-Network & Collaboration Matrix.
- `docs/figures/fig3_school_evolution_ai4sci.{svg,png}` — 3-Generation Paradigm Evolution & Citation Momentum.
- `docs/school_insights.md` — structured narrative report with network explanation.

Always visually inspect the 3 PNG figures before presenting them to the user, and highlight the **#1 Structural Hole Opportunity ($\text{SHO}_{ij}$)** as the primary actionable takeaway.
