import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const PROC_DIR = path.join(ROOT, 'data', 'processed');

// Six Scientific Paradigm Schools (研究学派 / 学术范式，非大学/机构划分)
const SCHOOLS = [
  {
    id: 'amorphous_physics',
    name: '非晶物理与弛豫动力学学派',
    shortName: '非晶物理与弛豫',
    enName: 'Amorphous Physics & Relaxation Dynamics',
    focus: 'β弛豫、空间非均匀性、玻璃转变与过冷液体动力学',
    color: '#2563eb', // Blue
    re: /relaxation|dynamics|fragility|heterogeneit|icosahedr|short[\s-]range|medium[\s-]range|free\s*volume|glass\s*transition|supercooled|boson\s*peak|aging|rejuvenation|diffusion|viscosity|liquid[\s-]liquid|atomic\s*structure/i,
  },
  {
    id: 'bmg_synthesis',
    name: '大块金属玻璃成分与制备学派',
    shortName: 'BMG 成分与制备',
    enName: 'Bulk Metallic Glass Composition & Synthesis',
    focus: 'Zr/Cu/Fe/Pd 块体非晶合金体系、热塑成形与增材制造',
    color: '#059669', // Emerald
    re: /bulk\s*metallic|bmg\b|metallic\s*glass|amorphous\s*alloy|composition|synthesis|casting|thermoplastic|additive\s*manufacturing|3d\s*print|ribbon|thin\s*film|vitreloy|zr[\s-]based|cu[\s-]zr|fe[\s-]based|pd[\s-]based/i,
  },
  {
    id: 'hea_mpea',
    name: '高熵合金与多主元非晶学派',
    shortName: '高熵与多主元非晶',
    enName: 'High-Entropy Alloys & Multi-Principal-Element Glasses',
    focus: '高熵合金、高熵块体非晶、鸡尾酒效应与多主元协同设计',
    color: '#dc2626', // Red
    re: /high[\s-]entropy|multi[\s-]principal|equiatomic|cantor|medium[\s-]entropy|\bheas?\b|\bhe[\s-]?bmgs?\b|cocktail\s*effect/i,
  },
  {
    id: 'thermo_gfa',
    name: '热力学与玻璃形成能力学派',
    shortName: '热力学与 GFA',
    enName: 'Thermodynamics & Glass-Forming Ability (GFA)',
    focus: '玻璃形成能力判据、晶化动力学、形核与过冷液相区稳定性',
    color: '#7c3aed', // Violet
    re: /glass[\s-]forming|\bgfa\b|thermodynamic|crystallization|stability|enthalpy|phase\s*diagram|calorimet|undercooled|nucleation|kinetics|eutectic|liquidus|fragility\s*index/i,
  },
  {
    id: 'mechanics_shear',
    name: '力学行为与剪切带机制学派',
    shortName: '力学与剪切带',
    enName: 'Mechanical Behavior & Shear Band Mechanics',
    focus: '室温塑性、剪切带演化、STZ 机制、锯齿流变与强韧化',
    color: '#ea580c', // Orange
    re: /mechanical|shear\s*band|plasticit|ductilit|fracture|toughness|strength|hardness|deformation|serrated|yield|\bstz\b|shear\s*transformation|fatigue|creep|nanoindentation|modulus|elastic/i,
  },
  {
    id: 'ai4sci',
    name: 'AI4Science 与材料信息学学派',
    shortName: 'AI4Science 学派',
    enName: 'AI4Science & Materials Informatics',
    focus: '机器学习 GFA 预测、神经网络势函数、高通量筛选与数据驱动设计',
    color: '#0891b2', // Cyan
    re: /machine\s*learning|deep\s*learning|neural\s*network|artificial\s*intelligence|materials\s*informatics|high[\s-]throughput|data[\s-]driven|random\s*forest|graph\s*neural|gaussian\s*process|bayesian|active\s*learning|surrogate|descriptor|combinatorial|predicting.*glass/i,
  },
];

// Priority order when choosing a paper's PRIMARY paradigm (specific paradigms first, general BMG composition fallback)
const PRIMARY_PRIORITY = ['ai4sci', 'hea_mpea', 'mechanics_shear', 'thermo_gfa', 'amorphous_physics', 'bmg_synthesis'];

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function tagPaperParadigms(title) {
  const t = title || '';
  const hits = [];
  for (const sc of SCHOOLS) {
    if (sc.re.test(t)) hits.push(sc.id);
  }
  if (hits.length === 0) hits.push('bmg_synthesis');
  const primary = PRIMARY_PRIORITY.find(id => hits.includes(id)) || hits[0];
  return { primary, tags: hits };
}

function computeModularity(nodes, edges, schoolOf) {
  const deg = new Map();
  let m2 = 0;
  for (const e of edges) {
    const w = e.w || 1;
    deg.set(e.s, (deg.get(e.s) || 0) + w);
    deg.set(e.t, (deg.get(e.t) || 0) + w);
    m2 += 2 * w;
  }
  if (m2 === 0) return 0;
  const commIn = new Map();
  const commTot = new Map();
  for (const n of nodes) {
    const c = schoolOf.get(n.id);
    if (!c) continue;
    commTot.set(c, (commTot.get(c) || 0) + (deg.get(n.id) || 0));
  }
  for (const e of edges) {
    const cs = schoolOf.get(e.s), ct = schoolOf.get(e.t);
    if (cs && cs === ct) commIn.set(cs, (commIn.get(cs) || 0) + 2 * (e.w || 1));
  }
  let Q = 0;
  for (const [c, tot] of commTot.entries()) {
    Q += ((commIn.get(c) || 0) / m2) - Math.pow(tot / m2, 2);
  }
  return Number(Q.toFixed(4));
}

function main() {
  const net = JSON.parse(fs.readFileSync(path.join(PROC_DIR, 'clean_network.json'), 'utf8'));
  const profilesData = JSON.parse(fs.readFileSync(path.join(PROC_DIR, 'author_profiles.json'), 'utf8'));
  const csvLines = fs.readFileSync(path.join(PROC_DIR, 'clean_papers.csv'), 'utf8').split(/\r?\n/).slice(1).filter(Boolean);
  const papers = csvLines.map(l => {
    const [title, year, doi, , fa, ca] = parseCsvLine(l);
    const { primary, tags } = tagPaperParadigms(title);
    return { title, year: parseInt(year, 10) || 2020, doi, fa, ca, primary, tags };
  });

  const profileMap = new Map(profilesData.authors.map(a => [a.name, a]));
  const schoolIds = SCHOOLS.map(s => s.id);

  // 1. Accumulate each scholar's paradigm paper counts
  const authorParadigmCounts = new Map();
  const addAuthorTag = (name, scId, weight = 1) => {
    if (!authorParadigmCounts.has(name)) authorParadigmCounts.set(name, {});
    const m = authorParadigmCounts.get(name);
    m[scId] = (m[scId] || 0) + weight;
  };

  // Paper-level paradigm co-occurrence matrix (how often two paradigms co-occur in the same paper)
  const coOccurMatrix = {};
  for (const s1 of schoolIds) {
    coOccurMatrix[s1] = {};
    for (const s2 of schoolIds) coOccurMatrix[s1][s2] = 0;
  }

  const yearlySchoolPapers = {};
  for (let y = 2000; y <= 2025; y++) {
    yearlySchoolPapers[y] = { year: y, total: 0 };
    for (const id of schoolIds) yearlySchoolPapers[y][id] = 0;
  }

  const schoolPaperCount = Object.fromEntries(schoolIds.map(id => [id, 0]));
  const schoolTagCount = Object.fromEntries(schoolIds.map(id => [id, 0]));
  const schoolMultiTagCount = Object.fromEntries(schoolIds.map(id => [id, 0]));

  for (const p of papers) {
    schoolPaperCount[p.primary] += 1;
    if (yearlySchoolPapers[p.year]) {
      yearlySchoolPapers[p.year][p.primary] += 1;
      yearlySchoolPapers[p.year].total += 1;
    }
    for (const t of p.tags) {
      schoolTagCount[t] += 1;
      if (p.tags.length >= 2) schoolMultiTagCount[t] += 1;
    }
    // Co-occurrence matrix
    for (let i = 0; i < p.tags.length; i++) {
      coOccurMatrix[p.tags[i]][p.tags[i]] += 1;
      for (let j = i + 1; j < p.tags.length; j++) {
        coOccurMatrix[p.tags[i]][p.tags[j]] += 1;
        coOccurMatrix[p.tags[j]][p.tags[i]] += 1;
      }
    }
    // Weight primary paradigm higher for scholar assignment
    addAuthorTag(p.fa, p.primary, 2);
    addAuthorTag(p.ca, p.primary, 2);
    for (const t of p.tags) {
      if (t !== p.primary) {
        addAuthorTag(p.fa, t, 0.5);
        addAuthorTag(p.ca, t, 0.5);
      }
    }
  }

  // Build weighted undirected collaboration graph
  const edgeSeen = new Map();
  const wAdj = new Map(net.nodes.map(n => [n.id, new Map()]));
  const addWEdge = (s, t, w, isFc) => {
    if (!wAdj.has(s) || !wAdj.has(t) || s === t) return;
    wAdj.get(s).set(t, (wAdj.get(s).get(t) || 0) + w);
    wAdj.get(t).set(s, (wAdj.get(t).get(s) || 0) + w);
    const k = s < t ? `${s}|${t}` : `${t}|${s}`;
    if (!edgeSeen.has(k)) edgeSeen.set(k, { s, t, w: 0, hasFc: false, hasCo: false });
    const rec = edgeSeen.get(k);
    rec.w += w;
    if (isFc) rec.hasFc = true;
    else rec.hasCo = true;
  };
  for (const e of net.fcEdges) addWEdge(e.s, e.t, (e.w || 1) * 2, true);
  for (const e of net.coEdges) addWEdge(e.s, e.t, e.w || 1, false);
  const allEdges = [...edgeSeen.values()];

  // 2. Assign each scholar to their primary Scientific Paradigm School (direct paper tags first, then 1-hop neighbor propagation for co-authors without direct CSV first/corr rows)
  const schoolOf = new Map();
  for (const n of net.nodes) {
    const m = authorParadigmCounts.get(n.id);
    if (m && Object.keys(m).length > 0) {
      // Pick highest weighted paradigm (tie-break by specific priority)
      const best = Object.entries(m)
        .sort((a, b) => b[1] - a[1] || PRIMARY_PRIORITY.indexOf(a[0]) - PRIMARY_PRIORITY.indexOf(b[0]))[0][0];
      schoolOf.set(n.id, best);
    }
  }

  // Propagate paradigm to co-authors who only appear in coEdges
  for (let iter = 0; iter < 6; iter++) {
    let changed = 0;
    for (const n of net.nodes) {
      if (schoolOf.has(n.id)) continue;
      const nbrs = wAdj.get(n.id);
      if (!nbrs || nbrs.size === 0) continue;
      const scores = new Map();
      for (const [v, w] of nbrs.entries()) {
        const c = schoolOf.get(v);
        if (c) scores.set(c, (scores.get(c) || 0) + w);
      }
      if (scores.size > 0) {
        const best = [...scores.entries()].sort((a, b) => b[1] - a[1])[0][0];
        schoolOf.set(n.id, best);
        changed++;
      }
    }
    if (changed === 0) break;
  }
  for (const n of net.nodes) {
    if (!schoolOf.has(n.id)) schoolOf.set(n.id, 'bmg_synthesis');
  }

  const modularityQ = computeModularity(net.nodes, allEdges, schoolOf);

  // 3. Inter-Paradigm Collaboration Matrix (Scholar-to-Scholar edges across the 6 Scientific Schools)
  const schoolMatrix = {};
  const schoolFcMatrix = {};
  for (const s1 of schoolIds) {
    schoolMatrix[s1] = {};
    schoolFcMatrix[s1] = {};
    for (const s2 of schoolIds) {
      schoolMatrix[s1][s2] = 0;
      schoolFcMatrix[s1][s2] = 0;
    }
  }
  for (const e of allEdges) {
    const c1 = schoolOf.get(e.s), c2 = schoolOf.get(e.t);
    schoolMatrix[c1][c2] += 1;
    if (c1 !== c2) schoolMatrix[c2][c1] += 1;
    if (e.hasFc) {
      schoolFcMatrix[c1][c2] += 1;
      if (c1 !== c2) schoolFcMatrix[c2][c1] += 1;
    }
  }

  const interSchoolLinks = [];
  for (let i = 0; i < schoolIds.length; i++) {
    for (let j = i + 1; j < schoolIds.length; j++) {
      const s1 = schoolIds[i], s2 = schoolIds[j];
      const w = schoolMatrix[s1][s2];
      if (w > 0) interSchoolLinks.push({ source: s1, target: s2, weight: w, fcWeight: schoolFcMatrix[s1][s2] });
    }
  }
  interSchoolLinks.sort((a, b) => b.weight - a.weight);

  // 4. Aggregate each Scientific School's structural, temporal & OpenAlex citation trajectory metrics
  const schoolProfiles = SCHOOLS.map(sc => {
    const members = net.nodes.filter(n => schoolOf.get(n.id) === sc.id);
    const memberSet = new Set(members.map(m => m.id));
    const internalEdges = schoolMatrix[sc.id][sc.id];
    const externalEdges = schoolIds.filter(id => id !== sc.id).reduce((s, id) => s + schoolMatrix[sc.id][id], 0);
    const totalEdges = internalEdges + externalEdges;
    const cohesionRatio = totalEdges > 0 ? Number(((internalEdges / totalEdges) * 100).toFixed(1)) : 0;
    const opennessRatio = totalEdges > 0 ? Number(((externalEdges / totalEdges) * 100).toFixed(1)) : 0;

    const internalFcEdges = net.fcEdges.filter(e => memberSet.has(e.s) && memberSet.has(e.t)).length;
    const mentorshipShare = internalEdges > 0 ? Number(((internalFcEdges / internalEdges) * 100).toFixed(1)) : 0;

    // Cross-paradigm paper ratio (papers tagged with this paradigm that also intersect >= 1 other paradigm)
    const crossPaperRatio = schoolTagCount[sc.id] > 0
      ? Number(((schoolMultiTagCount[sc.id] / schoolTagCount[sc.id]) * 100).toFixed(1))
      : 0;

    // OpenAlex-enriched scholars whose work belongs to or strongly involves this paradigm
    const oaMembers = profilesData.authors
      .filter(a => {
        if (!a.openalex || !a.openalex.h_index) return false;
        const m = authorParadigmCounts.get(a.name) || {};
        return schoolOf.get(a.name) === sc.id || (m[sc.id] || 0) >= 4;
      })
      .map(a => a.openalex);

    const avgHIndex = oaMembers.length > 0
      ? Number((oaMembers.reduce((s, a) => s + a.h_index, 0) / oaMembers.length).toFixed(1))
      : 0;

    const yearlyAvgCites = [];
    let c15_19 = 0, c20_24 = 0;
    for (let y = 2012; y <= 2024; y++) {
      let sumC = 0, cnt = 0;
      for (const oa of oaMembers) {
        const cy = (oa.counts_by_year || []).find(r => r.year === y);
        if (cy) { sumC += cy.cited_by_count; cnt++; }
      }
      yearlyAvgCites.push({ year: y, avgCites: cnt > 0 ? Math.round(sumC / cnt) : 0, totalCites: sumC });
      if (y >= 2015 && y <= 2019) c15_19 += sumC;
      if (y >= 2020 && y <= 2024) c20_24 += sumC;
    }
    const citationMomentum = c15_19 > 100 ? Number((c20_24 / c15_19).toFixed(2)) : 1.0;

    // Paper-level recent growth (2018-2025 share of this school's papers)
    const recentPapers = papers.filter(p => p.tags.includes(sc.id) && p.year >= 2018).length;
    const recentShare = schoolTagCount[sc.id] > 0
      ? Number(((recentPapers / schoolTagCount[sc.id]) * 100).toFixed(1))
      : 0;

    // Median publication year for this paradigm
    const pYears = papers.filter(p => p.tags.includes(sc.id)).map(p => p.year).sort((a, b) => a - b);
    const medianYear = pYears.length > 0 ? pYears[Math.floor(pYears.length / 2)] : 2015;

    return {
      id: sc.id,
      name: sc.name,
      shortName: sc.shortName,
      enName: sc.enName,
      focus: sc.focus,
      color: sc.color,
      memberCount: members.length,
      memberShare: Number(((members.length / net.nodes.length) * 100).toFixed(1)),
      primaryPaperCount: schoolPaperCount[sc.id],
      totalTagPaperCount: schoolTagCount[sc.id],
      crossPaperRatio,
      recentShare,
      medianYear,
      internalEdges,
      externalEdges,
      cohesionRatio,
      opennessRatio,
      internalFcEdges,
      mentorshipShare,
      oaSampleCount: oaMembers.length,
      avgHIndex,
      citationMomentum,
      yearlyAvgCites,
    };
  });

  const totalInterEdges = interSchoolLinks.reduce((s, l) => s + l.weight, 0);

  const output = {
    generatedAt: new Date().toISOString(),
    network: {
      totalPapers: papers.length,
      totalNodes: net.nodes.length,
      schoolCount: SCHOOLS.length,
      totalEdges: allEdges.length,
      interSchoolEdges: totalInterEdges,
      interSchoolEdgeRatio: Number(((totalInterEdges / Math.max(1, allEdges.length)) * 100).toFixed(1)),
      modularityQ,
    },
    schools: schoolProfiles,
    schoolMatrix,
    coOccurMatrix,
    interSchoolLinks,
    yearlySchoolPapers: Object.values(yearlySchoolPapers),
  };

  fs.writeFileSync(path.join(PROC_DIR, 'school_insights.json'), JSON.stringify(output, null, 2), 'utf8');
  console.log('[analyze_schools] Paradigm Modularity Q =', modularityQ, '| Inter-paradigm edges =', totalInterEdges, `(${output.network.interSchoolEdgeRatio}%)`);
  for (const s of schoolProfiles) {
    console.log(`  ${s.shortName.padEnd(10)} | members=${String(s.memberCount).padStart(3)} | tagPapers=${String(s.totalTagPaperCount).padStart(3)} | crossPaper=${s.crossPaperRatio}% | open=${s.opennessRatio}% | medYr=${s.medianYear} | recent18+=${s.recentShare}% | avgH=${s.avgHIndex} | mom=${s.citationMomentum}x`);
  }
  console.log('[analyze_schools] Top inter-paradigm links:', interSchoolLinks.slice(0, 8).map(l => `${l.source} <-> ${l.target}: ${l.weight}`).join(', '));
}

main();
