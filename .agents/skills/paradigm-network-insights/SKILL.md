---
name: paradigm-network-insights
description: >-
  Analyze scientific research schools (paradigms), inter-paradigm collaboration topology,
  structural hole opportunities (SHO score), paradigm coupling authenticity (PCI), and
  25-year evolution for any academic field using OpenAlex data and a dual-layer network
  architecture. Outputs 3 publication-grade figures (SVG + 2x PNG) and a quantitative
  Markdown report. Use when the user asks to analyze research schools/paradigms, find
  interdisciplinary structural holes, or map AI4Science penetration in a scientific domain.
---

# Paradigm Network Insights Skill

将任意科研领域的文献与合作关系转化为**“研究学派（科学范式）级”双层网络洞察**，产出 3 张出版级高清图（SVG + 2x PNG）与结构化定量报告。

## 一、适用场景

- 调研某个学科（如金属玻璃、固态电池、钙钛矿、具身智能、生物大分子）的**核心研究学派/科学范式格局**（按技术路线与科学范式划分，而非大学或个人排行）。
- 量化评估 **AI4Science / 机器学习** 向传统实验或理论学科的真实渗透程度。
- 发现高增长但尚未打通的**跨范式结构洞（Structural Hole）**，用于课题立项、综述框架、基金申报或团队合作寻源。

## 二、核心算法架构（Dual-Layer Paradigm–Collaboration Coupling）

1. **师承有向加权范式归属**：对“第一作者 → 通讯作者”有向师承边赋 $2\times$ 权重、普通共著无向边赋 $1\times$ 权重，过滤边缘挂名噪声，沿师承脉络刻画真实范式社区与模块度 $Q$。
2. **概念层 × 社会层真伪融合指数（$\text{PCI}_{ij}$）**：
   $$\text{PCI}_{ij} = \frac{S_{ij}}{1 + C_{ij}}$$
   对齐论文主题共现矩阵 $C_{ij}$（概念层）与跨范式学者合作矩阵 $S_{ij}$（社会层），区分“偏概念共现蹭热点”（$\text{PCI}_{ij} < 1$）与“跨学派团队实质协同”（$\text{PCI}_{ij} \ge 2$）。
3. **结构洞机会评分（$\text{SHO}_{ij}$）**：
   $$\text{SHO}_{ij} = \frac{\sqrt{M_i \cdot M_j} \cdot \sqrt{F_i \cdot F_j}}{1 + \log_2(1 + S_{ij} + 2 C_{ij})}$$
   结合联合 5 年被引增速 $M$、前沿文献占比 $F$ 与现有连接稀疏度 $(S_{ij}, C_{ij})$，自动排序全网最高价值的未打通跨范式机会。

## 三、为任意新学科生成 `paradigms.json` 规范

1. 生成配置模板：
   ```bash
   node cli/paradigm-net.mjs init --topic "<领域英文名>" --out configs/<slug>.json
   ```
2. 根据领域知识填充 `paradigms` 数组（建议 **4–6 个互斥且互补的科学范式**）：
   - `id`：简短英文标识（如 `hea_mpea`、`solid_electrolyte`、`ai4sci`）
   - `name` / `shortName` / `tinyName`：中文学派全称、简称（≤8字）与矩阵列短名（≤5字）
   - `color`：区分度高的 Hex 配色（建议 AI4Science 固定 `#0891b2`）
   - `pattern`：匹配英文标题/摘要的正则表达式（注意避免过于宽泛的词吞没细分范式）
   - `primaryPriority`：主范式归属优先级数组——**务必把细分前沿范式（如 `ai4sci`、`hea_mpea`）排在前面，把通用母核范式（如 `bmg_synthesis`）排在最后**。

## 四、CLI 完整调用步骤

```bash
# 方式 A：已有本地缓存数据，离线一键运行（分析 + 出 3 张 SVG/PNG 图 + 报告）
node cli/paradigm-net.mjs run --config configs/metallic_glass.json --skip-fetch

# 方式 B：全新学科，在线拉取 OpenAlex 文献并运行全流水线
node cli/paradigm-net.mjs run --config configs/<slug>.json --limit 300

# 方式 C：分步执行
node cli/paradigm-net.mjs fetch   --config configs/<slug>.json --limit 300
node cli/paradigm-net.mjs analyze --config configs/<slug>.json
node cli/paradigm-net.mjs build
```

> 提示：在 Windows 沙箱环境中，`fetch`（访问 OpenAlex API）与 `build` 的 2x PNG 导出（调用 Edge headless）需允许外部网络/本地浏览器进程；仅重跑纯分析与 SVG 可在离线沙箱中毫秒级完成（加 `--svg-only`）。

## 五、标准产物与结果解读模板

运行完成后，检查并向用户交付以下产物（交付前务必用 `read_file` 目视检查 3 张 PNG 确保无文字遮挡）：

1. `data/processed/school_insights.json`（含 `Modularity Q`、`coOccurMatrix`、`schoolMatrix`、`pciMatrix`、`structuralHoles`）
2. `docs/figures/fig1_school_landscape_structure.{svg,png}` — **格局与交叉矩阵**
3. `docs/figures/fig2_inter_school_network.{svg,png}` — **学派超级网络与 #1 SHO 结构洞标注**
4. `docs/figures/fig3_school_evolution_ai4sci.{svg,png}` — **三代范式演进与引文动能**
5. `docs/school_insights.md` — **完整定量报告与方法论说明**

### 结果解读模板（汇报必含 4 要素）
1. **网络底座一句话**：给出清洗后论文数、学者数、跨学派合作边占比与模块度 `Q`（说明该领域是“强壁垒割裂”还是“母核强辐射融合”）。
2. **#1 结构洞机会（SHO）**：直接引用 `structuralHoles[0]` 的 `pair`、`shoScore`、`socialEdges`、`paperCoOccur` 与 `combinedMomentum`，给出可落地的跨范式研究选题建议。
3. **真伪融合诊断（PCI）**：对比高 $\text{PCI}_{ij}$ 组合（实质跨队协作）与低 $\text{PCI}_{ij}$ 组合（仅概念共现或尚未打通），指出哪些交叉方向仍停留在“贴标签”阶段。
4. **代际演进判断**：按中位年份与 5 年引文增速将各学派划分为「经典奠基代 → 中坚跃迁代 → 新兴爆发代」，总结领域范式迁移方向。
