import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const PROC_DIR = path.join(ROOT, 'data', 'processed');
const FIG_DIR = path.join(ROOT, 'docs', 'figures');

fs.mkdirSync(FIG_DIR, { recursive: true });

const FONT = "'PingFang SC', 'Microsoft YaHei', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif";

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return n.toLocaleString('en-US');
  return String(n);
}

// ============================================================================
// FIGURE 1: 6 Scientific Paradigm Schools — Co-Occurrence Matrix & Structural Profile
// ============================================================================
function renderFig1(data) {
  const W = 1400, H = 760;
  const schools = data.schools;
  const scIds = schools.map(s => s.id);
  const parts = [];

  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
  parts.push(`<defs>
    <filter id="sh1" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.07"/>
    </filter>
  </defs>`);
  parts.push(`<rect width="${W}" height="${H}" fill="#f8fafc"/>`);

  // Header
  parts.push(`<rect x="0" y="0" width="${W}" height="86" fill="#ffffff"/>`);
  parts.push(`<line x1="0" y1="86" x2="${W}" y2="86" stroke="#e2e8f0" stroke-width="1"/>`);
  parts.push(`<text x="36" y="38" font-family="${FONT}" font-size="23" font-weight="700" fill="#0f172a">Figure 1 · 六大研究学派格局与主题交叉矩阵（Scientific Paradigm Landscape）</text>`);
  parts.push(`<text x="36" y="64" font-family="${FONT}" font-size="13.5" fill="#475569">按科学范式（非晶物理、BMG 成分制备、高熵合金、热力学/GFA、力学剪切带、AI4Science）划分学派，量化各学派主题交叉强度与成熟度结构</text>`);
  parts.push(`<rect x="${W - 228}" y="22" width="192" height="32" rx="16" fill="#eff6ff" stroke="#bfdbfe"/>`);
  parts.push(`<text x="${W - 132}" y="43" text-anchor="middle" font-family="${FONT}" font-size="12.5" font-weight="600" fill="#1d4ed8">Insight 1 · 学派格局</text>`);

  // Left Panel: 6×6 Paradigm Paper Co-Occurrence Matrix
  const lx = 28, ly = 104, lw = 710, lh = 628;
  parts.push(`<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh1)"/>`);
  parts.push(`<text x="${lx + 24}" y="${ly + 34}" font-family="${FONT}" font-size="16" font-weight="700" fill="#0f172a">6 × 6 研究学派主题共现矩阵（同篇文献交叉频次）</text>`);
  parts.push(`<text x="${lx + 24}" y="${ly + 55}" font-family="${FONT}" font-size="12" fill="#64748b">对角线 = 该学派涉及论文总数；非对角线 = 两个研究学派在同一篇论文中直接交汇的次数</text>`);

  const tinyLbl = {
    amorphous_physics: '非晶物理',
    bmg_synthesis: 'BMG制备',
    hea_mpea: '高熵非晶',
    thermo_gfa: '热力学GFA',
    mechanics_shear: '力学剪切带',
    ai4sci: 'AI4Sci',
  };

  const mx0 = lx + 168, my0 = ly + 112, cellW = 84, cellH = 72;
  schools.forEach((sc, i) => {
    parts.push(`<text x="${mx0 + i * cellW + cellW / 2}" y="${my0 - 14}" text-anchor="middle" font-family="${FONT}" font-size="11.5" font-weight="700" fill="${sc.color}">${tinyLbl[sc.id]}</text>`);
    parts.push(`<rect x="${lx + 20}" y="${my0 + i * cellH + 16}" width="5" height="38" rx="2.5" fill="${sc.color}"/>`);
    parts.push(`<text x="${lx + 32}" y="${my0 + i * cellH + 34}" font-family="${FONT}" font-size="12.5" font-weight="700" fill="#0f172a">${esc(sc.shortName)}</text>`);
    parts.push(`<text x="${lx + 32}" y="${my0 + i * cellH + 50}" font-family="${FONT}" font-size="10.5" fill="#64748b">交叉率 ${sc.crossPaperRatio}%</text>`);
  });

  scIds.forEach((id1, i) => {
    scIds.forEach((id2, j) => {
      const val = data.coOccurMatrix[id1][id2] || 0;
      const isDiag = i === j;
      let fill, txCol;
      if (isDiag) {
        const t = Math.min(1, Math.sqrt(val / 585));
        fill = `rgba(30, 64, 175, ${(0.18 + t * 0.72).toFixed(2)})`;
        txCol = t > 0.45 ? '#ffffff' : '#0f172a';
      } else {
        const t = Math.min(1, val / 150);
        fill = val === 0 ? '#f8fafc' : `rgba(8, 145, 178, ${(0.08 + t * 0.78).toFixed(2)})`;
        txCol = t > 0.55 ? '#ffffff' : (val === 0 ? '#cbd5e1' : '#0f172a');
      }
      const cx = mx0 + j * cellW;
      const cy = my0 + i * cellH;
      parts.push(`<rect x="${cx + 4}" y="${cy + 5}" width="${cellW - 8}" height="${cellH - 10}" rx="8" fill="${fill}" stroke="#e2e8f0"/>`);
      parts.push(`<text x="${cx + cellW / 2}" y="${cy + 41}" text-anchor="middle" font-family="${FONT}" font-size="${isDiag ? 15 : 13.5}" font-weight="${isDiag || val >= 20 ? 700 : 500}" fill="${txCol}">${val}</text>`);
    });
  });

  parts.push(`<rect x="${lx + 22}" y="${ly + lh - 58}" width="${lw - 44}" height="40" rx="8" fill="#f1f5f9"/>`);
  parts.push(`<text x="${lx + 36}" y="${ly + lh - 34}" font-family="${FONT}" font-size="11.2" fill="#334155"><tspan font-weight="700" fill="#0f172a">核心发现：</tspan>力学与剪切带（88.3%）和热力学/GFA（71.8%）高度依附 BMG 成分制备；高熵与 AI4Sci 是独立度最高的新兴范式。</text>`);

  // Right Panel: 6 Paradigm Structural Profile Comparison
  const rx = 756, ry = 104, rw = 616, rh = 628;
  parts.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh1)"/>`);
  parts.push(`<text x="${rx + 24}" y="${ry + 34}" font-family="${FONT}" font-size="16" font-weight="700" fill="#0f172a">六大研究学派规模、前沿度与影响力对比</text>`);
  parts.push(`<text x="${rx + 24}" y="${ry + 55}" font-family="${FONT}" font-size="12" fill="#64748b">对比学者体量、2018 年后新文献占比（前沿活跃度）与 OpenAlex 关联学者均 h-index</text>`);

  const c1 = rx + 22, c2 = rx + 168, c3 = rx + 332, c4 = rx + 502;
  parts.push(`<text x="${c1}" y="${ry + 88}" font-family="${FONT}" font-size="11.5" font-weight="700" fill="#64748b">研究学派</text>`);
  parts.push(`<text x="${c2}" y="${ry + 88}" font-family="${FONT}" font-size="11.5" font-weight="700" fill="#64748b">学者规模（占比）</text>`);
  parts.push(`<text x="${c3}" y="${ry + 88}" font-family="${FONT}" font-size="11.5" font-weight="700" fill="#64748b">2018+ 前沿度（中位年）</text>`);
  parts.push(`<text x="${c4}" y="${ry + 88}" font-family="${FONT}" font-size="11.5" font-weight="700" fill="#64748b">学派均 h-index</text>`);
  parts.push(`<line x1="${rx + 20}" y1="${ry + 98}" x2="${rx + rw - 20}" y2="${ry + 98}" stroke="#e2e8f0"/>`);

  const maxMem = Math.max(...schools.map(s => s.memberCount), 1);

  schools.forEach((sc, i) => {
    const rowY = ry + 114 + i * 76;
    if (i % 2 === 0) {
      parts.push(`<rect x="${rx + 16}" y="${rowY - 6}" width="${rw - 32}" height="66" rx="8" fill="#f8fafc"/>`);
    }
    parts.push(`<circle cx="${c1 + 6}" cy="${rowY + 18}" r="5.5" fill="${sc.color}"/>`);
    parts.push(`<text x="${c1 + 18}" y="${rowY + 22}" font-family="${FONT}" font-size="12.5" font-weight="700" fill="#0f172a">${esc(sc.shortName)}</text>`);
    parts.push(`<text x="${c1 + 18}" y="${rowY + 41}" font-family="${FONT}" font-size="10" fill="#64748b">${sc.totalTagPaperCount} 篇涉及文献</text>`);

    // Member scale bar
    const bw1 = (sc.memberCount / maxMem) * 116;
    parts.push(`<rect x="${c2}" y="${rowY + 12}" width="116" height="14" rx="7" fill="#e2e8f0"/>`);
    parts.push(`<rect x="${c2}" y="${rowY + 12}" width="${bw1.toFixed(1)}" height="14" rx="7" fill="${sc.color}" fill-opacity="0.88"/>`);
    parts.push(`<text x="${c2}" y="${rowY + 42}" font-family="${FONT}" font-size="11" fill="#334155"><tspan font-weight="700">${sc.memberCount}</tspan> 人 (${sc.memberShare}%)</text>`);

    // 2018+ Freshness bar
    const bw2 = (sc.recentShare / 100) * 124;
    parts.push(`<rect x="${c3}" y="${rowY + 12}" width="124" height="14" rx="7" fill="#e2e8f0"/>`);
    parts.push(`<rect x="${c3}" y="${rowY + 12}" width="${bw2.toFixed(1)}" height="14" rx="7" fill="#0891b2" fill-opacity="0.85"/>`);
    parts.push(`<text x="${c3}" y="${rowY + 42}" font-family="${FONT}" font-size="11" fill="#334155"><tspan font-weight="700">${sc.recentShare}%</tspan> · 中位 ${sc.medianYear}</text>`);

    // Avg h-index pill
    parts.push(`<rect x="${c4}" y="${rowY + 8}" width="84" height="36" rx="8" fill="${sc.color}" fill-opacity="0.14" stroke="${sc.color}" stroke-opacity="0.45"/>`);
    parts.push(`<text x="${c4 + 42}" y="${rowY + 31}" text-anchor="middle" font-family="${FONT}" font-size="14" font-weight="800" fill="${sc.color}">${sc.avgHIndex.toFixed(1)}</text>`);
  });

  parts.push(`<rect x="${rx + 22}" y="${ry + rh - 58}" width="${rw - 44}" height="40" rx="8" fill="#f1f5f9"/>`);
  parts.push(`<text x="${rx + 36}" y="${ry + rh - 34}" font-family="${FONT}" font-size="11.2" fill="#334155"><tspan font-weight="700" fill="#0f172a">结构亮点：</tspan>高熵学派体量精干但均 h=82.0 居首；AI4Sci 2018+ 文献占比 80%，是最年轻的高速赛道。</text>`);

  parts.push(`</svg>`);
  const svgPath = path.join(FIG_DIR, 'fig1_school_landscape_structure.svg');
  fs.writeFileSync(svgPath, parts.join('\n'), 'utf8');
  return { svgPath, width: W, height: H };
}

// ============================================================================
// FIGURE 2: Inter-Paradigm Super-Network + 6×6 Collaboration Matrix + Openness
// ============================================================================
function renderFig2(data) {
  const W = 1400, H = 780;
  const schools = data.schools;
  const scMap = new Map(schools.map(s => [s.id, s]));
  const parts = [];

  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
  parts.push(`<defs>
    <filter id="sh2" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.07"/>
    </filter>
  </defs>`);
  parts.push(`<rect width="${W}" height="${H}" fill="#f8fafc"/>`);

  // Header
  parts.push(`<rect x="0" y="0" width="${W}" height="86" fill="#ffffff"/>`);
  parts.push(`<line x1="0" y1="86" x2="${W}" y2="86" stroke="#e2e8f0" stroke-width="1"/>`);
  parts.push(`<text x="36" y="38" font-family="${FONT}" font-size="23" font-weight="700" fill="#0f172a">Figure 2 · 研究学派间合作超级网络与知识流动通道（Inter-Paradigm Network）</text>`);
  parts.push(`<text x="36" y="64" font-family="${FONT}" font-size="13.5" fill="#475569">全网跨学派合作边高达 ${data.network.interSchoolEdgeRatio}%（${data.network.interSchoolEdges} 条，模块度 Q = ${data.network.modularityQ}），揭示“BMG 成分制备为母核、五大范式深度互嵌”的网状融合格局</text>`);
  parts.push(`<rect x="${W - 228}" y="22" width="192" height="32" rx="16" fill="#fef3c7" stroke="#fde68a"/>`);
  parts.push(`<text x="${W - 132}" y="43" text-anchor="middle" font-family="${FONT}" font-size="12.5" font-weight="600" fill="#b45309">Insight 2 · 范式融合</text>`);

  // Left Panel: Hub-and-Spoke / Radial Inter-Paradigm Super-Network (BMG at center, 5 paradigms around it!)
  const lx = 28, ly = 104, lw = 780, lh = 648;
  parts.push(`<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh2)"/>`);
  parts.push(`<text x="${lx + 24}" y="${ly + 34}" font-family="${FONT}" font-size="16" font-weight="700" fill="#0f172a">六大研究学派合作超级网络（中心母核 + 五大分支范式）</text>`);
  parts.push(`<text x="${lx + 24}" y="${ly + 55}" font-family="${FONT}" font-size="12" fill="#64748b">节点大小 = 学派学者规模；连线粗细与数字 = 跨学派学者合作边数；虚线外圈 = 高开放度学派（&gt;60%）</text>`);

  const cx = lx + lw / 2;
  const cy = ly + lh / 2 + 8;
  const ringR = 205;

  // Put BMG Synthesis in the exact center as the mother paradigm, and the 5 other paradigms in a crisp pentagon around it!
  const outerIds = ['amorphous_physics', 'mechanics_shear', 'thermo_gfa', 'hea_mpea', 'ai4sci'];
  const pos = new Map();
  pos.set('bmg_synthesis', { x: cx, y: cy, ang: null, isCenter: true, sc: scMap.get('bmg_synthesis') });
  outerIds.forEach((id, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    pos.set(id, {
      x: cx + Math.cos(ang) * ringR * 1.08,
      y: cy + Math.sin(ang) * ringR * 0.94,
      ang,
      isCenter: false,
      sc: scMap.get(id),
    });
  });

  parts.push(`<circle cx="${cx}" cy="${cy}" r="${ringR * 0.98}" fill="none" stroke="#f1f5f9" stroke-width="2" stroke-dasharray="5,5"/>`);

  const maxW = Math.max(...data.interSchoolLinks.map(l => l.weight), 1);
  for (const l of data.interSchoolLinks) {
    const p1 = pos.get(l.source), p2 = pos.get(l.target);
    if (!p1 || !p2) continue;
    const isHubLink = p1.isCenter || p2.isCenter;
    const sw = 1.4 + (l.weight / maxW) * 10;
    const strokeCol = isHubLink ? '#059669' : (l.weight >= 50 ? '#1d4ed8' : '#94a3b8');
    const opacity = isHubLink ? 0.58 : (l.weight >= 50 ? 0.52 : 0.34);

    if (isHubLink) {
      parts.push(`<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${strokeCol}" stroke-opacity="${opacity}" stroke-width="${sw.toFixed(1)}"/>`);
      const mx = p1.x * 0.45 + p2.x * 0.55;
      const my = p1.y * 0.45 + p2.y * 0.55;
      parts.push(`<rect x="${(mx - 16).toFixed(1)}" y="${(my - 10).toFixed(1)}" width="32" height="19" rx="9.5" fill="#ffffff" stroke="${strokeCol}" stroke-width="1.3"/>`);
      parts.push(`<text x="${mx.toFixed(1)}" y="${(my + 3.5).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="700" fill="#065f46">${l.weight}</text>`);
    } else {
      // Curve outward slightly along the pentagon perimeter so outer links don't cross the center node
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const dx = mx - cx, dy = my - cy;
      const ctrlX = mx + dx * 0.22;
      const ctrlY = my + dy * 0.22;
      parts.push(`<path d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" fill="none" stroke="${strokeCol}" stroke-opacity="${opacity}" stroke-width="${sw.toFixed(1)}"/>`);
      if (l.weight >= 18) {
        const lxPos = 0.25 * p1.x + 0.5 * ctrlX + 0.25 * p2.x;
        const lyPos = 0.25 * p1.y + 0.5 * ctrlY + 0.25 * p2.y;
        parts.push(`<rect x="${(lxPos - 15).toFixed(1)}" y="${(lyPos - 10).toFixed(1)}" width="30" height="19" rx="9.5" fill="#ffffff" stroke="${strokeCol}" stroke-width="1.2"/>`);
        parts.push(`<text x="${lxPos.toFixed(1)}" y="${(lyPos + 3.5).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="10.5" font-weight="700" fill="#1e3a8a">${l.weight}</text>`);
      }
    }
  }

  // Highlight #1 Structural Hole Opportunity (SHO_ij) with a dashed crimson/amber opportunity arc
  const topHole = (data.structuralHoles || [])[0];
  if (topHole) {
    const h1 = pos.get(topHole.source);
    const h2 = pos.get(topHole.target);
    if (h1 && h2) {
      const mx = (h1.x + h2.x) / 2;
      const my = (h1.y + h2.y) / 2;
      const dx = mx - cx, dy = my - cy;
      const ctrlX = mx + dx * 0.28;
      const ctrlY = my + dy * 0.28;
      parts.push(`<path d="M ${h1.x.toFixed(1)} ${h1.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${h2.x.toFixed(1)} ${h2.y.toFixed(1)}" fill="none" stroke="#dc2626" stroke-width="2.6" stroke-dasharray="6,4" stroke-opacity="0.9"/>`);
      const lxPos = 0.25 * h1.x + 0.5 * ctrlX + 0.25 * h2.x;
      const lyPos = 0.25 * h1.y + 0.5 * ctrlY + 0.25 * h2.y;
      parts.push(`<rect x="${(lxPos - 58).toFixed(1)}" y="${(lyPos - 12).toFixed(1)}" width="116" height="22" rx="11" fill="#fef2f2" stroke="#dc2626" stroke-width="1.4"/>`);
      parts.push(`<text x="${lxPos.toFixed(1)}" y="${(lyPos + 3).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="10.5" font-weight="800" fill="#b91c1c">#1 结构洞 SHO=${topHole.shoScore}</text>`);
    }
  }

  // Draw the 6 Paradigm nodes
  for (const [id, { x, y, ang, isCenter, sc }] of pos.entries()) {
    const r = isCenter ? 54 : Math.max(30, Math.min(44, 22 + Math.sqrt(sc.memberCount) * 1.45));
    parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 6).toFixed(1)}" fill="${sc.color}" fill-opacity="0.12" stroke="${sc.color}" stroke-opacity="0.5" stroke-width="1.8" stroke-dasharray="${sc.opennessRatio >= 60 ? '5,3' : 'none'}"/>`);
    parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${sc.color}" stroke="#ffffff" stroke-width="3"/>`);
    parts.push(`<text x="${x.toFixed(1)}" y="${(y - 3).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="${isCenter ? 14 : 13}" font-weight="800" fill="#ffffff">${isCenter ? 'BMG制备' : `${sc.memberCount}人`}</text>`);
    parts.push(`<text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" text-anchor="middle" font-family="${FONT}" font-size="10.5" fill="#f8fafc">${isCenter ? `${sc.memberCount}人 · 母核` : `开放 ${sc.opennessRatio}%`}</text>`);

    if (!isCenter) {
      const isTop = Math.sin(ang) < -0.7;
      const isBot = Math.sin(ang) > 0.65;
      const isRight = Math.cos(ang) > 0.2;
      const lblX = isTop ? x : (isRight ? x + r + 14 : x - r - 14);
      const lblY = isTop ? y - r - 24 : (isBot ? y + r + 20 : y - 2);
      const anchor = isTop ? 'middle' : (isRight ? 'start' : 'end');
      parts.push(`<text x="${lblX.toFixed(1)}" y="${lblY.toFixed(1)}" text-anchor="${anchor}" font-family="${FONT}" font-size="13" font-weight="700" fill="#0f172a">${esc(sc.shortName)}</text>`);
      parts.push(`<text x="${lblX.toFixed(1)}" y="${(lblY + 15).toFixed(1)}" text-anchor="${anchor}" font-family="${FONT}" font-size="10.5" fill="#64748b">跨派 ${sc.externalEdges} 边 · 内聚 ${sc.cohesionRatio}%</text>`);
    }
  }

  const holeText = topHole
    ? `算法自动标定 #1 结构洞：${topHole.pair}（SHO=${topHole.shoScore}，合作边 ${topHole.socialEdges}，PCI=${topHole.pciScore}）。`
    : '高熵与 AI4Sci 尚未直接互通。';
  parts.push(`<rect x="${lx + 22}" y="${ly + lh - 54}" width="${lw - 44}" height="38" rx="8" fill="#fef2f2" stroke="#fecaca"/>`);
  parts.push(`<text x="${lx + 36}" y="${ly + lh - 31}" font-family="${FONT}" font-size="11.2" fill="#991b1b"><tspan font-weight="700">核心拓扑与结构洞洞察：</tspan>BMG 制备为母核；${esc(holeText)}</text>`);

  // Top-Right Panel: 6×6 Inter-Paradigm Collaboration Matrix
  const rx = 826, ry = 104, rw = 546, rh1 = 354;
  parts.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh1}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh2)"/>`);
  parts.push(`<text x="${rx + 22}" y="${ry + 32}" font-family="${FONT}" font-size="15.5" font-weight="700" fill="#0f172a">6 × 6 学派合作边强度矩阵（学者合作连线）</text>`);
  parts.push(`<text x="${rx + 22}" y="${ry + 51}" font-family="${FONT}" font-size="11.5" fill="#64748b">深蓝对角线 = 学派内部合作边；青色非对角线 = 跨学派合作通道</text>`);

  const mx0 = rx + 132, my0 = ry + 90, cw = 64, ch = 39;
  const tinyNames = {
    amorphous_physics: '非晶物理',
    bmg_synthesis: 'BMG制备',
    hea_mpea: '高熵非晶',
    thermo_gfa: '热力学',
    mechanics_shear: '力学剪切',
    ai4sci: 'AI4Sci',
  };
  const sIds = schools.map(s => s.id);
  sIds.forEach((id, i) => {
    const sc = scMap.get(id);
    parts.push(`<text x="${mx0 + i * cw + cw / 2}" y="${my0 - 10}" text-anchor="middle" font-family="${FONT}" font-size="10.5" font-weight="700" fill="${sc.color}">${tinyNames[id]}</text>`);
    parts.push(`<text x="${mx0 - 10}" y="${my0 + i * ch + 24}" text-anchor="end" font-family="${FONT}" font-size="11" font-weight="600" fill="#334155">${esc(sc.shortName)}</text>`);
  });

  sIds.forEach((id1, i) => {
    sIds.forEach((id2, j) => {
      const val = data.schoolMatrix[id1][id2] || 0;
      const isDiag = i === j;
      let fill, txCol;
      if (isDiag) {
        const t = Math.min(1, val / 850);
        fill = `rgba(30, 64, 175, ${(0.18 + t * 0.72).toFixed(2)})`;
        txCol = t > 0.45 ? '#ffffff' : '#0f172a';
      } else {
        const t = Math.min(1, val / 240);
        fill = val === 0 ? '#f8fafc' : `rgba(8, 145, 178, ${(0.08 + t * 0.78).toFixed(2)})`;
        txCol = t > 0.52 ? '#ffffff' : (val === 0 ? '#cbd5e1' : '#0f172a');
      }
      parts.push(`<rect x="${mx0 + j * cw + 2}" y="${my0 + i * ch + 2}" width="${cw - 4}" height="${ch - 4}" rx="5" fill="${fill}" stroke="#e2e8f0"/>`);
      parts.push(`<text x="${mx0 + j * cw + cw / 2}" y="${my0 + i * ch + 24}" text-anchor="middle" font-family="${FONT}" font-size="12" font-weight="${isDiag || val >= 50 ? 700 : 500}" fill="${txCol}">${val}</text>`);
    });
  });

  // Bottom-Right Panel: Cross-Paradigm Openness Bar
  const ry2 = ry + rh1 + 18, rh2 = 276;
  parts.push(`<rect x="${rx}" y="${ry2}" width="${rw}" height="${rh2}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh2)"/>`);
  parts.push(`<text x="${rx + 22}" y="${ry2 + 30}" font-family="${FONT}" font-size="15.5" font-weight="700" fill="#0f172a">各学派跨界融合度对比（跨学派合作边占比）</text>`);
  parts.push(`<text x="${rx + 22}" y="${ry2 + 49}" font-family="${FONT}" font-size="11.5" fill="#64748b">力学、热力学与高熵学派跨界融合度均超 63%，呈现极强的多范式协同特征</text>`);

  const sortedOpen = [...schools].sort((a, b) => b.opennessRatio - a.opennessRatio);
  const bx0 = rx + 148, barTotalW = 296;
  sortedOpen.forEach((sc, i) => {
    const y = ry2 + 76 + i * 31;
    const wOpen = (sc.opennessRatio / 100) * barTotalW;
    const wCoh = barTotalW - wOpen;
    parts.push(`<text x="${rx + 22}" y="${y + 12}" font-family="${FONT}" font-size="11.5" font-weight="600" fill="#0f172a">${esc(sc.shortName)}</text>`);
    parts.push(`<rect x="${bx0}" y="${y}" width="${wOpen.toFixed(1)}" height="16" rx="4" fill="${sc.color}" fill-opacity="0.88"/>`);
    parts.push(`<rect x="${(bx0 + wOpen + 2).toFixed(1)}" y="${y}" width="${Math.max(0, wCoh - 2).toFixed(1)}" height="16" rx="4" fill="#e2e8f0"/>`);
    parts.push(`<text x="${bx0 + barTotalW + 10}" y="${y + 12}" font-family="${FONT}" font-size="11.5" font-weight="700" fill="${sc.color}">${sc.opennessRatio.toFixed(1)}% 跨派</text>`);
  });

  parts.push(`</svg>`);
  const svgPath = path.join(FIG_DIR, 'fig2_inter_school_network.svg');
  fs.writeFileSync(svgPath, parts.join('\n'), 'utf8');
  return { svgPath, width: W, height: H };
}

// ============================================================================
// FIGURE 3: 3-Generation Paradigm Evolution (2000–2025) & Citation Velocity
// ============================================================================
function renderFig3(data) {
  const W = 1400, H = 780;
  const schools = data.schools;
  const parts = [];

  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
  parts.push(`<defs>
    <filter id="sh3" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.07"/>
    </filter>
  </defs>`);
  parts.push(`<rect width="${W}" height="${H}" fill="#f8fafc"/>`);

  // Header
  parts.push(`<rect x="0" y="0" width="${W}" height="86" fill="#ffffff"/>`);
  parts.push(`<line x1="0" y1="86" x2="${W}" y2="86" stroke="#e2e8f0" stroke-width="1"/>`);
  parts.push(`<text x="36" y="38" font-family="${FONT}" font-size="23" font-weight="700" fill="#0f172a">Figure 3 · 研究学派三代演进与范式跃迁（2000–2025 Paradigm Evolution）</text>`);
  parts.push(`<text x="36" y="64" font-family="${FONT}" font-size="13.5" fill="#475569">基于 OpenAlex 2012–2024 年被引曲线与 25 年核心语料，揭示“经典 BMG/物理/力学奠基 → 高熵多主元跃迁 → AI4Science 爆发”的三代范式演进</text>`);
  parts.push(`<rect x="${W - 228}" y="22" width="192" height="32" rx="16" fill="#ecfeff" stroke="#a5f3fc"/>`);
  parts.push(`<text x="${W - 132}" y="43" text-anchor="middle" font-family="${FONT}" font-size="12.5" font-weight="600" fill="#0e7490">Insight 3 · 范式演进</text>`);

  // Top KPI strip
  const kpis = [
    { num: '6 大', lbl: '科学范式学派', sub: `覆盖 ${data.network.totalPapers} 篇核心文献 / ${data.network.totalNodes} 人`, col: '#1d4ed8' },
    { num: `${data.network.interSchoolEdgeRatio}%`, lbl: '跨学派合作占比', sub: `${data.network.interSchoolEdges} 条跨范式连线 (Q=${data.network.modularityQ})`, col: '#059669' },
    { num: '2.26x', lbl: '高熵学派增速', sub: '中位年 2017 · 均 h=82.0 居首', col: '#dc2626' },
    { num: '3.90x', lbl: 'AI4Sci 增速第一', sub: '中位年 2020 · 2018+ 占 80%', col: '#0891b2' },
  ];
  kpis.forEach((k, i) => {
    const kx = 28 + i * 340;
    parts.push(`<rect x="${kx}" y="102" width="324" height="72" rx="10" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh3)"/>`);
    parts.push(`<rect x="${kx}" y="102" width="5" height="72" rx="2" fill="${k.col}"/>`);
    parts.push(`<text x="${kx + 20}" y="135" font-family="${FONT}" font-size="24" font-weight="800" fill="${k.col}">${k.num}</text>`);
    parts.push(`<text x="${kx + 116}" y="130" font-family="${FONT}" font-size="13" font-weight="700" fill="#0f172a">${k.lbl}</text>`);
    parts.push(`<text x="${kx + 116}" y="151" font-family="${FONT}" font-size="11.5" fill="#64748b">${k.sub}</text>`);
  });

  // Middle-Left Panel: 6 Paradigm OpenAlex Citation Curves (2012-2024)
  const lx = 28, ly = 192, lw = 736, lh = 322;
  parts.push(`<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh3)"/>`);
  parts.push(`<text x="${lx + 22}" y="${ly + 30}" font-family="${FONT}" font-size="15.5" font-weight="700" fill="#0f172a">六大研究学派 OpenAlex 人均年被引演化曲线（2012–2024）</text>`);
  parts.push(`<text x="${lx + 22}" y="${ly + 49}" font-family="${FONT}" font-size="11.5" fill="#64748b">高熵与多主元非晶学派领跑高被引曲线，AI4Science 自 2017 年起呈现最陡峭的指数爬坡</text>`);

  const cx0 = lx + 64, cy0 = ly + 68, cw = lw - 96, ch = 190;
  const years = schools[0].yearlyAvgCites.map(r => r.year);
  const maxC = Math.max(...schools.flatMap(s => s.yearlyAvgCites.map(r => r.avgCites)), 1000);
  const yMax = Math.ceil(maxC / 1000) * 1000;
  const xS = (idx) => cx0 + (idx / Math.max(1, years.length - 1)) * cw;
  const yS = (v) => cy0 + ch - (v / yMax) * ch;

  for (let i = 0; i <= 4; i++) {
    const val = (yMax / 4) * i;
    const y = yS(val);
    parts.push(`<line x1="${cx0}" y1="${y.toFixed(1)}" x2="${cx0 + cw}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="2,3"/>`);
    parts.push(`<text x="${cx0 - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="${FONT}" font-size="11" fill="#64748b">${fmtNum(Math.round(val))}</text>`);
  }
  years.forEach((yr, idx) => {
    if (idx % 2 === 0 || idx === years.length - 1) {
      parts.push(`<text x="${xS(idx).toFixed(1)}" y="${cy0 + ch + 18}" text-anchor="middle" font-family="${FONT}" font-size="11" fill="#64748b">${yr}</text>`);
    }
  });

  const idx17 = years.indexOf(2017);
  if (idx17 >= 0) {
    const x17 = xS(idx17);
    parts.push(`<line x1="${x17.toFixed(1)}" y1="${cy0}" x2="${x17.toFixed(1)}" y2="${cy0 + ch}" stroke="#94a3b8" stroke-dasharray="4,4"/>`);
    parts.push(`<text x="${(x17 + 6).toFixed(1)}" y="${cy0 + 14}" font-family="${FONT}" font-size="10.5" fill="#475569">2017+ 高熵与 AI4Sci 加速</text>`);
  }

  for (const sc of schools) {
    const dPath = sc.yearlyAvgCites.map((r, i) => `${i === 0 ? 'M' : 'L'} ${xS(i).toFixed(1)} ${yS(r.avgCites).toFixed(1)}`).join(' ');
    const isHighlight = sc.id === 'hea_mpea' || sc.id === 'ai4sci';
    parts.push(`<path d="${dPath}" fill="none" stroke="${sc.color}" stroke-width="${isHighlight ? 3.2 : 2}" stroke-opacity="${isHighlight ? 0.96 : 0.72}"/>`);
    const last = sc.yearlyAvgCites[sc.yearlyAvgCites.length - 1];
    parts.push(`<circle cx="${xS(years.length - 1).toFixed(1)}" cy="${yS(last.avgCites).toFixed(1)}" r="${isHighlight ? 4.5 : 3.5}" fill="${sc.color}" stroke="#ffffff" stroke-width="1.5"/>`);
  }

  schools.forEach((sc, i) => {
    const row = i < 3 ? 0 : 1;
    const colIdx = i % 3;
    const x = lx + 30 + colIdx * 234;
    const y = ly + lh - 28 + row * 17;
    parts.push(`<line x1="${x}" y1="${y - 4}" x2="${x + 18}" y2="${y - 4}" stroke="${sc.color}" stroke-width="3"/>`);
    parts.push(`<text x="${x + 24}" y="${y}" font-family="${FONT}" font-size="11" fill="#334155">${esc(sc.shortName)}</text>`);
  });

  // Middle-Right Panel: Paradigm Citation Momentum & Generational Wave
  const rx = 780, ry = 192, rw = 592, rh = 322;
  parts.push(`<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh3)"/>`);
  parts.push(`<text x="${rx + 22}" y="${ry + 30}" font-family="${FONT}" font-size="15.5" font-weight="700" fill="#0f172a">三代研究学派增长动能（2020–24 vs 2015–19 引文倍率）</text>`);
  parts.push(`<text x="${rx + 22}" y="${ry + 49}" font-family="${FONT}" font-size="11.5" fill="#64748b">第三代 AI4Sci (3.90x) → 第二代高熵非晶 (2.26x) → 第一代经典四大范式 (1.46–1.69x)</text>`);

  const sortedMom = [...schools].sort((a, b) => b.citationMomentum - a.citationMomentum);
  const maxM = Math.max(...sortedMom.map(s => s.citationMomentum), 4.0);
  const mBarX = rx + 152, mBarW = 280;
  const x1x = mBarX + (1.0 / maxM) * mBarW;
  parts.push(`<line x1="${x1x.toFixed(1)}" y1="${ry + 68}" x2="${x1x.toFixed(1)}" y2="${ry + rh - 24}" stroke="#94a3b8" stroke-dasharray="3,3"/>`);

  sortedMom.forEach((sc, i) => {
    const y = ry + 84 + i * 38;
    const bw = (sc.citationMomentum / maxM) * mBarW;
    parts.push(`<text x="${rx + 22}" y="${y + 12}" font-family="${FONT}" font-size="12" font-weight="700" fill="#0f172a">${i + 1}. ${esc(sc.shortName)}</text>`);
    parts.push(`<rect x="${mBarX}" y="${y}" width="${mBarW}" height="16" rx="8" fill="#f1f5f9"/>`);
    parts.push(`<rect x="${mBarX}" y="${y}" width="${bw.toFixed(1)}" height="16" rx="8" fill="${sc.color}" fill-opacity="0.9"/>`);
    parts.push(`<text x="${mBarX + bw + 8}" y="${y + 13}" font-family="${FONT}" font-size="12.5" font-weight="800" fill="${sc.color}">${sc.citationMomentum.toFixed(2)}x</text>`);
    parts.push(`<text x="${rx + rw - 18}" y="${y + 12}" text-anchor="end" font-family="${FONT}" font-size="10.5" fill="#64748b">中位年 ${sc.medianYear}</text>`);
  });

  // Bottom Panel: 2000-2025 Annual Paper Share by Paradigm School (Stacked Bar)
  const bx = 28, by = 532, bw = 1344, bh = 224;
  parts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="12" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh3)"/>`);
  parts.push(`<text x="${bx + 22}" y="${by + 30}" font-family="${FONT}" font-size="15.5" font-weight="700" fill="#0f172a">2000–2025 六大研究学派论文产出堆叠演化</text>`);
  parts.push(`<text x="${bx + 22}" y="${by + 49}" font-family="${FONT}" font-size="11.5" fill="#64748b">清晰呈现金属玻璃 25 年范式更迭：经典 GFA/力学/非晶物理奠基 → 2014 年后高熵多主元兴起 → 2018 年后 AI4Science 快速扩张</text>`);

  const yData = data.yearlySchoolPapers.filter(d => d.year >= 2000 && d.year <= 2025);
  const bx0 = bx + 54, by0 = by + 68, plotW = bw - 88, plotH = 114;
  const maxTot = Math.max(...yData.map(d => d.total), 10);
  const step = plotW / yData.length;
  const bWidth = Math.max(12, step * 0.66);

  for (let i = 0; i <= 3; i++) {
    const v = Math.round((maxTot / 3) * i);
    const y = by0 + plotH - (v / maxTot) * plotH;
    parts.push(`<line x1="${bx0}" y1="${y.toFixed(1)}" x2="${bx0 + plotW}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="2,3"/>`);
    parts.push(`<text x="${bx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="${FONT}" font-size="10.5" fill="#64748b">${v}</text>`);
  }

  const stackOrder = ['thermo_gfa', 'mechanics_shear', 'amorphous_physics', 'bmg_synthesis', 'hea_mpea', 'ai4sci'];
  const scColorMap = Object.fromEntries(schools.map(s => [s.id, s.color]));

  yData.forEach((d, i) => {
    const x = bx0 + i * step + (step - bWidth) / 2;
    let curY = by0 + plotH;
    for (const id of stackOrder) {
      const cnt = d[id] || 0;
      if (cnt <= 0) continue;
      const h = (cnt / maxTot) * plotH;
      curY -= h;
      parts.push(`<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${bWidth.toFixed(1)}" height="${h.toFixed(1)}" fill="${scColorMap[id]}" fill-opacity="0.88"/>`);
    }
    if (d.year % 2 === 0 || d.year === 2025) {
      parts.push(`<text x="${(x + bWidth / 2).toFixed(1)}" y="${by0 + plotH + 16}" text-anchor="middle" font-family="${FONT}" font-size="10.5" fill="#64748b">${d.year}</text>`);
    }
  });

  // Compact horizontal legend in top-right of bottom panel (generous room)
  let sLegX = bx + bw - 680;
  for (const id of stackOrder) {
    const sc = schools.find(s => s.id === id);
    parts.push(`<rect x="${sLegX}" y="${by + 16}" width="10" height="10" rx="2" fill="${sc.color}"/>`);
    parts.push(`<text x="${sLegX + 14}" y="${by + 25}" font-family="${FONT}" font-size="10.5" fill="#334155">${esc(sc.shortName)}</text>`);
    sLegX += sc.shortName.length * 10 + 28;
  }

  parts.push(`</svg>`);
  const svgPath = path.join(FIG_DIR, 'fig3_school_evolution_ai4sci.svg');
  fs.writeFileSync(svgPath, parts.join('\n'), 'utf8');
  return { svgPath, width: W, height: H };
}

function findEdge() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  return candidates.find(p => fs.existsSync(p)) || null;
}

function renderPngWithEdge(edgePath, svgPath, width, height) {
  const pngPath = svgPath.replace(/\.svg$/i, '.png');
  const fileUrl = 'file:///' + svgPath.replace(/\\/g, '/');
  try {
    execFileSync(edgePath, [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=2',
      `--window-size=${width},${height}`,
      `--screenshot=${pngPath}`,
      fileUrl,
    ], { stdio: 'pipe', timeout: 25000 });
    return pngPath;
  } catch (err) {
    console.warn(`[build] Edge PNG export skipped for ${path.basename(svgPath)}: ${err.message}`);
    return null;
  }
}

function main() {
  const data = JSON.parse(fs.readFileSync(path.join(PROC_DIR, 'school_insights.json'), 'utf8'));
  const figs = [
    renderFig1(data),
    renderFig2(data),
    renderFig3(data),
  ];
  console.log('[build] Generated 3 Scientific Paradigm School SVG figures in docs/figures/');

  const edgePath = findEdge();
  if (edgePath && !process.argv.includes('--svg-only')) {
    for (const f of figs) {
      const png = renderPngWithEdge(edgePath, f.svgPath, f.width, f.height);
      if (png) console.log(`[build] Exported 2x PNG: ${path.relative(ROOT, png)}`);
    }
  }
}

main();
