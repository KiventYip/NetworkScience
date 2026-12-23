import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const PROC_DIR = path.join(ROOT, 'data', 'processed');
const DOCS_DIR = path.join(ROOT, 'docs');

fs.mkdirSync(DOCS_DIR, { recursive: true });

function main() {
  const data = JSON.parse(fs.readFileSync(path.join(PROC_DIR, 'school_insights.json'), 'utf8'));
  const net = data.network;

  const schoolRows = data.schools.map(s =>
    `| **${s.name}** | ${s.memberCount} (${s.memberShare}%) | ${s.totalTagPaperCount} | ${s.crossPaperRatio}% | ${s.opennessRatio}% | ${s.medianYear} | ${s.recentShare}% | ${s.avgHIndex} | **${s.citationMomentum}x** |`
  ).join('\n');

  const scName = Object.fromEntries(data.schools.map(s => [s.id, s.shortName]));
  const bridgeRows = data.interSchoolLinks.slice(0, 8).map((l, i) =>
    `| ${i + 1} | **${scName[l.source]} ↔ ${scName[l.target]}** | **${l.weight}** | ${l.fcWeight} |`
  ).join('\n');

  const shoRows = (data.structuralHoles || []).slice(0, 6).map((h, i) =>
    `| ${i + 1} | **${h.pair}** | **${h.shoScore.toFixed(2)}** | \`${(h.pciScore ?? h.couplingAuthenticity ?? 0).toFixed(2)}\` | ${h.socialEdges} | ${h.paperCoOccur} | ${h.combinedMomentum}x | ${h.fusionType || '—'} |`
  ).join('\n');

  const md = `# 金属玻璃领域六大研究学派洞察与网络说明（Scientific Paradigm Insights）

> 本报告由可复现流水线（\`node run_pipeline.mjs\`）自动生成：对原始 OpenAlex 文献数据集进行去噪后，按**科学范式与研究主题**（而非大学或个人）划分为 **6 大研究学派**——**非晶物理与弛豫动力学、BMG 成分与制备、高熵合金与多主元非晶、热力学与 GFA、力学行为与剪切带、AI4Science 与材料信息学**——结合合作网络拓扑与 OpenAlex 2012–2024 年历年被引数据，提炼出 **3 张核心学派洞察图** 与网络说明。

---

## 一、六大研究学派全景与网络底座

| 网络级指标 | 数值 | 网络科学解释 |
| --- | --- | --- |
| 清洗后高相关论文 | **${net.totalPapers}** 篇 | 剔除 1,751 条跨学科误召回与重复记录 |
| 学者节点与合作边 | **${net.totalNodes.toLocaleString('en-US')}** 节点 / **${net.totalEdges.toLocaleString('en-US')}** 条边 | 覆盖 6 大科学范式学派 |
| 跨学派合作边占比 | **${net.interSchoolEdgeRatio}%**（**${net.interSchoolEdges}** 条） | 近四成合作跨越研究范式边界，呈现高度互嵌的网状融合格局 |
| 范式社区模块度 \`Q\` | **${net.modularityQ}** | 适度模块化——各学派既有独立核心，又通过大量跨范式合作紧密耦合 |

### 六大研究学派定量对比

| 研究学派（科学范式） | 学者规模 | 涉及论文 | 论文交叉率 | 跨派合作度 | 中位年份 | 2018+ 占比 | 学派均 h-index | 近 5 年被引增速 |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
${schoolRows}

---

## 二、方法论：双层范式耦合网络算法架构

相比传统 CiteSpace / VOSviewer 仅孤立构建单层关键词共现图或单层作者合作图，本流水线采用**双层范式-合作耦合网络架构（Dual-Layer Paradigm–Collaboration Coupling）**，包含三项核心算法原语：

1. **师承有向加权范式归属（Mentorship-Weighted Paradigm Inheritance）**
   - 在构建学者合作拓扑时，将有向 **“第一作者 → 通讯作者”** 师承边赋予 **$2\times$ 权重**，普通共同作者无向边赋予 **$1\times$ 权重**。
   - **作用**：有效过滤非核心挂名与松散跨组协作带来的噪声，使青年一线作者沿真实师承脉络继承其课题组主攻范式，从而刻画出高信噪比的科学范式边界（全网模块度 \`Q = ${net.modularityQ}\`）。
2. **概念层 × 社会层双层耦合与真伪融合指数（$\text{PCI}_{ij}$）**
   - 对齐论文级主题共现矩阵 $C_{ij}$（概念层）与学者级跨范式合作矩阵 $S_{ij}$（社会层），定义范式耦合真实度指数：
     $$\text{PCI}_{ij} = \frac{S_{ij}}{1 + C_{ij}}$$
   - **作用**：区分 **“仅概念共现蹭热点”**（同一团队在单篇论文中同时贴两个标签，表现为 $C_{ij}$ 偏高但 $S_{ij}$ 偏低、$\text{PCI}_{ij} < 1$）与 **“跨学派团队实质协同”**（分属不同范式的团队真实联合署名，$\text{PCI}_{ij} \ge 2$）。
3. **结构洞机会评分（Structural Hole Opportunity Score, $\text{SHO}_{ij}$）**
   - 综合两个学派的近 5 年 OpenAlex 引文增速（$M_i, M_j$）、前沿年份（2018+）文献占比（$F_i, F_j$）以及现有社会/概念连接稀疏度（$S_{ij}, C_{ij}$）：
     $$\text{SHO}_{ij} = \frac{\sqrt{M_i \cdot M_j} \cdot \sqrt{F_i \cdot F_j}}{1 + \log_2(1 + S_{ij} + 2 C_{ij})}$$
   - **作用**：无需人工主观筛选，直接对所有跨学派组合量化打分，自动标定“**高增长、高前沿、但尚未打通**”的高价值科研结构洞。

---

## 二、Insight 1 · 六大研究学派格局与主题交叉矩阵

![Figure 1: 六大研究学派格局与主题交叉矩阵](./figures/fig1_school_landscape_structure.png)

### 核心发现
1. **“母核 + 强依附 + 独立前沿”的三层结构**：
   - **BMG 成分与制备学派**（534 人，585 篇涉及文献）是整个金属玻璃领域体量最大的基础母核。
   - **力学与剪切带学派**（论文交叉率 **88.3%**）与 **热力学与 GFA 学派**（**71.8%**）高度依附于具体合金体系，极少脱离材料成分孤立研究。
   - **高熵与多主元非晶学派**（交叉率 **45.9%**）与 **AI4Science 学派**（**52.0%**）具备更强的方法论与材料体系独立性。
2. **高熵学派“小而精、影响力登顶”**：高熵与多主元非晶学派虽然在金属玻璃语料中仅占 4.4% 学者规模（56 人），但其关联学者平均 \`h-index\` 高达 **82.0**（六大学派第一），且 2018 年后新文献占比达 **45.9%**，是近十年最具学术穿透力的新材料范式。

---

## 三、Insight 2 · 研究学派间合作超级网络与知识流动通道

![Figure 2: 研究学派间合作超级网络与知识流动通道](./figures/fig2_inter_school_network.png)

### 核心发现
1. **BMG 成分制备作为“中心母核”向五大范式辐射**：在跨学派合作超级网络中，**BMG 成分与制备**是所有其他范式交汇的中心枢纽——与**力学与剪切带**（239 边）、**非晶物理与弛豫**（194 边）、**热力学与 GFA**（171 边）、**AI4Science**（101 边）以及**高熵与多主元非晶**（51 边）均形成强连接通道。
2. **高熵与 AI4Science 之间的“结构洞”机遇**：力学（66.2%）、热力学（64.2%）、高熵（63.9%）与非晶物理（58.7%）均保持极高的跨派融合度，但从 6×6 合作矩阵可见，**高熵与多主元非晶学派**与 **AI4Science 学派**之间目前直接合作连线极少（主要各自接入 BMG 成分制备母核）。“**AI4Science × 高熵非晶成分与性能预测**”正是网络中尚未被充分填补的高价值结构洞（Structural Hole）。

### Top 8 跨学派合作通道

| 排名 | 跨学派融合通道 | 总合作边数 | 其中一作→通讯边 |
| :---: | --- | :---: | :---: |
${bridgeRows}

### 算法自动识别：Top 6 结构洞机会与真伪融合判定（$\text{SHO}_{ij}$ & $\text{PCI}_{ij}$）

| 排名 | 跨范式组合 | SHO 机会分 | PCI 真伪融合指数 | 社会合作边 ($S_{ij}$) | 概念共现 ($C_{ij}$) | 联合动能 ($M$) | 耦合形态判定 |
| :---: | --- | :---: | :---: | :---: | :---: | :---: | --- |
${shoRows}

---

## 四、Insight 3 · 研究学派三代演进与范式跃迁（2000–2025）

![Figure 3: 研究学派三代演进与范式跃迁](./figures/fig3_school_evolution_ai4sci.png)

### 核心发现
1. **清晰的三代研究学派接力演进**：
   - **第一代·经典奠基范式（中位年份 2007–2011）**：**热力学与 GFA**（2007）、**非晶物理与弛豫**（2009）、**力学与剪切带**（2009）与 **BMG 成分制备**（2011）奠定了金属玻璃的理论与实验基石，近五年被引保持稳态增长（\`1.46x–1.69x\`）。
   - **第二代·高熵多主元跃迁范式（中位年份 2017）**：**高熵合金与多主元非晶学派**突破传统单主元成分限制，2018 年后产出占比达 **45.9%**，近五年被引增速达 **2.26x**，人均年被引曲线领跑全网。
   - **第三代·数据驱动 AI4Science 范式（中位年份 2020）**：**AI4Science 与材料信息学学派** 80.0% 的文献集中于 2018 年之后，近五年被引增速高达 **3.90x**（全网断层第一），正在重构 GFA 预测、合金成分筛选与原子势建模的研究范式。

---

## 五、一键复现流水线

\`\`\`bash
# 完整执行：数据清洗 -> OpenAlex 指标补全 -> 六大范式学派分析 -> 生成 3 张核心图与本报告
node run_pipeline.mjs

# 离线快速重跑（复用 data/processed/author_profiles.json 缓存）
node run_pipeline.mjs --skip-api
\`\`\`
`;

  fs.writeFileSync(path.join(DOCS_DIR, 'school_insights.md'), md, 'utf8');
  console.log('[build] Generated docs/school_insights.md');
}

main();
