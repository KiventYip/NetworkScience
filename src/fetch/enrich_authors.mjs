import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const OUT_DIR = path.join(ROOT, 'data', 'processed');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Canonical author name normalization & known OpenAlex disambiguation hints
const CANON_RULES = [
  { re: /^(W\.?\s*H\.?\s*Wang|Wei[\s-]?Hua\s*Wang|Weihua\s*Wang)(\s*\(.*\))?$/i, name: 'W. H. Wang', query: 'Weihua Wang', oaId: 'A5111852354', hint: /chinese academy|physics|beijing|songshan/i },
  { re: /^(H\.?\s*Y\.?\s*Bai|Hai[\s-]?Yang\s*Bai|Haiyang\s*Bai)(\s*\(.*\))?$/i, name: 'H. Y. Bai', query: 'Haiyang Bai', hint: /chinese academy|physics|beijing/i },
  { re: /^(Y\.?\s*C\.?\s*Hu|Yuan[\s-]?Chao\s*Hu|Yuanchao\s*Hu)(\s*\(.*\))?$/i, name: 'Yuanchao Hu', query: 'Yuanchao Hu', hint: /yale|hong kong|city university|physics|glass/i },
  { re: /^(H\.?\s*B\.?\s*Yu|Hai[\s-]?Bin\s*Yu|Haibin\s*Yu)(\s*\(.*\))?$/i, name: 'H. B. Yu', query: 'Haibin Yu', hint: /huazhong|wuhan|physics|glass/i },
  { re: /^(Z\.?\s*P\.?\s*L[uü]|Zhao[\s-]?Ping\s*L[uü]|Zhaoping\s*L[uü])(\s*\(.*\))?$/i, name: 'Z. P. Lu', query: 'Zhaoping Lu', hint: /science and technology beijing|ustb|oak ridge|materials/i },
  { re: /^(T\.?\s*Zhang|Tao\s*Zhang)(\s*\(.*\))?$/i, name: 'Tao Zhang', query: 'Tao Zhang', hint: /beihang|tohoku|materials|glass|alloy/i },
  { re: /^(W\.?\s*L\.?\s*Johnson|William\s*L\.?\s*Johnson)(\s*\(.*\))?$/i, name: 'W. L. Johnson', query: 'William L Johnson', hint: /california institute|caltech|materials|glass/i },
  { re: /^(A\.?\s*L\.?\s*Greer|Alan\s*Lindsay\s*Greer)(\s*\(.*\))?$/i, name: 'A. L. Greer', query: 'Alan Lindsay Greer', hint: /cambridge|materials|glass/i },
  { re: /^(R\.?\s*Busch|Ralf\s*Busch)(\s*\(.*\))?$/i, name: 'R. Busch', query: 'Ralf Busch', hint: /saarland|oregon|caltech|materials|glass/i },
  { re: /^(M\.?\s*D\.?\s*Ediger|Mark\s*D\.?\s*Ediger)(\s*\(.*\))?$/i, name: 'M. D. Ediger', query: 'Mark D Ediger', hint: /wisconsin|madison|chemistry|glass/i },
  { re: /^(J\.?\s*C\.?\s*Mauro|John\s*C\.?\s*Mauro)(\s*\(.*\))?$/i, name: 'J. C. Mauro', query: 'John C Mauro', hint: /pennsylvania|penn state|corning|glass/i },
  { re: /^(A\.?\s*Inoue|Akihisa\s*Inoue)(\s*\(.*\))?$/i, name: 'Akihisa Inoue', query: 'Akihisa Inoue', hint: /tohoku|josai|materials|amorphous|glass/i },
  { re: /^(E\.?\s*Ma|Evan\s*Ma)(\s*\(.*\))?$/i, name: 'Evan Ma', query: 'Evan Ma', hint: /johns hopkins|xi'an jiaotong|materials|glass/i },
  { re: /^(J\.?\s*Schroers|Jan\s*Schroers)(\s*\(.*\))?$/i, name: 'J. Schroers', query: 'Jan Schroers', hint: /yale|caltech|materials|glass/i },
  { re: /^(K\.?\s*F\.?\s*Kelton|Kenneth\s*F\.?\s*Kelton)(\s*\(.*\))?$/i, name: 'K. F. Kelton', query: 'Kenneth F Kelton', hint: /washington university|st\.? louis|physics|glass/i },
  { re: /^(E\.?\s*Bouchbinder|Eran\s*Bouchbinder)(\s*\(.*\))?$/i, name: 'E. Bouchbinder', query: 'Eran Bouchbinder', hint: /weizmann|physics|glass/i },
  { re: /^(L\.?\s*T\.?\s*Ward|Logan\s*T\.?\s*Ward|Logan\s*Ward)(\s*\(.*\))?$/i, name: 'Logan Ward', query: 'Logan Ward', hint: /argonne|chicago|northwestern|materials|learning/i },
  { re: /^(R\.?\s*Ramprasad|Rampi\s*Ramprasad)(\s*\(.*\))?$/i, name: 'Rampi Ramprasad', query: 'Rampi Ramprasad', hint: /georgia|connecticut|materials|informatics|polymer/i },
  { re: /^(A\.?\s*Agrawal|Ankit\s*Agrawal)(\s*\(.*\))?$/i, name: 'Ankit Agrawal', query: 'Ankit Agrawal', hint: /northwestern|materials|data|learning/i },
  { re: /^(C\.?\s*Wolverton|Christopher\s*Wolverton|Chris\s*Wolverton)(\s*\(.*\))?$/i, name: 'C. Wolverton', query: 'Christopher Wolverton', hint: /northwestern|materials/i },
  { re: /^(T\.?\s*Masumoto|Tsuyoshi\s*Masumoto)(\s*\(.*\))?$/i, name: 'Tsuyoshi Masumoto', query: 'Tsuyoshi Masumoto', hint: /tohoku|research institute|amorphous|alloy/i },
  { re: /^(Y\.?\s*Wu|Yuan\s*Wu)(\s*\(.*\))?$/i, name: 'Yuan Wu', query: 'Yuan Wu', hint: /science and technology beijing|ustb|materials|alloy/i },
  { re: /^(X\.?\s*J\.?\s*Liu|Xiong[\s-]?Jun\s*Liu|Xiongjun\s*Liu)(\s*\(.*\))?$/i, name: 'Xiongjun Liu', query: 'Xiongjun Liu', hint: /science and technology beijing|ustb|materials|alloy/i },
  { re: /^(H\.?\s*Wang|Hui\s*Wang)(\s*\(.*\))?$/i, name: 'Hui Wang', query: 'Hui Wang', hint: /science and technology beijing|ustb|materials|alloy/i },
  { re: /^(M\.?\s*X\.?\s*Pan|Ming[\s-]?Xiang\s*Pan|Mingxiang\s*Pan)(\s*\(.*\))?$/i, name: 'M. X. Pan', query: 'Mingxiang Pan', hint: /chinese academy|physics/i },
  { re: /^(D\.?\s*Q\.?\s*Zhao|De[\s-]?Qian\s*Zhao|Deqian\s*Zhao)(\s*\(.*\))?$/i, name: 'D. Q. Zhao', query: 'Deqian Zhao', hint: /chinese academy|physics/i },
  { re: /^(P\.?\s*Wen|Ping\s*Wen)(\s*\(.*\))?$/i, name: 'P. Wen', query: 'Ping Wen', hint: /chinese academy|physics/i },
  { re: /^(Y\.?\s*Q\.?\s*Cheng|Yong[\s-]?Qiang\s*Cheng|Yongqiang\s*Cheng)(\s*\(.*\))?$/i, name: 'Y. Q. Cheng', query: 'Yongqiang Cheng', hint: /oak ridge|johns hopkins|materials|glass/i },
  { re: /^(C\.?\s*A\.?\s*Schuh|Christopher\s*A\.?\s*Schuh)(\s*\(.*\))?$/i, name: 'C. A. Schuh', query: 'Christopher A Schuh', hint: /massachusetts|mit|northwestern|materials/i },
  { re: /^(M\.?\s*L\.?\s*Falk|Michael\s*L\.?\s*Falk)(\s*\(.*\))?$/i, name: 'M. L. Falk', query: 'Michael L Falk', hint: /johns hopkins|michigan|materials|glass/i },
  { re: /^(J\.?\s*Eckert|Jürgen\s*Eckert|Jurgen\s*Eckert)(\s*\(.*\))?$/i, name: 'J. Eckert', query: 'Jurgen Eckert', hint: /leoben|dresden|erich schmid|materials/i },
  { re: /^(C\.?\s*T\.?\s*Liu|Chain\s*Tsuan\s*Liu)(\s*\(.*\))?$/i, name: 'C. T. Liu', query: 'Chain Tsuan Liu', hint: /city university|hong kong|oak ridge|materials/i },
  { re: /^(Y\.?\s*Yang|Yong\s*Yang)(\s*\(.*\))?$/i, name: 'Yong Yang', query: 'Yong Yang', hint: /city university|hong kong|materials|metallic glass/i },
  { re: /^(T\.?\s*Egami|Takeshi\s*Egami)(\s*\(.*\))?$/i, name: 'T. Egami', query: 'Takeshi Egami', hint: /tennessee|oak ridge|pennsylvania|materials|glass/i },
  { re: /^(G\.?\s*N\.?\s*Greaves|Neville\s*Greaves)(\s*\(.*\))?$/i, name: 'G. N. Greaves', query: 'G N Greaves', hint: /aberystwyth|cambridge|glass/i },
  { re: /^(A\.?\s*Choudhary|Alok\s*Choudhary)(\s*\(.*\))?$/i, name: 'Alok Choudhary', query: 'Alok Choudhary', hint: /northwestern|computer|materials/i },
  { re: /^(W\.?\s*Zhang|Wei\s*Zhang)(\s*\(.*\))?$/i, name: 'Wei Zhang', query: 'Wei Zhang', hint: /tohoku|dalian|metallic glass|amorphous/i },
  { re: /^(C\.?\s*Kim|Chiho\s*Kim)(\s*\(.*\))?$/i, name: 'Chiho Kim', query: 'Chiho Kim', hint: /georgia|materials|informatics|polymer/i },
  { re: /^(T\.?\s*D\.?\s*Huan|Tran\s*Doan\s*Huan|Huan\s*Tran)(\s*\(.*\))?$/i, name: 'Tran Doan Huan', query: 'Tran Doan Huan', hint: /georgia|connecticut|materials|polymer/i },
  { re: /^(L\.?\s*Chen|Lihua\s*Chen)(\s*\(.*\))?$/i, name: 'Lihua Chen', query: 'Lihua Chen', hint: /georgia|materials|polymer|informatics/i },
  { re: /^(P\.?\s*Guan|Peng[\s-]?Fei\s*Guan|Pengfei\s*Guan)(\s*\(.*\))?$/i, name: 'P. F. Guan', query: 'Pengfei Guan', hint: /beijing computational|tohoku|glass/i },
  { re: /^(J\.?\s*Q\.?\s*Wang|Jun[\s-]?Qiang\s*Wang|Junqiang\s*Wang)(\s*\(.*\))?$/i, name: 'J. Q. Wang', query: 'Junqiang Wang', hint: /ningbo|chinese academy|wisconsin|glass/i },
  { re: /^(B\.?\s*A\.?\s*Sun|Bao[\s-]?An\s*Sun|Baoan\s*Sun)(\s*\(.*\))?$/i, name: 'B. A. Sun', query: 'Baoan Sun', hint: /chinese academy|physics|songshan|glass/i },
  { re: /^(H\.?\s*L\.?\s*Peng|Hai[\s-]?Long\s*Peng|Hailong\s*Peng)(\s*\(.*\))?$/i, name: 'H. L. Peng', query: 'Hailong Peng', hint: /central south|chinese academy|glass/i },
  { re: /^(S\.?\s*Sastry|Srikanth\s*Sastry)(\s*\(.*\))?$/i, name: 'Srikanth Sastry', query: 'Srikanth Sastry', hint: /jawaharlal|bangalore|glass|liquid/i },
  { re: /^(L\.?\s*Berthier|Ludovic\s*Berthier)(\s*\(.*\))?$/i, name: 'Ludovic Berthier', query: 'Ludovic Berthier', hint: /montpellier|cnrs|paris|glass/i },
  { re: /^(C\.?\s*A\.?\s*Angell|Austen\s*Angell)(\s*\(.*\))?$/i, name: 'C. A. Angell', query: 'C Austen Angell', hint: /arizona state|glass|liquid/i },
  { re: /^(P\.?\s*G\.?\s*Debenedetti|Pablo\s*G\.?\s*Debenedetti)(\s*\(.*\))?$/i, name: 'P. G. Debenedetti', query: 'Pablo G Debenedetti', hint: /princeton|glass|liquid/i },
  { re: /^(H\.?\s*Tanaka|Hajime\s*Tanaka)(\s*\(.*\))?$/i, name: 'Hajime Tanaka', query: 'Hajime Tanaka', hint: /tokyo|glass|liquid/i },
  { re: /^(P\.?\s*K\.?\s*Liaw|Peter\s*K\.?\s*Liaw)(\s*\(.*\))?$/i, name: 'P. K. Liaw', query: 'Peter K Liaw', hint: /tennessee|materials|alloy|glass/i },
];

const INST_NOISE_RE = /U\.S\. Geological Survey|University|Institute|Laboratory|Academy|Department|Center|Centre|Consortium|Committee|Collaboration/i;

// Domain-specific inclusion & noise exclusion filters for metallic glass + AI4Science
const MG_INCLUDE_RE = /(metallic\s*glass|bulk\s*metallic|amorphous\s*(alloy|metal|solid|material)|glass[\s-]forming|glass\s*transition|supercooled\s*liquid|shear\s*band|β[\s-]relaxation|beta[\s-]relaxation|relaxation\s*dynamics|fragility|vitrification|free\s*volume|icosahedral|short[\s-]range\s*order|medium[\s-]range\s*order|serrated\s*flow|shear\s*transformation|plasticity\s*of.*glass|high[\s-]entropy.*(glass|alloy)|machine\s*learning.*(glass|alloy|material|crystal|property|prediction|potential)|neural\s*network.*(glass|alloy|material|potential)|materials\s*informatics|high[\s-]throughput.*(glass|alloy|material)|combinatorial.*(glass|alloy)|glassy\s*(solid|state|dynamics|polymer|metal)|non[\s-]crystalline|rapidly\s*solidified|vitreloy|zr[\s-]based|cu[\s-]zr|fe[\s-]based.*amorphous|pd[\s-]based.*glass)/i;

const HARD_NOISE_RE = /\b(graphene|gaia\s*mission|5g\s*cellular|heavy\s*metal\s*toxicity|solar\s*water\s*splitting|perovskite|solar\s*cell|lithium[\s-]ion|rechargeable\s*lithium|mxenes|attosecond|magic[\s-]angle|superconductiv|covid|sars[\s-]cov|cancer|tumor|carcinoma|protein\s*folding|dna|rna|clinical\s*trial|patient|galaxy|stellar|exoplanet|economics|inflation|bitcoin|blockchain|large\s*language\s*model|chatbot|autonomous\s*driving|object\s*detection|image\s*segmentation|face\s*recognition|natural\s*language|shape[\s-]memory\s*polymer|electrolysis|spontaneous\s*emission|pseudocapacitive|competition\s*and\s*innovation|gas\s*molecules\s*adsorbed)\b/i;

const CORE_SCHOLARS_SET = new Set(CANON_RULES.map(r => r.name));

function canonicalizeName(raw) {
  if (!raw) return '';
  const cleaned = raw.replace(/\u2010|\u2011|\u2012|\u2013|\u2014/g, '-').trim();
  for (const rule of CANON_RULES) {
    if (rule.re.test(cleaned)) return rule.name;
  }
  return cleaned.replace(/\s*\([\u4e00-\u9fa5]+\)\s*$/, '').trim();
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (s.includes('"') || s.includes(',') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function isRelevantTitle(title, fa, ca) {
  if (!title) return false;
  if (HARD_NOISE_RE.test(title)) return false;
  if (MG_INCLUDE_RE.test(title)) return true;
  // Keep papers by known core metallic glass / AI4Sci scholars if they mention glass/alloy/materials/liquid/metal/crystal/learning
  if (CORE_SCHOLARS_SET.has(fa) || CORE_SCHOLARS_SET.has(ca)) {
    return /(glass|alloy|amorphous|liquid|metal|shear|relax|crystal|solid|atomic|thermo|heat|stress|strain|fracture|viscosity|diffusion|polymer|material|machine\s*learning|neural|data|model|predict|property|simulation|molecular\s*dynamics)/i.test(title);
  }
  return false;
}

// Re-classify 5 domains cleanly from title
function classifyDomains(title, existingDomains = []) {
  const doms = new Set();
  const t = title || '';
  if (/relaxation|dynamics|fragility|heterogeneit|non-?uniform|icosahedr|short-?range|medium-?range|atomic\s*structure|free\s*volume|glass\s*transition|supercooled|boson\s*peak|aging|rejuvenation|diffusion|viscosity/i.test(t)) {
    doms.add('非晶物理与弛豫动力学');
  }
  if (/bulk\s*metallic|bmg|alloy|composition|synthesis|casting|ribbon|thin\s*film|high-?entropy|vitreloy|zr-?based|cu-?zr|fe-?based|pd-?based|additive\s*manufacturing|3d\s*print|thermoplastic/i.test(t)) {
    doms.add('大块金属玻璃成分与制备');
  }
  if (/glass-?forming\s*ability|gfa|thermodynamic|crystallization|stability|enthalpy|entropy|phase\s*diagram|calorimet|undercooled|nucleation|kinetics|eutectic|liquidus/i.test(t)) {
    doms.add('热力学与玻璃形成能力（GFA）');
  }
  if (/mechanical|shear\s*band|plasticit|ductilit|fracture|toughness|strength|hardness|deformation|serrated|yield|stz|shear\s*transformation|fatigue|creep|nanoindentation|modulus/i.test(t)) {
    doms.add('力学行为与剪切带机制');
  }
  if (/machine\s*learning|deep\s*learning|neural\s*network|artificial\s*intelligence|materials\s*informatics|high-?throughput|data-?driven|random\s*forest|graph\s*neural|gaussian\s*process|bayesian|feature\s*selection|active\s*learning|surrogate|descriptor|predicting.*glass/i.test(t)) {
    doms.add('AI4Science');
  }
  if (doms.size === 0) {
    for (const d of existingDomains) {
      if (d) doms.add(d);
    }
  }
  if (doms.size === 0) doms.add('大块金属玻璃成分与制备');
  return [...doms];
}

async function fetchOpenAlexAuthorById(oaId) {
  const cleanId = oaId.replace('https://openalex.org/', '');
  const url = `https://api.openalex.org/authors/${cleanId}?select=id,display_name,orcid,works_count,cited_by_count,summary_stats,last_known_institutions,counts_by_year,topics&mailto=kivent@networkscience.local`;
  const res = await fetch(url, { headers: { 'User-Agent': 'NetworkScienceAuthorInsights/1.0' } });
  if (!res.ok) return null;
  const best = await res.json();
  const inst = best.last_known_institutions?.[0] || null;
  return {
    openalex_id: best.id.replace('https://openalex.org/', ''),
    openalex_url: best.id,
    display_name: best.display_name,
    orcid: best.orcid || null,
    works_count: best.works_count || 0,
    cited_by_count: best.cited_by_count || 0,
    h_index: best.summary_stats?.h_index || 0,
    i10_index: best.summary_stats?.i10_index || 0,
    mean_citedness_2yr: Number((best.summary_stats?.['2yr_mean_citedness'] || 0).toFixed(2)),
    institution: inst?.display_name || '',
    country_code: inst?.country_code || '',
    top_topics: (best.topics || []).slice(0, 5).map(t => t.display_name),
    counts_by_year: (best.counts_by_year || [])
      .filter(y => y.year >= 2012 && y.year <= 2025)
      .sort((a, b) => a.year - b.year),
  };
}

async function resolveAuthorIdViaMetallicGlassWorks(name, query) {
  const surname = query.trim().split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '');
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query + ' metallic glass')}&per_page=10&sort=cited_by_count:desc&select=authorships&mailto=kivent@networkscience.local`;
  const res = await fetch(url, { headers: { 'User-Agent': 'NetworkScienceAuthorInsights/1.0' } });
  if (!res.ok) return null;
  const data = await res.json();
  const counts = new Map();
  for (const w of (data.results || [])) {
    for (const a of (w.authorships || [])) {
      const dn = (a.author?.display_name || '').toLowerCase();
      const aid = a.author?.id;
      if (!aid || !dn.includes(surname)) continue;
      // Check first initial match
      const qFirst = query.trim().split(/\s+/)[0].toLowerCase()[0];
      const dnFirst = dn.replace(/[^a-z\s]/g, '').trim()[0];
      if (qFirst && dnFirst && qFirst !== dnFirst) continue;
      counts.set(aid, (counts.get(aid) || 0) + 1);
    }
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return sorted[0]?.[0] || null;
}

async function fetchOpenAlexAuthor(name) {
  const rule = CANON_RULES.find(r => r.name === name);
  if (rule?.oaId) {
    return await fetchOpenAlexAuthorById(rule.oaId);
  }
  const query = rule ? rule.query : name;
  const hintRe = rule ? rule.hint : null;
  const surname = query.trim().split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '');
  const firstInitial = query.trim().split(/\s+/)[0].toLowerCase()[0];

  // First try resolving exact OpenAlex author ID via metallic glass works (highest precision for common names)
  const workAuthorId = await resolveAuthorIdViaMetallicGlassWorks(name, query);
  if (workAuthorId) {
    const profile = await fetchOpenAlexAuthorById(workAuthorId);
    if (profile && (profile.h_index >= 10 || profile.works_count >= 15)) {
      return profile;
    }
  }

  const url = `https://api.openalex.org/authors?search=${encodeURIComponent(query)}&per_page=8&select=id,display_name,orcid,works_count,cited_by_count,summary_stats,last_known_institutions,counts_by_year,topics&mailto=kivent@networkscience.local`;
  const res = await fetch(url, { headers: { 'User-Agent': 'NetworkScienceAuthorInsights/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${name}`);
  const data = await res.json();
  const candidates = data.results || [];
  if (candidates.length === 0) return null;

  const topicBoostRe = /metallic glass|amorphous|glass|materials|condensed matter|alloy|physics|chemistry|polymer|machine learning|crystallography|metallurgy/i;

  let best = null;
  let bestScore = -1;
  for (const c of candidates) {
    const dn = (c.display_name || '').toLowerCase();
    if (surname && !dn.includes(surname)) continue;
    if (firstInitial && dn.replace(/[^a-z\s]/g, '').trim()[0] !== firstInitial) continue;
    let score = 0;
    const instStr = (c.last_known_institutions || []).map(i => `${i.display_name} ${i.country_code}`).join(' ');
    const topicStr = (c.topics || []).slice(0, 6).map(t => `${t.display_name} ${t.field?.display_name || ''}`).join(' ');
    if (hintRe && (hintRe.test(instStr) || hintRe.test(topicStr))) score += 50;
    if (topicBoostRe.test(topicStr)) score += 25;
    if ((c.summary_stats?.h_index || 0) >= 20) score += 10;
    score += Math.min(15, Math.log10((c.cited_by_count || 1) + 1) * 3);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  if (!best || bestScore < 20) return null;

  const inst = best.last_known_institutions?.[0] || null;
  return {
    openalex_id: best.id.replace('https://openalex.org/', ''),
    openalex_url: best.id,
    display_name: best.display_name,
    orcid: best.orcid || null,
    works_count: best.works_count || 0,
    cited_by_count: best.cited_by_count || 0,
    h_index: best.summary_stats?.h_index || 0,
    i10_index: best.summary_stats?.i10_index || 0,
    mean_citedness_2yr: Number((best.summary_stats?.['2yr_mean_citedness'] || 0).toFixed(2)),
    institution: inst?.display_name || '',
    country_code: inst?.country_code || '',
    top_topics: (best.topics || []).slice(0, 5).map(t => t.display_name),
    counts_by_year: (best.counts_by_year || [])
      .filter(y => y.year >= 2012 && y.year <= 2025)
      .sort((a, b) => a.year - b.year),
  };
}

async function main() {
  const skipApi = process.argv.includes('--skip-api');
  console.log('[fetch] Loading raw CSV and JSON...');
  const rawCsvLines = fs.readFileSync(path.join(RAW_DIR, 'metallic_glass_final_network.csv'), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);
  const rawNet = JSON.parse(fs.readFileSync(path.join(RAW_DIR, 'network_4000.json'), 'utf8'));

  // 1. Clean CSV papers
  const cleanRows = [];
  const seenPaperKey = new Set();
  let droppedCsv = 0;

  for (let i = 1; i < rawCsvLines.length; i++) {
    const cols = parseCsvLine(rawCsvLines[i]);
    if (cols.length < 6) continue;
    const [title, yearStr, doi, domainsStr, rawFa, rawCa, corrSource] = cols;
    const fa = canonicalizeName(rawFa);
    const ca = canonicalizeName(rawCa);
    if (!fa || !ca || INST_NOISE_RE.test(fa) || INST_NOISE_RE.test(ca)) {
      droppedCsv++;
      continue;
    }
    if (!isRelevantTitle(title, fa, ca)) {
      droppedCsv++;
      continue;
    }
    const year = parseInt(yearStr, 10) || 2020;
    if (year < 1960 || year > 2026) {
      droppedCsv++;
      continue;
    }
    const key = `${title.toLowerCase().trim()}|${fa}|${ca}`;
    if (seenPaperKey.has(key)) continue;
    seenPaperKey.add(key);

    const existingDoms = (domainsStr || '').split(';').map(s => s.trim()).filter(Boolean);
    const domains = classifyDomains(title, existingDoms);
    cleanRows.push({ title: title.trim(), year, doi: doi || '', domains, first_author: fa, corresponding_author: ca, corr_source: corrSource || 'OpenAlex' });
  }

  console.log(`[fetch] CSV cleaned: kept ${cleanRows.length}, dropped ${droppedCsv} noisy/duplicate rows`);

  // Write clean_papers.csv
  const csvHeader = '"title","year","doi","domains","first_author","corresponding_author","corr_source"';
  const csvBody = cleanRows.map(r => [
    csvEscape(r.title),
    r.year,
    csvEscape(r.doi),
    csvEscape(r.domains.join(';')),
    csvEscape(r.first_author),
    csvEscape(r.corresponding_author),
    csvEscape(r.corr_source),
  ].join(','));
  fs.writeFileSync(path.join(OUT_DIR, 'clean_papers.csv'), [csvHeader, ...csvBody].join('\n'), 'utf8');

  // 2. Clean network_4000.json (canonicalize names, remove noise edges & institutional names)
  const nodesMap = new Map();
  const ensureNode = (name, inst = '') => {
    if (!nodesMap.has(name)) {
      nodesMap.set(name, {
        id: name, name, inst,
        papers: 0, firstCount: 0, corrCount: 0,
        minYear: 9999, maxYear: 0,
        domainCounts: {},
      });
    } else if (inst && !nodesMap.get(name).inst) {
      nodesMap.get(name).inst = inst;
    }
    return nodesMap.get(name);
  };

  // Seed node institutions from rawNet
  const rawInstMap = new Map();
  for (const n of rawNet.nodes) {
    const cn = canonicalizeName(n.name);
    if (!cn || INST_NOISE_RE.test(cn)) continue;
    if (n.inst && !rawInstMap.has(cn)) rawInstMap.set(cn, n.inst);
  }

  // Track which authors appear in cleaned papers (high-confidence relevant authors)
  const validAuthors = new Set();
  const paperDomainByAuthor = new Map();
  const addDomain = (author, doms) => {
    if (!paperDomainByAuthor.has(author)) paperDomainByAuthor.set(author, {});
    const m = paperDomainByAuthor.get(author);
    for (const d of doms) m[d] = (m[d] || 0) + 1;
  };

  // Rebuild fcEdges from cleanRows (guaranteed clean & domain-tagged)
  const fcMap = new Map();
  for (const r of cleanRows) {
    validAuthors.add(r.first_author);
    validAuthors.add(r.corresponding_author);
    addDomain(r.first_author, r.domains);
    addDomain(r.corresponding_author, r.domains);

    const faNode = ensureNode(r.first_author, rawInstMap.get(r.first_author) || '');
    faNode.firstCount += 1;
    faNode.papers += 1;
    faNode.minYear = Math.min(faNode.minYear, r.year);
    faNode.maxYear = Math.max(faNode.maxYear, r.year);

    const caNode = ensureNode(r.corresponding_author, rawInstMap.get(r.corresponding_author) || '');
    caNode.corrCount += 1;
    if (r.corresponding_author !== r.first_author) caNode.papers += 1;
    caNode.minYear = Math.min(caNode.minYear, r.year);
    caNode.maxYear = Math.max(caNode.maxYear, r.year);

    if (r.first_author !== r.corresponding_author) {
      const ek = `${r.first_author}|${r.corresponding_author}`;
      if (!fcMap.has(ek)) {
        fcMap.set(ek, { s: r.first_author, t: r.corresponding_author, tp: 'fc', w: 0, y1: r.year, y2: r.year, p: [] });
      }
      const edge = fcMap.get(ek);
      edge.w += 1;
      edge.y1 = Math.min(edge.y1, r.year);
      edge.y2 = Math.max(edge.y2, r.year);
      if (edge.p.length < 5) edge.p.push(`[${r.year}] ${r.title}`);
    }
  }

  // Merge co-author edges from rawNet where at least one endpoint is in validAuthors (and neither is noise)
  const coMap = new Map();
  for (const e of rawNet.coEdges) {
    const s = canonicalizeName(e.s);
    const t = canonicalizeName(e.t);
    if (!s || !t || s === t || INST_NOISE_RE.test(s) || INST_NOISE_RE.test(t)) continue;
    if (!validAuthors.has(s) && !validAuthors.has(t)) continue;
    // Drop co-edges whose sample titles are explicitly noise
    if (e.p && e.p.length > 0 && e.p.every(pt => HARD_NOISE_RE.test(pt))) continue;
    const ek = s < t ? `${s}|${t}` : `${t}|${s}`;
    if (!coMap.has(ek)) {
      coMap.set(ek, { s, t, tp: 'co', w: 0, y1: e.y1 || 2020, y2: e.y2 || 2020 });
    }
    const ce = coMap.get(ek);
    ce.w += (e.w || 1);
    if (e.y1) ce.y1 = Math.min(ce.y1, e.y1);
    if (e.y2) ce.y2 = Math.max(ce.y2, e.y2);

    ensureNode(s, rawInstMap.get(s) || '');
    ensureNode(t, rawInstMap.get(t) || '');
  }

  // Attach domainCounts and role to nodes
  const nodes = [];
  for (const n of nodesMap.values()) {
    n.domainCounts = paperDomainByAuthor.get(n.name) || {};
    const domEntries = Object.entries(n.domainCounts).sort((a, b) => b[1] - a[1]);
    n.primaryDomain = domEntries[0]?.[0] || '大块金属玻璃成分与制备';
    n.domainCount = domEntries.length;
    n.role = (n.firstCount > 0 && n.corrCount > 0) ? 'both' : (n.corrCount > 0 ? 'corr' : 'first');
    if (n.minYear === 9999) n.minYear = 2015;
    if (n.maxYear === 0) n.maxYear = 2024;
    nodes.push(n);
  }

  const cleanNetwork = {
    meta: {
      cleanedAt: new Date().toISOString(),
      paperCount: cleanRows.length,
      nodeCount: nodes.length,
      fcEdgeCount: fcMap.size,
      coEdgeCount: coMap.size,
    },
    nodes,
    fcEdges: [...fcMap.values()],
    coEdges: [...coMap.values()],
  };
  fs.writeFileSync(path.join(OUT_DIR, 'clean_network.json'), JSON.stringify(cleanNetwork), 'utf8');
  console.log(`[fetch] Clean network saved: ${nodes.length} nodes, ${fcMap.size} fcEdges, ${coMap.size} coEdges`);

  // 3. Select Top 40 scholars for OpenAlex Authors API enrichment
  // Rank by composite of cleaned papers + fc/co degree + known core scholars
  const degreeMap = new Map();
  for (const e of [...cleanNetwork.fcEdges, ...cleanNetwork.coEdges]) {
    degreeMap.set(e.s, (degreeMap.get(e.s) || 0) + 1);
    degreeMap.set(e.t, (degreeMap.get(e.t) || 0) + 1);
  }

  const ranked = [...nodes]
    .filter(n => n.papers >= 3 || CORE_SCHOLARS_SET.has(n.name))
    .map(n => ({
      ...n,
      degree: degreeMap.get(n.name) || 0,
      score: n.papers * 3 + (degreeMap.get(n.name) || 0) * 1.5 + (CORE_SCHOLARS_SET.has(n.name) ? 20 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 40);

  const profilesPath = path.join(OUT_DIR, 'author_profiles.json');
  let existingProfiles = {};
  if (fs.existsSync(profilesPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(profilesPath, 'utf8'));
      for (const p of (prev.authors || [])) existingProfiles[p.name] = p;
    } catch {}
  }

  const enriched = [];
  for (const n of ranked) {
    let oa = existingProfiles[n.name]?.openalex || null;
    if (!skipApi && !oa) {
      try {
        oa = await fetchOpenAlexAuthor(n.name);
        console.log(`[openalex] ${n.name.padEnd(20)} -> ${oa ? `${oa.display_name} | h=${oa.h_index} | cites=${oa.cited_by_count} | ${oa.institution}` : 'NO MATCH'}`);
      } catch (err) {
        console.warn(`[openalex] ${n.name} failed: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 120));
    }
    enriched.push({
      name: n.name,
      localPapers: n.papers,
      firstCount: n.firstCount,
      corrCount: n.corrCount,
      role: n.role,
      degree: n.degree,
      primaryDomain: n.primaryDomain,
      domainCounts: n.domainCounts,
      domainCount: n.domainCount,
      minYear: n.minYear,
      maxYear: n.maxYear,
      institution: oa?.institution || n.inst || 'Unknown',
      countryCode: oa?.country_code || '',
      openalex: oa,
    });
  }

  fs.writeFileSync(profilesPath, JSON.stringify({
    fetchedAt: new Date().toISOString(),
    count: enriched.length,
    authors: enriched,
  }, null, 2), 'utf8');
  console.log(`[fetch] Saved ${enriched.length} enriched author profiles to data/processed/author_profiles.json`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
