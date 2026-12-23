# Metallic Glass Academic Collaboration Network (金属玻璃领域学者关系网络)

An interactive academic collaboration & first-author–corresponding-author network visualization for the **Metallic Glass** and **AI4Science** research community, built with **OpenAlex API** and **ECharts 5**.

## Features

- **5 Research Domains Auto-Classification**:
  - 非晶物理与弛豫动力学 (Amorphous Physics & Relaxation Dynamics)
  - 大块金属玻璃成分与制备 (Bulk Metallic Glass Composition & Synthesis)
  - 热力学与玻璃形成能力 (Thermodynamics & GFA)
  - 力学行为与剪切带机制 (Mechanical Behavior & Shear Bands)
  - AI4Science (Machine Learning & High-Throughput Materials Informatics)
- **Dual-Layer Edges**:
  - **Solid thick lines**: First Author → Corresponding Author (core mentorship & output backbone)
  - **Dashed lines**: Co-author collaboration network
- **Minimalist Academic Visual Encoding**:
  - Custom SVG person-silhouette icons (solid dark grey = corresponding/core authors; light grey outline = first/peripheral authors; amber ring = cross-domain bridge scholars).
- **Interactive Controls**:
  - **Segmented Node Scale Slider** (`200 / 400 / 600 / 800 / 1000 / 2000 / 4000 / 6000 / All`) powered by **Skeleton-First + Edge-Driven Balanced Expansion** (zero isolated nodes in condensed views).
  - **Real-time Gravity / Spacing Slider** (`force.gravity`, `repulsion`, `edgeLength`).
  - **Force / Circle** layout toggle, **Year Range** filter, **Domain & Role** filter panel, **Author Search**, and **Double-Click Node** to focus on 1-hop ego-network.
  - **2x DPI PNG Export** with auto-cropped whitespace, title/filter summary, and bottom legend.

## Project Structure

```text
metallic_glass_network/
├── index.html                          # Main interactive network (GitHub Pages ready)
├── metallic_glass_final_network.html   # Standalone interactive network
├── metallic_glass_slides.html          # 8-page presentation slides
├── slides_assets/                      # High-res screenshots for slides
├── data/
│   ├── metallic_glass_final_network.csv # Deduplicated first→corresponding author table
│   └── network_4000.json               # Disambiguated full graph dataset
├── scripts/
│   ├── build_final_network.ps1         # HTML & CSV builder
│   ├── fetch_by_author_id.ps1          # OpenAlex API fetcher
│   └── serve.ps1                       # Local HTTP server (http://localhost:8765)
├── .gitignore
└── README.md
```

## Quick Start

### Option 1: Open Directly
Open `index.html` directly in any modern browser (or enable **GitHub Pages** on the `main` branch).

### Option 2: Run Local Server
```powershell
pwsh -ExecutionPolicy Bypass -File .\scripts\serve.ps1
```
Then visit `http://localhost:8765/index.html` or `http://localhost:8765/metallic_glass_slides.html`.

## Data Source
All bibliographic metadata is retrieved from the open scholarly graph [OpenAlex](https://openalex.org/).
