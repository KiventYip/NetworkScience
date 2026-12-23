#!/usr/bin/env node
/**
 * paradigm-net — Dual-Layer Scientific Paradigm & Collaboration Network Insights CLI
 *
 * Algorithmic Primitives:
 *   1. Multiplex Paradigm-Collaboration Coupling (Conceptual Co-occurrence C_ij × Mentorship-Weighted Social S_ij)
 *   2. Structural Hole Opportunity Score: SHO_ij = sqrt(M_i * M_j) * sqrt(F_i * F_j) / (1 + log2(1 + S_ij + 2 * C_ij))
 *   3. Paradigm Coupling Authenticity: PCA_ij = S_ij / (1 + C_ij)
 *
 * Usage:
 *   node cli/paradigm-net.mjs run --config configs/metallic_glass.json [--skip-fetch] [--out docs]
 *   node cli/paradigm-net.mjs analyze --config configs/metallic_glass.json [--out data/processed/school_insights.json]
 *   node cli/paradigm-net.mjs fetch --config configs/my_topic.json [--limit 200] [--out data/my_topic]
 *   node cli/paradigm-net.mjs init --topic "Solid-State Battery" --out configs/solid_state_battery.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const cmd = argv[2] || 'help';
  const flags = {};
  for (let i = 3; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) flags[k] = true;
      else { flags[k] = next; i++; }
    }
  }
  return { cmd, flags };
}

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

function csvEscape(v) {
  const s = String(v ?? '');
  return (s.includes('"') || s.includes(',') || s.includes('\n')) ? '"' + s.replace(/"/g, '""') + '"' : s;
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
  const commIn = new Map(), commTot = new Map();
  for (const n of nodes) {
    const c = schoolOf.get(n.id);
    if (c) commTot.set(c, (commTot.get(c) || 0) + (deg.get(n.id) || 0));
  }
  for (const e of edges) {
    const cs = schoolOf.get(e.s), ct = schoolOf.get(e.t);
    if (cs && cs === ct) commIn.set(cs, (commIn.get(cs) || 0) + 2 * (e.w || 1));
  }
  let Q = 0;
  for (const [c, tot] of commTot.entries()) Q += ((commIn.get(c) || 0) / m2) - Math.pow(tot / m2, 2);
  return Number(Q.toFixed(4));
}

async function cmdFetch(cfg, flags) {
  const limit = parseInt(flags.limit || '200', 10);
  const outDir = path.resolve(ROOT, flags.out || path.dirname(cfg.rawData?.papersCsv || 'data/processed/clean_papers.csv'));
  fs.mkdirSync(outDir, { recursive: true });

  console.log(`[paradigm-net:fetch] Querying OpenAlex Works for "${cfg.openalexQuery}" (limit=${limit})...`);
  const perPage = Math.min(200, limit);
  const pages = Math.ceil(limit / perPage);
  const works = [];

  for (let p = 1; p <= pages; p++) {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(cfg.openalexQuery)}&per-page=${perPage}&page=${p}&sort=cited_by_count:desc&select=id,title,publication_year,doi,cited_by_count,authorships&mailto=kivent@networkscience.local`;
    const res = await fetch(url, { headers: { 'User-Agent': 'ParadigmNetCLI/1.0' } });
    if (!res.ok) throw new Error(`OpenAlex Works HTTP ${res.status}`);
    const data = await res.json();
    works.push(...(data.results || []));
    if ((data.results || []).length < perPage) break;
    await new Promise(r => setTimeout(r, 150));
  }

  const nodesMap = new Map();
  const fcMap = new Map();
  const coMap = new Map();
  const csvRows = ['"title","year","doi","domains","first_author","corresponding_author","corr_source"'];

  for (const w of works) {
    const title = (w.title || '').trim();
    const year = w.publication_year || 2020;
    const auths = w.authorships || [];
    if (!title || auths.length === 0) continue;

    const fa = auths.find(a => a.author_position === 'first') || auths[0];
    const corrList = auths.filter(a => a.is_corresponding);
    const ca = corrList.length > 0 ? corrList[0] : auths[auths.length - 1];
    const faName = fa.author?.display_name;
    const caName = ca.author?.display_name;
    if (!faName || !caName) continue;

    csvRows.push([csvEscape(title), year, csvEscape(w.doi || ''), '""', csvEscape(faName), csvEscape(caName), '"OpenAlex"'].join(','));

    for (const a of auths.slice(0, 6)) {
      const nm = a.author?.display_name;
      if (!nm) continue;
      if (!nodesMap.has(nm)) {
        nodesMap.set(nm, { id: nm, name: nm, inst: a.institutions?.[0]?.display_name || '', papers: 0, firstCount: 0, corrCount: 0, minYear: year, maxYear: year });
      }
      const n = nodesMap.get(nm);
      n.papers += 1;
      n.minYear = Math.min(n.minYear, year);
      n.maxYear = Math.max(n.maxYear, year);
    }
    if (nodesMap.has(faName)) nodesMap.get(faName).firstCount += 1;
    if (nodesMap.has(caName)) nodesMap.get(caName).corrCount += 1;

    if (faName !== caName) {
      const ek = `${faName}|${caName}`;
      if (!fcMap.has(ek)) fcMap.set(ek, { s: faName, t: caName, tp: 'fc', w: 0, y1: year, y2: year });
      fcMap.get(ek).w += 1;
    }
    const topA = auths.slice(0, 5).map(a => a.author?.display_name).filter(Boolean);
    for (let i = 0; i < topA.length; i++) {
      for (let j = i + 1; j < topA.length; j++) {
        if (topA[i] === topA[j]) continue;
        const ek = topA[i] < topA[j] ? `${topA[i]}|${topA[j]}` : `${topA[j]}|${topA[i]}`;
        if (!coMap.has(ek)) coMap.set(ek, { s: topA[i], t: topA[j], tp: 'co', w: 0, y1: year, y2: year });
        coMap.get(ek).w += 1;
      }
    }
  }

  fs.writeFileSync(path.join(outDir, 'clean_papers.csv'), csvRows.join('\n'), 'utf8');
  fs.writeFileSync(path.join(outDir, 'clean_network.json'), JSON.stringify({
    nodes: [...nodesMap.values()],
    fcEdges: [...fcMap.values()],
    coEdges: [...coMap.values()],
  }), 'utf8');
  console.log(`[paradigm-net:fetch] Saved ${works.length} works, ${nodesMap.size} nodes, ${fcMap.size} fcEdges, ${coMap.size} coEdges to ${outDir}`);
}

function cmdAnalyze(cfg, flags) {
  const papersPath = path.resolve(ROOT, cfg.rawData.papersCsv);
  const netPath = path.resolve(ROOT, cfg.rawData.networkJson);
  const profPath = cfg.rawData.authorProfilesJson ? path.resolve(ROOT, cfg.rawData.authorProfilesJson) : null;
  const outPath = path.resolve(ROOT, flags.out || 'data/processed/school_insights.json');

  const paradigms = cfg.paradigms.map(p => ({ ...p, re: new RegExp(p.pattern, 'i') }));
  const priority = cfg.primaryPriority || paradigms.map(p => p.id);
  const cutoff = cfg.recentYearCutoff || 2018;
  const schoolIds = paradigms.map(p => p.id);

  const net = JSON.parse(fs.readFileSync(netPath, 'utf8'));
  const profiles = (profPath && fs.existsSync(profPath)) ? JSON.parse(fs.readFileSync(profPath, 'utf8')).authors : [];
  const profileMap = new Map(profiles.map(a => [a.name, a]));

  const csvLines = fs.readFileSync(papersPath, 'utf8').split(/\r?\n/).slice(1).filter(Boolean);
  const papers = csvLines.map(l => {
    const [title, year, doi, , fa, ca] = parseCsvLine(l);
    const hits = paradigms.filter(p => p.re.test(title || '')).map(p => p.id);
    if (hits.length === 0) hits.push(priority[priority.length - 1]);
    const primary = priority.find(id => hits.includes(id)) || hits[0];
    return { title, year: parseInt(year, 10) || 2020, doi, fa, ca, primary, tags: hits };
  });

  // Conceptual layer C_ij + scholar paradigm affinities
  const coOccurMatrix = Object.fromEntries(schoolIds.map(s1 => [s1, Object.fromEntries(schoolIds.map(s2 => [s2, 0]))]));
  const authorParadigmCounts = new Map();
  const addTag = (nm, id, w) => {
    if (!authorParadigmCounts.has(nm)) authorParadigmCounts.set(nm, {});
    authorParadigmCounts.get(nm)[id] = (authorParadigmCounts.get(nm)[id] || 0) + w;
  };
  const tagCounts = Object.fromEntries(schoolIds.map(id => [id, 0]));
  const multiTagCounts = Object.fromEntries(schoolIds.map(id => [id, 0]));
  const primaryCounts = Object.fromEntries(schoolIds.map(id => [id, 0]));
  const yearlySchoolPapers = {};
  for (let y = 2000; y <= 2025; y++) {
    yearlySchoolPapers[y] = { year: y, total: 0, ...Object.fromEntries(schoolIds.map(id => [id, 0])) };
  }

  for (const p of papers) {
    primaryCounts[p.primary] += 1;
    if (yearlySchoolPapers[p.year]) {
      yearlySchoolPapers[p.year][p.primary] += 1;
      yearlySchoolPapers[p.year].total += 1;
    }
    for (const t of p.tags) {
      tagCounts[t] += 1;
      if (p.tags.length >= 2) multiTagCounts[t] += 1;
    }
    for (let i = 0; i < p.tags.length; i++) {
      coOccurMatrix[p.tags[i]][p.tags[i]] += 1;
      for (let j = i + 1; j < p.tags.length; j++) {
        coOccurMatrix[p.tags[i]][p.tags[j]] += 1;
        coOccurMatrix[p.tags[j]][p.tags[i]] += 1;
      }
    }
    addTag(p.fa, p.primary, 2);
    addTag(p.ca, p.primary, 2);
    for (const t of p.tags) if (t !== p.primary) { addTag(p.fa, t, 0.5); addTag(p.ca, t, 0.5); }
  }

  // Social-Mentorship Layer (FC 2x + Co 1x)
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
    if (isFc) rec.hasFc = true; else rec.hasCo = true;
  };
  for (const e of net.fcEdges) addWEdge(e.s, e.t, (e.w || 1) * 2, true);
  for (const e of net.coEdges) addWEdge(e.s, e.t, e.w || 1, false);
  const allEdges = [...edgeSeen.values()];

  const schoolOf = new Map();
  for (const n of net.nodes) {
    const m = authorParadigmCounts.get(n.id);
    if (m && Object.keys(m).length > 0) {
      schoolOf.set(n.id, Object.entries(m).sort((a, b) => b[1] - a[1] || priority.indexOf(a[0]) - priority.indexOf(b[0]))[0][0]);
    }
  }
  for (let iter = 0; iter < 6; iter++) {
    let ch = 0;
    for (const n of net.nodes) {
      if (schoolOf.has(n.id)) continue;
      const scores = new Map();
      for (const [v, w] of (wAdj.get(n.id) || [])) {
        const c = schoolOf.get(v);
        if (c) scores.set(c, (scores.get(c) || 0) + w);
      }
      if (scores.size > 0) {
        schoolOf.set(n.id, [...scores.entries()].sort((a, b) => b[1] - a[1])[0][0]);
        ch++;
      }
    }
    if (ch === 0) break;
  }
  for (const n of net.nodes) if (!schoolOf.has(n.id)) schoolOf.set(n.id, priority[priority.length - 1]);

  const modularityQ = computeModularity(net.nodes, allEdges, schoolOf);
  const schoolMatrix = Object.fromEntries(schoolIds.map(s1 => [s1, Object.fromEntries(schoolIds.map(s2 => [s2, 0]))]));
  const schoolFcMatrix = Object.fromEntries(schoolIds.map(s1 => [s1, Object.fromEntries(schoolIds.map(s2 => [s2, 0]))]));
  for (const e of allEdges) {
    const c1 = schoolOf.get(e.s), c2 = schoolOf.get(e.t);
    schoolMatrix[c1][c2] += 1;
    if (c1 !== c2) schoolMatrix[c2][c1] += 1;
    if (e.hasFc) {
      schoolFcMatrix[c1][c2] += 1;
      if (c1 !== c2) schoolFcMatrix[c2][c1] += 1;
    }
  }

  const schools = paradigms.map(sc => {
    const members = net.nodes.filter(n => schoolOf.get(n.id) === sc.id);
    const memberSet = new Set(members.map(m => m.id));
    const internalEdges = schoolMatrix[sc.id][sc.id];
    const externalEdges = schoolIds.filter(id => id !== sc.id).reduce((s, id) => s + schoolMatrix[sc.id][id], 0);
    const totE = internalEdges + externalEdges;
    const internalFcEdges = net.fcEdges.filter(e => memberSet.has(e.s) && memberSet.has(e.t)).length;

    const oaMembers = profiles
      .filter(a => a.openalex?.h_index && (schoolOf.get(a.name) === sc.id || (authorParadigmCounts.get(a.name)?.[sc.id] || 0) >= 4))
      .map(a => a.openalex);
    const avgHIndex = oaMembers.length ? Number((oaMembers.reduce((s, a) => s + a.h_index, 0) / oaMembers.length).toFixed(1)) : 0;

    const yearlyAvgCites = [];
    let c15_19 = 0, c20_24 = 0;
    for (let y = 2012; y <= 2024; y++) {
      let sumC = 0, cnt = 0;
      for (const oa of oaMembers) {
        const cy = (oa.counts_by_year || []).find(r => r.year === y);
        if (cy) { sumC += cy.cited_by_count; cnt++; }
      }
      yearlyAvgCites.push({ year: y, avgCites: cnt ? Math.round(sumC / cnt) : 0, totalCites: sumC });
      if (y >= 2015 && y <= 2019) c15_19 += sumC;
      if (y >= 2020 && y <= 2024) c20_24 += sumC;
    }
    const citationMomentum = c15_19 > 100 ? Number((c20_24 / c15_19).toFixed(2)) : 1.0;

    const pList = papers.filter(p => p.tags.includes(sc.id));
    const recentShare = pList.length ? Number(((pList.filter(p => p.year >= cutoff).length / pList.length) * 100).toFixed(1)) : 0;
    const pYears = pList.map(p => p.year).sort((a, b) => a - b);
    const medianYear = pYears.length ? pYears[Math.floor(pYears.length / 2)] : 2015;

    return {
      id: sc.id, name: sc.name, shortName: sc.shortName, enName: sc.enName, focus: sc.focus, color: sc.color,
      memberCount: members.length,
      memberShare: Number(((members.length / Math.max(1, net.nodes.length)) * 100).toFixed(1)),
      primaryPaperCount: primaryCounts[sc.id],
      totalTagPaperCount: tagCounts[sc.id],
      crossPaperRatio: tagCounts[sc.id] ? Number(((multiTagCounts[sc.id] / tagCounts[sc.id]) * 100).toFixed(1)) : 0,
      recentShare, medianYear,
      internalEdges, externalEdges,
      cohesionRatio: totE ? Number(((internalEdges / totE) * 100).toFixed(1)) : 0,
      opennessRatio: totE ? Number(((externalEdges / totE) * 100).toFixed(1)) : 0,
      internalFcEdges,
      mentorshipShare: internalEdges ? Number(((internalFcEdges / internalEdges) * 100).toFixed(1)) : 0,
      oaSampleCount: oaMembers.length, avgHIndex, citationMomentum, yearlyAvgCites,
    };
  });

  // Innovative Metrics:
  // 1) Paradigm Coupling Index (PCI_ij) = S_ij / (1 + C_ij) — distinguishes true cross-team fusion from keyword-only overlap
  // 2) Structural Hole Opportunity Score (SHO_ij) = (sqrt(M_i * M_j) * sqrt(F_i * F_j)) / (1 + log2(1 + S_ij + 2 * C_ij))
  const scMap = new Map(schools.map(s => [s.id, s]));
  const structuralHoles = [];
  const pciMatrix = Object.fromEntries(schoolIds.map(s1 => [s1, Object.fromEntries(schoolIds.map(s2 => [s2, 0]))]));
  const interSchoolLinks = [];
  for (let i = 0; i < schoolIds.length; i++) {
    for (let j = i + 1; j < schoolIds.length; j++) {
      const a = scMap.get(schoolIds[i]);
      const b = scMap.get(schoolIds[j]);
      const Sij = schoolMatrix[a.id][b.id] || 0;
      const Cij = coOccurMatrix[a.id][b.id] || 0;
      if (Sij > 0) interSchoolLinks.push({ source: a.id, target: b.id, weight: Sij, fcWeight: schoolFcMatrix[a.id][b.id] || 0 });

      const M = Math.sqrt(Math.max(0.5, a.citationMomentum) * Math.max(0.5, b.citationMomentum));
      const F = Math.sqrt(Math.max(1, a.recentShare) * Math.max(1, b.recentShare)) / 100;
      const sho = (M * F * 100) / (1 + Math.log2(1 + Sij + 2 * Cij));
      const pci = Number((Sij / (1 + Cij)).toFixed(2));
      pciMatrix[a.id][b.id] = pci;
      pciMatrix[b.id][a.id] = pci;

      let fusionType = '深度团队协同';
      if (Sij <= 2 && Cij <= 5) fusionType = '前沿结构洞（尚未打通）';
      else if (pci < 1.0 && Cij >= 5) fusionType = '偏概念共现（团队协同偏弱）';
      else if (pci >= 2.0) fusionType = '强跨派团队协同';

      structuralHoles.push({
        pair: `${a.shortName} × ${b.shortName}`,
        source: a.id,
        target: b.id,
        shoScore: Number(sho.toFixed(2)),
        pciScore: pci,
        fusionType,
        socialEdges: Sij,
        paperCoOccur: Cij,
        combinedMomentum: Number(M.toFixed(2)),
        combinedFreshness: Number((F * 100).toFixed(1)),
      });
    }
  }
  interSchoolLinks.sort((a, b) => b.weight - a.weight);
  structuralHoles.sort((a, b) => b.shoScore - a.shoScore);

  const totalInterEdges = interSchoolLinks.reduce((s, l) => s + l.weight, 0);
  const output = {
    generatedAt: new Date().toISOString(),
    topic: cfg.topic,
    topicZh: cfg.topicZh || cfg.topic,
    recentYearCutoff: cutoff,
    algorithm: {
      name: 'Dual-Layer Paradigm-Collaboration Coupling',
      mentorshipWeight: 2,
      coAuthorWeight: 1,
      pciFormula: 'PCI_ij = S_ij / (1 + C_ij)',
      shoFormula: 'SHO_ij = (sqrt(M_i * M_j) * sqrt(F_i * F_j)) / (1 + log2(1 + S_ij + 2 * C_ij))',
    },
    network: {
      totalPapers: papers.length,
      totalNodes: net.nodes.length,
      schoolCount: paradigms.length,
      totalEdges: allEdges.length,
      interSchoolEdges: totalInterEdges,
      interSchoolEdgeRatio: Number(((totalInterEdges / Math.max(1, allEdges.length)) * 100).toFixed(1)),
      modularityQ,
    },
    schools,
    schoolMatrix,
    coOccurMatrix,
    pciMatrix,
    interSchoolLinks,
    structuralHoles,
    yearlySchoolPapers: Object.values(yearlySchoolPapers),
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2), 'utf8');

  console.log(`\n[paradigm-net:analyze] Topic: ${output.topicZh} | Q=${modularityQ} | Inter-Paradigm=${output.network.interSchoolEdgeRatio}%`);
  console.log('[paradigm-net:analyze] Top 5 Structural Hole Opportunities (SHO Score & PCI):');
  structuralHoles.slice(0, 5).forEach((h, i) => {
    console.log(`  ${i + 1}. ${h.pair.padEnd(24)} | SHO=${String(h.shoScore).padStart(5)} | PCI=${String(h.pciScore).padStart(5)} | S=${String(h.socialEdges).padStart(3)} | C=${String(h.paperCoOccur).padStart(3)} | ${h.fusionType}`);
  });
}

function cmdInit(flags) {
  const topic = flags.topic || 'Solid-State Battery';
  const outPath = path.resolve(ROOT, flags.out || `configs/${topic.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`);
  const template = {
    topic,
    topicZh: topic,
    openalexQuery: topic,
    recentYearCutoff: 2018,
    rawData: {
      papersCsv: `data/${topic.toLowerCase().replace(/[^a-z0-9]+/g, '_')}/clean_papers.csv`,
      networkJson: `data/${topic.toLowerCase().replace(/[^a-z0-9]+/g, '_')}/clean_network.json`,
      authorProfilesJson: `data/${topic.toLowerCase().replace(/[^a-z0-9]+/g, '_')}/author_profiles.json`,
    },
    primaryPriority: ['ai4sci', 'paradigm_a', 'paradigm_b', 'paradigm_c'],
    paradigms: [
      { id: 'paradigm_a', name: '范式 A', shortName: '范式A', tinyName: '范式A', enName: 'Paradigm A', focus: '核心方向A', color: '#2563eb', pattern: 'keyword1|keyword2' },
      { id: 'paradigm_b', name: '范式 B', shortName: '范式B', tinyName: '范式B', enName: 'Paradigm B', focus: '核心方向B', color: '#059669', pattern: 'keyword3|keyword4' },
      { id: 'paradigm_c', name: '范式 C', shortName: '范式C', tinyName: '范式C', enName: 'Paradigm C', focus: '核心方向C', color: '#dc2626', pattern: 'keyword5|keyword6' },
      { id: 'ai4sci', name: 'AI4Science 学派', shortName: 'AI4Science 学派', tinyName: 'AI4Sci', enName: 'AI4Science', focus: '机器学习与高通量计算', color: '#0891b2', pattern: 'machine\\s*learning|neural\\s*network|high[\\s-]throughput|data[\\s-]driven' },
    ],
  };
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(template, null, 2), 'utf8');
  console.log(`[paradigm-net:init] Created template config at ${outPath}`);
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv);
  if (cmd === 'help' || flags.help) {
    console.log(`paradigm-net — Dual-Layer Scientific Paradigm & Collaboration Network CLI\n
Commands:
  init    --topic "<name>" [--out configs/<name>.json]   Generate a new domain config template
  fetch   --config <file> [--limit 200]                  Fetch works & build raw network from OpenAlex
  analyze --config <file> [--out <json>]                 Compute Modularity Q, SHO Structural Holes & Evolution
  build   [--svg-only]                                   Render 3 publication-grade figures & Markdown report
  run     --config <file> [--skip-fetch] [--svg-only]    End-to-end execution`);
    return;
  }
  if (cmd === 'init') return cmdInit(flags);

  const cfgPath = path.resolve(ROOT, flags.config || 'configs/metallic_glass.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

  if (cmd === 'fetch') return await cmdFetch(cfg, flags);
  if (cmd === 'analyze') return cmdAnalyze(cfg, flags);
  if (cmd === 'build') {
    const svgArgs = flags['svg-only'] ? ['--svg-only'] : [];
    execFileSync(process.execPath, [path.join(ROOT, 'src/build/render_school_figures.mjs'), ...svgArgs], { stdio: 'inherit' });
    execFileSync(process.execPath, [path.join(ROOT, 'src/build/build_school_report.mjs')], { stdio: 'inherit' });
    return;
  }
  if (cmd === 'run') {
    if (!flags['skip-fetch']) await cmdFetch(cfg, flags);
    cmdAnalyze(cfg, flags);
    const svgArgs = flags['svg-only'] ? ['--svg-only'] : [];
    execFileSync(process.execPath, [path.join(ROOT, 'src/build/render_school_figures.mjs'), ...svgArgs], { stdio: 'inherit' });
    execFileSync(process.execPath, [path.join(ROOT, 'src/build/build_school_report.mjs')], { stdio: 'inherit' });
    console.log('\n[paradigm-net] Done! Figures in docs/figures/ and report in docs/school_insights.md');
    return;
  }
  console.error(`Unknown command: ${cmd}. Run with --help.`);
  process.exit(1);
}

main().catch(err => { console.error(err); process.exit(1); });
