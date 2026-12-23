$ErrorActionPreference = "Stop"
$OutDir = Split-Path -Parent $MyInvocation.MyCommand.Path

$json4000 = Get-Content -Path (Join-Path $OutDir "network_4000.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$csv4000 = Import-Csv -Path (Join-Path $OutDir "metallic_glass_4000_network.csv") -Encoding UTF8

$domains = @(
    @{ key = "physics"; label = "非晶物理与弛豫动力学"; color = "#1d4ed8"; regex = "relaxation|aging|dynamics|heterogeneity|boson|diffusion|atomic structure|short-range|medium-range|vibration" },
    @{ key = "comp";    label = "大块金属玻璃成分与制备"; color = "#0f766e"; regex = "bulk metallic glass|synthesis|casting|preparation|high-entropy|alloy|composition|ribbon|powder" },
    @{ key = "gfa";     label = "热力学与玻璃形成能力（GFA）"; color = "#7c3aed"; regex = "glass-forming ability|gfa|thermodynamic|crystallization|thermal stability|fragility|supercooled|liquidus|calorimetry" },
    @{ key = "mech";    label = "力学行为与剪切带机制"; color = "#c2410c"; regex = "shear band|mechanical|plasticity|ductility|fracture|deformation|strength|toughness|serration|nanoindentation|fatigue" },
    @{ key = "ai4sci";  label = "AI4Science（机器学习/高通量）"; color = "#06b6d4"; regex = "machine learning|deep learning|neural network|high-throughput|informatics|artificial intelligence|data-driven|random forest" }
)

function Classify-Title($t) {
    $matched = @()
    foreach ($d in $domains) {
        if ($t -match $d.regex) { $matched += $d.key }
    }
    if ($matched.Count -eq 0) { $matched += "comp" }
    return $matched
}

# Accumulate domain counts per author from CSV + edge papers
$authorDomains = @{}
foreach ($r in $csv4000) {
    $ds = Classify-Title $r.title
    foreach ($name in @($r.first_author, $r.corresponding_author)) {
        if (-not $name) { continue }
        if (-not $authorDomains.ContainsKey($name)) {
            $authorDomains[$name] = @{ physics = 0; comp = 0; gfa = 0; mech = 0; ai4sci = 0 }
        }
        foreach ($dk in $ds) { $authorDomains[$name][$dk] += 1 }
    }
}

# Compute degree for ranking (prioritize nodes with rich fcEdges & coEdges so Top N is always well-connected)
$fcDegMap = @{}
$coDegMap = @{}
foreach ($e in $json4000.fcEdges) {
    $fcDegMap[$e.s] = ($fcDegMap[$e.s] ?? 0) + $e.w
    $fcDegMap[$e.t] = ($fcDegMap[$e.t] ?? 0) + $e.w
}
foreach ($e in $json4000.coEdges) {
    $coDegMap[$e.s] = ($coDegMap[$e.s] ?? 0) + 1
    $coDegMap[$e.t] = ($coDegMap[$e.t] ?? 0) + 1
}

$domMeta = @{}
foreach ($d in $domains) { $domMeta[$d.key] = $d }

$nodesOut = foreach ($n in $json4000.nodes) {
    $dc = $authorDomains[$n.name]
    $active = @()
    if ($dc) {
        $active = @("physics","comp","gfa","mech","ai4sci" | Where-Object { $dc[$_] -gt 0 })
    }
    if ($active.Count -eq 0) { $active = @("comp") }
    $primary = if ($dc) { ($active | Sort-Object { $dc[$_] } -Descending | Select-Object -First 1) } else { "comp" }
    $isCross = $active.Count -ge 2
    $fcDeg = $fcDegMap[$n.id] ?? 0
    $coDeg = $coDegMap[$n.id] ?? 0
    $score = ($fcDeg * 5) + $coDeg + $n.papers

    [PSCustomObject]@{
        id = $n.id; name = $n.name; inst = $n.inst; papers = $n.papers;
        firstCount = $n.firstCount; corrCount = $n.corrCount; role = $n.role;
        domain = $primary; domainLabel = $domMeta[$primary].label; color = $domMeta[$primary].color;
        isCross = $isCross; domainsCount = $active.Count; score = $score;
        y1 = ($n.minYear ?? 2000); y2 = ($n.maxYear ?? 2026)
    }
}

# Sort nodes by score descending so Top N slicing is O(1) in JS
$nodesSorted = @($nodesOut | Sort-Object -Property score -Descending)

# Export final CSV with domain classification
$csvOut = foreach ($r in $csv4000) {
    $ds = (Classify-Title $r.title) | ForEach-Object { $domMeta[$_].label }
    [PSCustomObject]@{
        title = $r.title; year = $r.year; doi = $r.doi;
        domains = ($ds -join ";");
        first_author = $r.first_author; corresponding_author = $r.corresponding_author; corr_source = $r.corr_source
    }
}
$csvPath = Join-Path $OutDir "metallic_glass_final_network.csv"
$csvOut | Export-Csv -Path $csvPath -NoTypeInformation -Encoding UTF8

$finalJson = ([PSCustomObject]@{
    nodes = $nodesSorted
    fcEdges = @($json4000.fcEdges)
    coEdges = @($json4000.coEdges)
    domains = @($domains | ForEach-Object { [PSCustomObject]@{ key = $_.key; label = $_.label; color = $_.color } })
}) | ConvertTo-Json -Depth 5 -Compress

$html = @"
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>金属玻璃领域学者关系网络 (5大研究领域 · 动态凝练)</title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif; background: #ffffff; color: #1e293b; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
    .toolbar { display: flex; align-items: center; justify-content: space-between; padding: 8px 16px; background: #ffffff; border-bottom: 1px solid #e2e8f0; z-index: 10; flex-wrap: wrap; gap: 6px; }
    .toolbar-left { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
    .btn { display: inline-flex; align-items: center; gap: 4px; padding: 5px 9px; border: 1px solid #cbd5e1; border-radius: 6px; background: #ffffff; color: #334155; font-size: 12px; cursor: pointer; }
    .btn:hover { background: #f1f5f9; }
    .btn.active { background: #1e293b; color: #ffffff; border-color: #1e293b; }
    .btn.primary { background: #1d4ed8; color: #ffffff; border-color: #1d4ed8; }
    .divider { width: 1px; height: 18px; background: #e2e8f0; margin: 0 3px; }
    .legend-bar { display: flex; align-items: center; gap: 12px; padding: 5px 16px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #475569; flex-wrap: wrap; }
    .legend-item { display: inline-flex; align-items: center; gap: 4px; }
    .dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
    .cross-dot { width: 10px; height: 10px; border-radius: 50%; border: 2px solid #f59e0b; background: #fff; display: inline-block; }
    .line-solid { width: 16px; height: 3px; background: #475569; display: inline-block; }
    .line-dash { width: 16px; height: 0; border-top: 2px dashed #94a3b8; display: inline-block; }
    .search-box { position: relative; display: flex; align-items: center; }
    .search-box input { width: 190px; padding: 5px 26px 5px 9px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; outline: none; }
    .search-box button { position: absolute; right: 6px; background: none; border: none; cursor: pointer; color: #64748b; font-size: 12px; }
    .main-wrap { flex: 1; display: flex; position: relative; overflow: hidden; }
    #chart { flex: 1; width: 100%; height: 100%; min-height: 500px; background: #ffffff; }
    .slider-wrap { display: inline-flex; align-items: center; gap: 8px; padding: 2px 6px; }
    .tick-slider { position: relative; width: 320px; height: 28px; display: flex; align-items: center; }
    .tick-track { position: absolute; left: 8px; right: 8px; height: 4px; background: #cbd5e1; border-radius: 2px; }
    .tick-dots { position: absolute; left: 8px; right: 8px; display: flex; justify-content: space-between; align-items: center; z-index: 2; }
    .tick-dot { width: 10px; height: 10px; border-radius: 50%; background: #94a3b8; border: 2px solid #ffffff; cursor: pointer; position: relative; transition: all 0.15s; }
    .tick-dot:hover { transform: scale(1.25); background: #475569; }
    .tick-dot.active { width: 14px; height: 14px; background: #1d4ed8; box-shadow: 0 0 0 3px rgba(29,78,216,0.2); }
    .tick-dot span { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); font-size: 10px; color: #64748b; white-space: nowrap; pointer-events: none; }
    .tick-dot.active span { color: #1d4ed8; font-weight: 700; }
    .tick-range { position: absolute; left: 0; right: 0; width: 100%; opacity: 0; cursor: pointer; z-index: 3; height: 18px; margin: 0; }
    .filter-panel { width: 240px; background: #f8fafc; border-right: 1px solid #e2e8f0; padding: 12px; overflow-y: auto; font-size: 12px; display: none; }
    .filter-panel.open { display: block; }
    .filter-group { margin-bottom: 12px; }
    .filter-group h5 { font-size: 12px; font-weight: 600; color: #0f172a; margin-bottom: 6px; }
    .filter-group label { display: flex; align-items: center; gap: 6px; margin: 4px 0; cursor: pointer; }
    .detail-panel { position: fixed; right: 16px; bottom: 16px; width: 320px; max-height: 260px; overflow-y: auto; background: rgba(255,255,255,0.97); border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); font-size: 12px; display: none; z-index: 20; }
    .detail-panel h4 { font-size: 14px; margin-bottom: 6px; color: #0f172a; display: flex; justify-content: space-between; align-items: center; }
    .detail-panel .close-btn { cursor: pointer; color: #64748b; font-size: 14px; border: none; background: none; }
    .detail-panel ul { padding-left: 16px; margin-top: 6px; }
    .detail-panel li { margin: 3px 0; line-height: 1.4; }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-left">
      <button class="btn" onclick="toggleFilterPanel()">⚙ 筛选</button>
      <button class="btn" onclick="zoomChart(1.25)">＋</button>
      <button class="btn" onclick="zoomChart(0.8)">－</button>
      <button class="btn" onclick="resetAll()">⟲ 重置全网</button>
      <div class="divider"></div>
      <button class="btn active" id="btn-force" onclick="setLayout('force')">Force</button>
      <button class="btn" id="btn-circle" onclick="setLayout('circular')">Circle</button>
      <div class="divider"></div>
      <div class="slider-wrap">
        <span style="font-size:12px;color:#64748b;">节点规模:</span>
        <div class="tick-slider">
          <div class="tick-track"></div>
          <div class="tick-dots" id="tickDots"></div>
          <input type="range" class="tick-range" id="nodeSlider" min="0" max="8" step="1" value="1" oninput="setTickIdx(this.value)" />
        </div>
      </div>
      <div class="divider"></div>
      <span style="font-size:12px;color:#64748b;">聚拢力度:</span>
      <input type="range" id="gravitySlider" min="0.01" max="0.30" step="0.01" value="0.04" style="width:90px;cursor:pointer;" oninput="onGravityChange(this.value)" />
      <span id="gravityVal" style="font-size:12px;font-weight:600;color:#1e293b;min-width:32px;">0.04</span>
      <div class="divider"></div>
      <button class="btn active" id="btn-all-edges" onclick="setEdgeMode('all')">全部合作</button>
      <button class="btn" id="btn-fc-edges" onclick="setEdgeMode('fc')">仅一作-通讯</button>
      <div class="divider"></div>
      <select id="yearPreset" onchange="setYearRange(this.value)" style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;color:#334155;background:#fff;cursor:pointer;">
        <option value="all">全部年份</option>
        <option value="2021-2026">近5年 (2021-2026)</option>
        <option value="2016-2020">2016-2020</option>
        <option value="0-2015">2015及以前</option>
      </select>
      <button class="btn" onclick="exportPNG()">📷 导出图片</button>
    </div>
    <div class="search-box">
      <input type="text" id="searchInput" placeholder="搜索学者 (Ctrl+点击多选)..." onkeydown="if(event.key==='Enter') searchAuthor()" />
      <button onclick="searchAuthor()">🔍</button>
    </div>
  </div>
  <div class="legend-bar" id="legendBar"></div>
  <div class="main-wrap">
    <div class="filter-panel" id="filterPanel">
      <div class="filter-group">
        <h5>研究领域</h5>
        <label><input type="checkbox" class="dom-cb" value="physics" checked onchange="applyFilters()"> 非晶物理与弛豫动力学</label>
        <label><input type="checkbox" class="dom-cb" value="comp" checked onchange="applyFilters()"> 大块金属玻璃成分与制备</label>
        <label><input type="checkbox" class="dom-cb" value="gfa" checked onchange="applyFilters()"> 热力学与玻璃形成能力</label>
        <label><input type="checkbox" class="dom-cb" value="mech" checked onchange="applyFilters()"> 力学行为与剪切带机制</label>
        <label><input type="checkbox" class="dom-cb" value="ai4sci" checked onchange="applyFilters()"> AI4Science (ML/高通量)</label>
      </div>
      <div class="filter-group">
        <h5>学者角色</h5>
        <label><input type="radio" name="roleFilter" value="all" checked onchange="applyFilters()"> 全部角色</label>
        <label><input type="radio" name="roleFilter" value="first" onchange="applyFilters()"> 第一作者</label>
        <label><input type="radio" name="roleFilter" value="corr" onchange="applyFilters()"> 通讯作者</label>
        <label><input type="radio" name="roleFilter" value="both" onchange="applyFilters()"> 一作兼通讯</label>
      </div>
      <div class="filter-group">
        <h5>最小合作次数</h5>
        <label><input type="radio" name="minWeight" value="1" checked onchange="applyFilters()"> ≥ 1 篇</label>
        <label><input type="radio" name="minWeight" value="2" onchange="applyFilters()"> ≥ 2 篇</label>
        <label><input type="radio" name="minWeight" value="3" onchange="applyFilters()"> ≥ 3 篇</label>
      </div>
    </div>
    <div id="chart"></div>
  </div>
  <div class="detail-panel" id="detailPanel">
    <h4 id="detailTitle"><span>详情</span><button class="close-btn" onclick="document.getElementById('detailPanel').style.display='none'">✕</button></h4>
    <div id="detailBody"></div>
  </div>

  <script>
    const rawData = $finalJson;
    const chartDom = document.getElementById('chart');
    const myChart = echarts.init(chartDom);
    let currentLayout = 'force';
    let currentGravity = 0.04;
    let yearRange = [0, 9999];
    let topN = 400;
    let edgeMode = 'all';
    let selectedIds = new Set();
    let focusedSubgraph = null;

    const legendBar = document.getElementById('legendBar');
    let lHtml = rawData.domains.map(function(d) {
      return '<span class="legend-item"><span class="dot" style="background:' + d.color + '"></span>' + d.label + '</span>';
    }).join('');
    lHtml += '<span class="legend-item"><span class="cross-dot"></span>跨领域学者</span>';
    lHtml += '<span class="legend-item"><span class="line-solid"></span>一作→通讯</span>';
    lHtml += '<span class="legend-item"><span class="line-dash"></span>一般合作</span>';
    lHtml += '<span class="legend-item" id="statsInfo" style="margin-left:auto;color:#64748b;"></span>';
    legendBar.innerHTML = lHtml;

    const domCenters = {
      physics: { x: -280, y: -200 },
      comp:    { x:  280, y: -200 },
      gfa:     { x: -320, y:  180 },
      mech:    { x:  320, y:  180 },
      ai4sci:  { x:    0, y:  280 }
    };
    const posCache = {};
    rawData.nodes.forEach(function(n, idx) {
      const c = domCenters[n.domain] || domCenters.comp;
      const angle = (idx * 137.508) * Math.PI / 180;
      const r = 30 + Math.sqrt((idx % 500) + 1) * 16;
      posCache[n.id] = { x: c.x + Math.cos(angle) * r, y: c.y + Math.sin(angle) * r };
    });

    const personPath = 'path://M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z';

    function toggleFilterPanel() {
      document.getElementById('filterPanel').classList.toggle('open');
      setTimeout(function() { myChart.resize(); }, 50);
    }

    function applyFilters() {
      const checkedDoms = new Set(Array.from(document.querySelectorAll('.dom-cb:checked')).map(function(c) { return c.value; }));
      const roleVal = document.querySelector('input[name="roleFilter"]:checked').value;
      const minW = parseInt(document.querySelector('input[name="minWeight"]:checked').value, 10);

      let pool = rawData.nodes.filter(function(n) {
        if (focusedSubgraph && !focusedSubgraph.has(n.id)) return false;
        if (!checkedDoms.has(n.domain)) return false;
        if (roleVal !== 'all' && n.role !== roleVal) return false;
        if (n.y2 < yearRange[0] || n.y1 > yearRange[1]) return false;
        return true;
      });
      if (!focusedSubgraph && topN < pool.length) {
        // Skeleton-first + Edge-driven Balanced Expansion
        const poolMap = {};
        const byDom = {};
        pool.forEach(function(n) {
          poolMap[n.id] = n;
          if (!byDom[n.domain]) byDom[n.domain] = [];
          byDom[n.domain].push(n);
        });
        const domKeys = Object.keys(byDom);
        const sel = new Set();

        // 1. Anchors: Top 6 core scholars per domain
        domKeys.forEach(function(dk) {
          byDom[dk].slice(0, 6).forEach(function(n) { sel.add(n.id); });
        });

        // Gather eligible edges
        const crossEdges = [];
        const domFc = {};
        const domCo = {};
        domKeys.forEach(function(dk) { domFc[dk] = []; domCo[dk] = []; });

        rawData.fcEdges.forEach(function(e) {
          if (e.w >= minW && e.y2 >= yearRange[0] && e.y1 <= yearRange[1] && poolMap[e.s] && poolMap[e.t]) {
            const d1 = poolMap[e.s].domain, d2 = poolMap[e.t].domain;
            if (d1 !== d2) crossEdges.push(e);
            else if (domFc[d1]) domFc[d1].push(e);
          }
        });
        if (edgeMode === 'all') {
          rawData.coEdges.forEach(function(e) {
            if (e.w >= minW && e.y2 >= yearRange[0] && e.y1 <= yearRange[1] && poolMap[e.s] && poolMap[e.t]) {
              const d1 = poolMap[e.s].domain, d2 = poolMap[e.t].domain;
              if (d1 !== d2) crossEdges.push(e);
              else if (domCo[d1]) domCo[d1].push(e);
            }
          });
        }

        crossEdges.sort(function(a, b) { return b.w - a.w; });
        domKeys.forEach(function(dk) {
          domFc[dk].sort(function(a, b) { return b.w - a.w; });
          domCo[dk].sort(function(a, b) { return b.w - a.w; });
        });

        // 2a. Priority 1: Cross-domain bridge edges
        for (let i = 0; i < crossEdges.length && sel.size < topN; i++) {
          sel.add(crossEdges[i].s);
          if (sel.size < topN) sel.add(crossEdges[i].t);
        }

        // 2b. Priority 2: Round-robin intra-domain fcEdges
        let idxFc = {}; domKeys.forEach(function(dk) { idxFc[dk] = 0; });
        let progressed = true;
        while (sel.size < topN && progressed) {
          progressed = false;
          for (let k = 0; k < domKeys.length && sel.size < topN; k++) {
            const dk = domKeys[k];
            const arr = domFc[dk];
            while (idxFc[dk] < arr.length) {
              const e = arr[idxFc[dk]++];
              if (!sel.has(e.s) || !sel.has(e.t)) {
                sel.add(e.s);
                if (sel.size < topN) sel.add(e.t);
                progressed = true;
                break;
              }
            }
          }
        }

        // 2c. Priority 3: Round-robin intra-domain coEdges
        if (edgeMode === 'all') {
          let idxCo = {}; domKeys.forEach(function(dk) { idxCo[dk] = 0; });
          progressed = true;
          while (sel.size < topN && progressed) {
            progressed = false;
            for (let k = 0; k < domKeys.length && sel.size < topN; k++) {
              const dk = domKeys[k];
              const arr = domCo[dk];
              while (idxCo[dk] < arr.length) {
                const e = arr[idxCo[dk]++];
                if (!sel.has(e.s) || !sel.has(e.t)) {
                  sel.add(e.s);
                  if (sel.size < topN) sel.add(e.t);
                  progressed = true;
                  break;
                }
              }
            }
          }
        }

        pool = pool.filter(function(n) { return sel.has(n.id); });
      }

      const nodeSet = new Set(pool.map(function(n) { return n.id; }));
      let links = [];
      rawData.fcEdges.forEach(function(e) {
        if (e.w >= minW && e.y2 >= yearRange[0] && e.y1 <= yearRange[1] && nodeSet.has(e.s) && nodeSet.has(e.t)) {
          links.push({
            source: e.s, target: e.t, value: e.w, edgeType: 'fc', papers: e.p,
            lineStyle: { width: Math.min(4.5, Math.max(1.4, e.w * 0.9)), type: 'solid', curveness: 0.15, opacity: 0.55, color: '#475569' }
          });
        }
      });
      if (edgeMode === 'all') {
        rawData.coEdges.forEach(function(e) {
          if (e.w >= minW && nodeSet.has(e.s) && nodeSet.has(e.t)) {
            links.push({
              source: e.s, target: e.t, value: e.w, edgeType: 'co', papers: e.p,
              lineStyle: { width: 1.4, type: 'dashed', curveness: 0.15, opacity: 0.55, color: '#64748b' }
            });
          }
        });
      }

      const connectedSet = new Set();
      links.forEach(function(l) { connectedSet.add(l.source); connectedSet.add(l.target); });
      if (!focusedSubgraph && topN < 99999 && connectedSet.size > 0) {
        pool = pool.filter(function(n) { return connectedSet.has(n.id); });
      }

      // Deduplicate pool by id and name (ECharts throws dataIndex error on duplicate node ids/names)
      const seenNodeIds = new Set();
      pool = pool.filter(function(n) {
        if (seenNodeIds.has(n.id)) return false;
        seenNodeIds.add(n.id);
        return true;
      });

      // Identify Top 7 core scholars per domain for persistent labels
      const domTopCount = {};
      const showLabelSet = new Set();
      pool.forEach(function(n) {
        domTopCount[n.domain] = (domTopCount[n.domain] || 0) + 1;
        if (domTopCount[n.domain] <= 7) showLabelSet.add(n.id);
      });

      const eNodes = pool.map(function(n) {
        const isCorr = n.role === 'corr' || n.role === 'both';
        const isSel = selectedIds.has(n.id);
        const showLbl = showLabelSet.has(n.id) || isSel || (focusedSubgraph !== null);
        return {
          id: n.id, name: n.name, value: n.papers, inst: n.inst,
          x: posCache[n.id].x, y: posCache[n.id].y,
          domainLabel: n.domainLabel, firstCount: n.firstCount, corrCount: n.corrCount,
          isCross: n.isCross, domainsCount: n.domainsCount,
          symbol: personPath,
          symbolSize: Math.min(36, Math.max(12, 10 + Math.sqrt(n.papers) * 3.2)),
          itemStyle: {
            color: isCorr ? '#475569' : '#f1f5f9',
            opacity: isSel ? 1 : 0.92,
            borderColor: isSel ? '#ef4444' : (n.isCross ? '#f59e0b' : n.color),
            borderWidth: isSel ? 2.5 : (n.isCross ? 2 : 1.3)
          },
          label: {
            show: showLbl,
            position: 'bottom',
            fontSize: 10,
            fontWeight: showLbl ? 'bold' : 'normal',
            color: '#1e293b',
            backgroundColor: 'rgba(255,255,255,0.88)',
            padding: [2, 4],
            borderRadius: 3,
            formatter: '{b}'
          }
        };
      });

      const finalNodeIds = new Set(eNodes.map(function(n) { return n.id; }));
      links = links.filter(function(l) { return finalNodeIds.has(l.source) && finalNodeIds.has(l.target); });
      document.getElementById('statsInfo').textContent = '展示：' + eNodes.length + ' 学者 / ' + links.length + ' 连线';

      try {
        myChart.setOption({
          tooltip: {
            trigger: 'item', confine: true, backgroundColor: 'rgba(255,255,255,0.96)', borderColor: '#cbd5e1', textStyle: { color: '#1e293b', fontSize: 12 },
            formatter: function(p) {
              if (p.dataType === 'node') {
                const d = p.data;
                return '<b>' + d.name + '</b>' + (d.isCross ? ' <span style="color:#d97706;">★ 跨领域</span>' : '') + '<br/>领域：' + d.domainLabel + '<br/>文献数：' + d.value + '（一作 ' + d.firstCount + ' / 通讯 ' + d.corrCount + '）';
              } else if (p.dataType === 'edge') {
                const d = p.data;
                return '<b>' + (d.edgeType === 'fc' ? '一作 → 通讯核心关系' : '共同作者合作') + '</b><br/>合作文献数：' + d.value + ' 篇（点击查看代表作）';
              }
            }
          },
          series: [{
            type: 'graph',
            zoom: 0.82,
            layout: (currentLayout === 'force' && eNodes.length > 500) ? 'none' : currentLayout,
            data: eNodes, links: links, roam: true, draggable: true,
            progressive: 1000, progressiveThreshold: 1500,
            emphasis: { focus: 'adjacency', lineStyle: { width: 3.5, opacity: 0.95 }, label: { show: true, fontWeight: 'bold' } },
            force: {
              repulsion: Math.round(280 - (currentGravity / 0.30) * 230),
              edgeLength: [Math.round(65 - (currentGravity / 0.30) * 50), Math.round(170 - (currentGravity / 0.30) * 125)],
              gravity: currentGravity,
              layoutAnimation: false
            },
            circular: { rotateLabel: true }
          }]
        }, true);
        myChart.resize();
      } catch (err) {
        document.getElementById('statsInfo').textContent = '渲染异常: ' + err.message;
      }
    }

    myChart.on('click', function(p) {
      if (p.dataType === 'node') {
        const d = p.data;
        selectedIds.clear(); selectedIds.add(d.id);
        document.getElementById('detailTitle').firstChild.textContent = d.name + (d.isCross ? ' ★' : '');
        document.getElementById('detailBody').innerHTML = '<div><b>主要领域：</b>' + d.domainLabel + '</div><div><b>机构：</b>' + (d.inst || '未标注') + '</div><div><b>参与文献：</b>' + d.value + ' 篇（一作 ' + d.firstCount + ' 次 / 通讯 ' + d.corrCount + ' 次）</div>' + (d.isCross ? '<div style="color:#d97706;margin-top:4px;"><b>跨领域学者</b>（涉及 ' + d.domainsCount + ' 个研究领域）</div>' : '');
        document.getElementById('detailPanel').style.display = 'block';
      } else if (p.dataType === 'edge') {
        const d = p.data;
        document.getElementById('detailTitle').firstChild.textContent = d.edgeType === 'fc' ? '一作 → 通讯代表作' : '合作代表作';
        const list = (d.papers || []).map(function(t) { return '<li>' + t + '</li>'; }).join('');
        document.getElementById('detailBody').innerHTML = '<div><b>合作篇数：</b>' + d.value + ' 篇</div><ul>' + list + '</ul>';
        document.getElementById('detailPanel').style.display = 'block';
      }
    });

    const tickStops = [200, 400, 600, 800, 1000, 2000, 4000, 6000, 99999];
    const tickLabels = ['200', '400', '600', '800', '1000', '2000', '4000', '6000', '全部'];
    let curTickIdx = 1;

    function renderTicks() {
      const box = document.getElementById('tickDots');
      box.innerHTML = tickLabels.map(function(lbl, i) {
        return '<div class="tick-dot' + (i === curTickIdx ? ' active' : '') + '" onclick="setTickIdx(' + i + ')" title="切换至 ' + lbl + ' 节点"><span>' + lbl + '</span></div>';
      }).join('');
    }
    renderTicks();

    let sliderTimer = null;
    function setTickIdx(idx) {
      curTickIdx = parseInt(idx, 10);
      document.getElementById('nodeSlider').value = curTickIdx;
      topN = tickStops[curTickIdx];
      renderTicks();
      clearTimeout(sliderTimer);
      sliderTimer = setTimeout(applyFilters, 40);
    }
    function onGravityChange(val) {
      currentGravity = parseFloat(val);
      document.getElementById('gravityVal').textContent = currentGravity.toFixed(2);
      clearTimeout(sliderTimer);
      sliderTimer = setTimeout(applyFilters, 50);
    }

    function setYearRange(val) {
      if (val === 'all') yearRange = [0, 9999];
      else {
        const parts = val.split('-');
        yearRange = [parseInt(parts[0], 10), parseInt(parts[1], 10)];
      }
      applyFilters();
    }

    function setEdgeMode(m) {
      edgeMode = m;
      document.getElementById('btn-all-edges').classList.toggle('active', m === 'all');
      document.getElementById('btn-fc-edges').classList.toggle('active', m === 'fc');
      function exportPNG() {
      const chartDataUrl = myChart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
      const img = new Image();
      img.onload = function() {
        const w = img.width;
        const h = img.height;
        // Scan non-white bounding box to eliminate vertical whitespace
        const tmp = document.createElement('canvas');
        tmp.width = w; tmp.height = h;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(img, 0, 0);
        const px = tctx.getImageData(0, 0, w, h).data;
        let minY = h, maxY = 0;
        for (let y = 0; y < h; y += 2) {
          for (let x = 0; x < w; x += 4) {
            const i = (y * w + x) * 4;
            if (px[i] < 250 || px[i+1] < 250 || px[i+2] < 250) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              break;
            }
          }
        }
        if (minY >= maxY) { minY = 0; maxY = h; }
        const pad = 28;
        const cropY = Math.max(0, minY - pad);
        const cropH = Math.min(h - cropY, (maxY - minY) + pad * 2);

        const headerH = 110;
        const footerH = 126;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = headerH + cropH + footerH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Header
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('金属玻璃领域学者关系网络', 40, 50);

        const scaleTxt = topN >= 99999 ? '全部' : topN;
        const layoutTxt = currentLayout === 'force' ? 'Force' : 'Circle';
        const edgeTxt = edgeMode === 'fc' ? '仅一作-通讯' : '全部合作';
        const statsTxt = document.getElementById('statsInfo').textContent;
        ctx.fillStyle = '#475569';
        ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('节点规模: ' + scaleTxt + '  |  布局: ' + layoutTxt + '  |  关系: ' + edgeTxt + '  |  ' + statsTxt, 40, 88);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(30, headerH - 4); ctx.lineTo(w - 30, headerH - 4); ctx.stroke();

        // Cropped main graph
        ctx.drawImage(img, 0, cropY, w, cropH, 0, headerH, w, cropH);

        // Footer legend
        const fy = headerH + cropH;
        ctx.beginPath(); ctx.moveTo(30, fy + 4); ctx.lineTo(w - 30, fy + 4); ctx.stroke();

        let x = 40;
        const y1 = fy + 45;
        ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
        rawData.domains.forEach(function(d) {
          ctx.fillStyle = d.color;
          ctx.beginPath(); ctx.arc(x + 9, y1 - 7, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.fillText(d.label, x + 26, y1);
          x += ctx.measureText(d.label).width + 52;
        });

        // Row 2: Icons & Edges
        let x2 = 40;
        const y2 = fy + 95;
        // Dark grey person dot
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#334155'; ctx.fillText('深灰实心人形 = 通讯/核心学者', x2 + 24, y2);
        x2 += 310;

        // Light grey outline
        ctx.fillStyle = '#f1f5f9'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('浅灰描边人形 = 一作/外围学者', x2 + 24, y2);
        x2 += 310;

        // Amber cross-domain
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('黄环 = 跨领域学者', x2 + 24, y2);
        x2 += 220;

        // Solid & dashed lines
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('实线 = 一作→通讯', x2 + 38, y2);
        x2 += 210;

        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#334155'; ctx.fillText('虚线 = 一般合作', x2 + 38, y2);

        const curCount = (myChart.getOption().series[0].data || []).length;
        const lTag = currentLayout === 'force' ? 'Force' : 'Circle';
        const eTag = edgeMode === 'fc' ? 'first-corr' : 'all';
        const now = new Date();
        const pad2 = function(n) { return String(n).padStart(2, '0'); };
        const ts = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '_' + pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
        const a = document.createElement('a');
        a.download = 'metallic_glass_' + lTag + '_' + curCount + 'nodes_' + eTag + '_' + ts + '.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      };
      img.src = chartDataUrl;
    }

    applyFilters();
    }
    myChart.on('dblclick', function(p) {
      if (p.dataType === 'node') {
        selectedIds.clear();
        selectedIds.add(p.data.id);
        focusSelected();
      }
    });

    function focusSelected() {
      if (selectedIds.size === 0) return;
      const sub = new Set(selectedIds);
      rawData.fcEdges.forEach(function(e) { if (selectedIds.has(e.s)) sub.add(e.t); if (selectedIds.has(e.t)) sub.add(e.s); });
      rawData.coEdges.forEach(function(e) { if (selectedIds.has(e.s)) sub.add(e.t); if (selectedIds.has(e.t)) sub.add(e.s); });
      focusedSubgraph = sub; applyFilters();
    }
    function resetAll() {
      focusedSubgraph = null; selectedIds.clear();
      var bf = document.getElementById('btn-focus'); if (bf) bf.style.display = 'none';
      function exportPNG() {
      const chartDataUrl = myChart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
      const img = new Image();
      img.onload = function() {
        const w = img.width;
        const h = img.height;
        // Scan non-white bounding box to eliminate vertical whitespace
        const tmp = document.createElement('canvas');
        tmp.width = w; tmp.height = h;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(img, 0, 0);
        const px = tctx.getImageData(0, 0, w, h).data;
        let minY = h, maxY = 0;
        for (let y = 0; y < h; y += 2) {
          for (let x = 0; x < w; x += 4) {
            const i = (y * w + x) * 4;
            if (px[i] < 250 || px[i+1] < 250 || px[i+2] < 250) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              break;
            }
          }
        }
        if (minY >= maxY) { minY = 0; maxY = h; }
        const pad = 28;
        const cropY = Math.max(0, minY - pad);
        const cropH = Math.min(h - cropY, (maxY - minY) + pad * 2);

        const headerH = 110;
        const footerH = 126;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = headerH + cropH + footerH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Header
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('金属玻璃领域学者关系网络', 40, 50);

        const scaleTxt = topN >= 99999 ? '全部' : topN;
        const layoutTxt = currentLayout === 'force' ? 'Force' : 'Circle';
        const edgeTxt = edgeMode === 'fc' ? '仅一作-通讯' : '全部合作';
        const statsTxt = document.getElementById('statsInfo').textContent;
        ctx.fillStyle = '#475569';
        ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('节点规模: ' + scaleTxt + '  |  布局: ' + layoutTxt + '  |  关系: ' + edgeTxt + '  |  ' + statsTxt, 40, 88);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(30, headerH - 4); ctx.lineTo(w - 30, headerH - 4); ctx.stroke();

        // Cropped main graph
        ctx.drawImage(img, 0, cropY, w, cropH, 0, headerH, w, cropH);

        // Footer legend
        const fy = headerH + cropH;
        ctx.beginPath(); ctx.moveTo(30, fy + 4); ctx.lineTo(w - 30, fy + 4); ctx.stroke();

        let x = 40;
        const y1 = fy + 45;
        ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
        rawData.domains.forEach(function(d) {
          ctx.fillStyle = d.color;
          ctx.beginPath(); ctx.arc(x + 9, y1 - 7, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.fillText(d.label, x + 26, y1);
          x += ctx.measureText(d.label).width + 52;
        });

        // Row 2: Icons & Edges
        let x2 = 40;
        const y2 = fy + 95;
        // Dark grey person dot
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#334155'; ctx.fillText('深灰实心人形 = 通讯/核心学者', x2 + 24, y2);
        x2 += 310;

        // Light grey outline
        ctx.fillStyle = '#f1f5f9'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('浅灰描边人形 = 一作/外围学者', x2 + 24, y2);
        x2 += 310;

        // Amber cross-domain
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('黄环 = 跨领域学者', x2 + 24, y2);
        x2 += 220;

        // Solid & dashed lines
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('实线 = 一作→通讯', x2 + 38, y2);
        x2 += 210;

        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#334155'; ctx.fillText('虚线 = 一般合作', x2 + 38, y2);

        const curCount = (myChart.getOption().series[0].data || []).length;
        const lTag = currentLayout === 'force' ? 'Force' : 'Circle';
        const eTag = edgeMode === 'fc' ? 'first-corr' : 'all';
        const now = new Date();
        const pad2 = function(n) { return String(n).padStart(2, '0'); };
        const ts = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '_' + pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
        const a = document.createElement('a');
        a.download = 'metallic_glass_' + lTag + '_' + curCount + 'nodes_' + eTag + '_' + ts + '.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      };
      img.src = chartDataUrl;
    }

    applyFilters();
    }
    function setLayout(l) {
      currentLayout = l;
      document.getElementById('btn-force').classList.toggle('active', l === 'force');
      document.getElementById('btn-circle').classList.toggle('active', l === 'circular');
      function exportPNG() {
      const chartDataUrl = myChart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
      const img = new Image();
      img.onload = function() {
        const w = img.width;
        const h = img.height;
        // Scan non-white bounding box to eliminate vertical whitespace
        const tmp = document.createElement('canvas');
        tmp.width = w; tmp.height = h;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(img, 0, 0);
        const px = tctx.getImageData(0, 0, w, h).data;
        let minY = h, maxY = 0;
        for (let y = 0; y < h; y += 2) {
          for (let x = 0; x < w; x += 4) {
            const i = (y * w + x) * 4;
            if (px[i] < 250 || px[i+1] < 250 || px[i+2] < 250) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              break;
            }
          }
        }
        if (minY >= maxY) { minY = 0; maxY = h; }
        const pad = 28;
        const cropY = Math.max(0, minY - pad);
        const cropH = Math.min(h - cropY, (maxY - minY) + pad * 2);

        const headerH = 110;
        const footerH = 126;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = headerH + cropH + footerH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Header
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('金属玻璃领域学者关系网络', 40, 50);

        const scaleTxt = topN >= 99999 ? '全部' : topN;
        const layoutTxt = currentLayout === 'force' ? 'Force' : 'Circle';
        const edgeTxt = edgeMode === 'fc' ? '仅一作-通讯' : '全部合作';
        const statsTxt = document.getElementById('statsInfo').textContent;
        ctx.fillStyle = '#475569';
        ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('节点规模: ' + scaleTxt + '  |  布局: ' + layoutTxt + '  |  关系: ' + edgeTxt + '  |  ' + statsTxt, 40, 88);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(30, headerH - 4); ctx.lineTo(w - 30, headerH - 4); ctx.stroke();

        // Cropped main graph
        ctx.drawImage(img, 0, cropY, w, cropH, 0, headerH, w, cropH);

        // Footer legend
        const fy = headerH + cropH;
        ctx.beginPath(); ctx.moveTo(30, fy + 4); ctx.lineTo(w - 30, fy + 4); ctx.stroke();

        let x = 40;
        const y1 = fy + 45;
        ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
        rawData.domains.forEach(function(d) {
          ctx.fillStyle = d.color;
          ctx.beginPath(); ctx.arc(x + 9, y1 - 7, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.fillText(d.label, x + 26, y1);
          x += ctx.measureText(d.label).width + 52;
        });

        // Row 2: Icons & Edges
        let x2 = 40;
        const y2 = fy + 95;
        // Dark grey person dot
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#334155'; ctx.fillText('深灰实心人形 = 通讯/核心学者', x2 + 24, y2);
        x2 += 310;

        // Light grey outline
        ctx.fillStyle = '#f1f5f9'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('浅灰描边人形 = 一作/外围学者', x2 + 24, y2);
        x2 += 310;

        // Amber cross-domain
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('黄环 = 跨领域学者', x2 + 24, y2);
        x2 += 220;

        // Solid & dashed lines
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('实线 = 一作→通讯', x2 + 38, y2);
        x2 += 210;

        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#334155'; ctx.fillText('虚线 = 一般合作', x2 + 38, y2);

        const curCount = (myChart.getOption().series[0].data || []).length;
        const lTag = currentLayout === 'force' ? 'Force' : 'Circle';
        const eTag = edgeMode === 'fc' ? 'first-corr' : 'all';
        const now = new Date();
        const pad2 = function(n) { return String(n).padStart(2, '0'); };
        const ts = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '_' + pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
        const a = document.createElement('a');
        a.download = 'metallic_glass_' + lTag + '_' + curCount + 'nodes_' + eTag + '_' + ts + '.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      };
      img.src = chartDataUrl;
    }

    applyFilters();
    }
    function zoomChart(f) {
      const opt = myChart.getOption();
      const z = (opt.series && opt.series[0] && opt.series[0].zoom) || 1;
      myChart.setOption({ series: [{ zoom: z * f }] });
    }
    function searchAuthor() {
      const kw = document.getElementById('searchInput').value.trim().toLowerCase();
      if (!kw) return;
      const opt = myChart.getOption();
      const curNodes = (opt.series && opt.series[0] && opt.series[0].data) || [];
      const idx = curNodes.findIndex(function(n) { return n.name.toLowerCase().includes(kw); });
      if (idx >= 0) {
        myChart.dispatchAction({ type: 'focusNodeAdjacency', seriesIndex: 0, dataIndex: idx });
        myChart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: idx });
      } else { alert('当前凝练度下未找到该学者，可尝试切换至 1000 或 全部'); }
    }

    function exportPNG() {
      const chartDataUrl = myChart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
      const img = new Image();
      img.onload = function() {
        const w = img.width;
        const h = img.height;
        // Scan non-white bounding box to eliminate vertical whitespace
        const tmp = document.createElement('canvas');
        tmp.width = w; tmp.height = h;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(img, 0, 0);
        const px = tctx.getImageData(0, 0, w, h).data;
        let minY = h, maxY = 0;
        for (let y = 0; y < h; y += 2) {
          for (let x = 0; x < w; x += 4) {
            const i = (y * w + x) * 4;
            if (px[i] < 250 || px[i+1] < 250 || px[i+2] < 250) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              break;
            }
          }
        }
        if (minY >= maxY) { minY = 0; maxY = h; }
        const pad = 28;
        const cropY = Math.max(0, minY - pad);
        const cropH = Math.min(h - cropY, (maxY - minY) + pad * 2);

        const headerH = 110;
        const footerH = 126;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = headerH + cropH + footerH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Header
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('金属玻璃领域学者关系网络', 40, 50);

        const scaleTxt = topN >= 99999 ? '全部' : topN;
        const layoutTxt = currentLayout === 'force' ? 'Force' : 'Circle';
        const edgeTxt = edgeMode === 'fc' ? '仅一作-通讯' : '全部合作';
        const statsTxt = document.getElementById('statsInfo').textContent;
        ctx.fillStyle = '#475569';
        ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText('节点规模: ' + scaleTxt + '  |  布局: ' + layoutTxt + '  |  关系: ' + edgeTxt + '  |  ' + statsTxt, 40, 88);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(30, headerH - 4); ctx.lineTo(w - 30, headerH - 4); ctx.stroke();

        // Cropped main graph
        ctx.drawImage(img, 0, cropY, w, cropH, 0, headerH, w, cropH);

        // Footer legend
        const fy = headerH + cropH;
        ctx.beginPath(); ctx.moveTo(30, fy + 4); ctx.lineTo(w - 30, fy + 4); ctx.stroke();

        let x = 40;
        const y1 = fy + 45;
        ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
        rawData.domains.forEach(function(d) {
          ctx.fillStyle = d.color;
          ctx.beginPath(); ctx.arc(x + 9, y1 - 7, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.fillText(d.label, x + 26, y1);
          x += ctx.measureText(d.label).width + 52;
        });

        // Row 2: Icons & Edges
        let x2 = 40;
        const y2 = fy + 95;
        // Dark grey person dot
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#334155'; ctx.fillText('深灰实心人形 = 通讯/核心学者', x2 + 24, y2);
        x2 += 310;

        // Light grey outline
        ctx.fillStyle = '#f1f5f9'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('浅灰描边人形 = 一作/外围学者', x2 + 24, y2);
        x2 += 310;

        // Amber cross-domain
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x2 + 9, y2 - 7, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('黄环 = 跨领域学者', x2 + 24, y2);
        x2 += 220;

        // Solid & dashed lines
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.fillStyle = '#334155'; ctx.fillText('实线 = 一作→通讯', x2 + 38, y2);
        x2 += 210;

        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(x2, y2 - 7); ctx.lineTo(x2 + 30, y2 - 7); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#334155'; ctx.fillText('虚线 = 一般合作', x2 + 38, y2);

        const curCount = (myChart.getOption().series[0].data || []).length;
        const lTag = currentLayout === 'force' ? 'Force' : 'Circle';
        const eTag = edgeMode === 'fc' ? 'first-corr' : 'all';
        const now = new Date();
        const pad2 = function(n) { return String(n).padStart(2, '0'); };
        const ts = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '_' + pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
        const a = document.createElement('a');
        a.download = 'metallic_glass_' + lTag + '_' + curCount + 'nodes_' + eTag + '_' + ts + '.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      };
      img.src = chartDataUrl;
    }

    applyFilters();
    window.addEventListener('resize', function() { myChart.resize(); });
  </script>
</body>
</html>
"@

$htmlPath = Join-Path $OutDir "metallic_glass_final_network.html"
$html | Set-Content -Path $htmlPath -Encoding UTF8
Write-Output "Generated final HTML: $htmlPath ($($nodesSorted.Count) total nodes, $($csvOut.Count) CSV rows)"
