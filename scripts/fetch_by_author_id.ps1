$ErrorActionPreference = "Stop"
$OutDir = Split-Path -Parent $MyInvocation.MyCommand.Path

$scholars = @(
    @{ search = "Weihua+Wang";     canon = "W. H. Wang (汪卫华)";  kw = "metallic+glass" },
    @{ search = "Haiyang+Bai";     canon = "H. Y. Bai (白海洋)";   kw = "metallic+glass" },
    @{ search = "Yuanchao+Hu";     canon = "Yuanchao Hu (胡远超)"; kw = "glass" },
    @{ search = "Haibin+Yu";       canon = "H. B. Yu (于海滨)";    kw = "metallic+glass" },
    @{ search = "Zhaoping+Lu";     canon = "Z. P. Lu (吕昭平)";    kw = "metallic+glass" },
    @{ search = "Tao+Zhang";       canon = "Tao Zhang (张涛)";     kw = "metallic+glass" },
    @{ search = "William+L+Johnson"; canon = "W. L. Johnson";      kw = "metallic+glass" },
    @{ search = "Alan+Lindsay+Greer"; canon = "A. L. Greer";       kw = "metallic+glass" },
    @{ search = "Ralf+Busch";      canon = "R. Busch";             kw = "metallic+glass" },
    @{ search = "Mark+D+Ediger";   canon = "M. D. Ediger";         kw = "glass" },
    @{ search = "Logan+Ward";      canon = "Logan Ward";           kw = "glass" },
    @{ search = "Rampi+Ramprasad"; canon = "Rampi Ramprasad";      kw = "glass" },
    @{ search = "Ankit+Agrawal";   canon = "Ankit Agrawal";        kw = "glass" },
    @{ search = "John+C+Mauro";    canon = "J. C. Mauro";          kw = "glass" }
)

function Get-CanonicalName($name) {
    if ($name -match "^(W\.?\s*H\.?\s*Wang|Wei\s*Hua\s*Wang|Weihua\s*Wang)$") { return "W. H. Wang (汪卫华)" }
    if ($name -match "^(H\.?\s*Y\.?\s*Bai|Hai\s*Yang\s*Bai|Haiyang\s*Bai)$") { return "H. Y. Bai (白海洋)" }
    if ($name -match "^(Y\.?\s*C\.?\s*Hu|Yuan\s*Chao\s*Hu|Yuanchao\s*Hu)$") { return "Yuanchao Hu (胡远超)" }
    if ($name -match "^(H\.?\s*B\.?\s*Yu|Hai\s*Bin\s*Yu|Haibin\s*Yu)$") { return "H. B. Yu (于海滨)" }
    if ($name -match "^(Z\.?\s*P\.?\s*Lu|Zhao\s*Ping\s*Lu|Zhaoping\s*Lu)$") { return "Z. P. Lu (吕昭平)" }
    if ($name -match "^(T\.?\s*Zhang|Tao\s*Zhang)$") { return "Tao Zhang (张涛)" }
    if ($name -match "^(W\.?\s*L\.?\s*Johnson|William\s*L\.?\s*Johnson)$") { return "W. L. Johnson" }
    if ($name -match "^(A\.?\s*L\.?\s*Greer|Alan\s*Lindsay\s*Greer)$") { return "A. L. Greer" }
    if ($name -match "^(R\.?\s*Busch|Ralf\s*Busch)$") { return "R. Busch" }
    if ($name -match "^(M\.?\s*D\.?\s*Ediger|Mark\s*D\.?\s*Ediger)$") { return "M. D. Ediger" }
    if ($name -match "^(J\.?\s*C\.?\s*Mauro|John\s*C\.?\s*Mauro)$") { return "J. C. Mauro" }
    if ($name -match "^(A\.?\s*Inoue|Akihisa\s*Inoue)$") { return "Akihisa Inoue" }
    if ($name -match "^(E\.?\s*Ma|Evan\s*Ma)$") { return "Evan Ma (马恩)" }
    return $name
}

$instNoiseRegex = "U\.S\. Geological Survey|University|Institute|Laboratory|Academy|Department|Center|Centre|Consortium|Committee"

$existingJson = Get-Content -Path (Join-Path $OutDir "network_4000.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$nodesMap = @{}
foreach ($n in $existingJson.nodes) {
    if ($n.name -match $instNoiseRegex) { continue }
    $cn = Get-CanonicalName $n.name
    if (-not $nodesMap.ContainsKey($cn)) {
        $nodesMap[$cn] = @{ id = $cn; name = $cn; inst = $n.inst; papers = 0; firstCount = 0; corrCount = 0; minYear = 9999; maxYear = 0 }
    }
    $nodesMap[$cn].papers += $n.papers
    $nodesMap[$cn].firstCount += $n.firstCount
    $nodesMap[$cn].corrCount += $n.corrCount
    if ($n.minYear -lt $nodesMap[$cn].minYear) { $nodesMap[$cn].minYear = $n.minYear }
    if ($n.maxYear -gt $nodesMap[$cn].maxYear) { $nodesMap[$cn].maxYear = $n.maxYear }
}

$fcPapers = @{}
foreach ($e in $existingJson.fcEdges) {
    $s = Get-CanonicalName $e.s; $t = Get-CanonicalName $e.t
    if ($s -match $instNoiseRegex -or $t -match $instNoiseRegex -or $s -eq $t) { continue }
    $ek = "$s|$t"
    $fcPapers[$ek] = @{ s = $s; t = $t; titles = [System.Collections.Generic.HashSet[string]]::new(); y1 = $e.y1; y2 = $e.y2; p = [System.Collections.ArrayList]@($e.p) }
    foreach ($pt in $e.p) { [void]$fcPapers[$ek].titles.Add($pt) }
}
$coEdges = @{}
foreach ($e in $existingJson.coEdges) {
    $s = Get-CanonicalName $e.s; $t = Get-CanonicalName $e.t
    if ($s -match $instNoiseRegex -or $t -match $instNoiseRegex -or $s -eq $t) { continue }
    $ek = if ($s -lt $t) { "$s|$t" } else { "$t|$s" }
    $coEdges[$ek] = @{ s = $s; t = $t; w = $e.w; y1 = $e.y1; y2 = $e.y2; p = [System.Collections.ArrayList]@($e.p) }
}

$csvRows = [System.Collections.ArrayList]@()
$seenCsv = @{}
$oldCsv = Import-Csv -Path (Join-Path $OutDir "metallic_glass_4000_network.csv") -Encoding UTF8
foreach ($r in $oldCsv) {
    $k = "$($r.title)|$($r.first_author)|$($r.corresponding_author)"
    $seenCsv[$k] = $true
    [void]$csvRows.Add($r)
}

foreach ($s in $scholars) {
    $aUrl = "https://api.openalex.org/authors?search=$($s.search)&sort=cited_by_count:desc&per_page=3&select=id,display_name"
    $aResp = (curl.exe -s $aUrl) | ConvertFrom-Json
    if (-not $aResp.results -or $aResp.results.Count -eq 0) { continue }
    $aid = ($aResp.results[0].id -split "/")[-1]

    $wUrl = "https://api.openalex.org/works?filter=author.id:$aid&search=$($s.kw)&per_page=60&sort=cited_by_count:desc&select=id,title,publication_year,doi,authorships"
    $wResp = (curl.exe -s $wUrl) | ConvertFrom-Json
    $cnt = if ($wResp.results) { $wResp.results.Count } else { 0 }
    Write-Output "$($s.canon) ($aid): fetched $cnt works"
    if (-not $wResp.results) { continue }

    foreach ($w in $wResp.results) {
        $title = if ($w.title) { $w.title } else { "Untitled" }
        $yr = if ($w.publication_year) { [int]$w.publication_year } else { 2020 }
        $doi = $w.doi
        $auths = $w.authorships
        if (-not $auths -or $auths.Count -eq 0) { continue }

        $firstAuthors = @($auths | Where-Object { $_.author_position -eq "first" })
        $corrAuthors = @($auths | Where-Object { $_.is_corresponding -eq $true })
        if ($corrAuthors.Count -eq 0) { $corrAuthors = @($auths[-1]) }

        foreach ($a in ($auths | Select-Object -First 6)) {
            $rawName = if ($a.author.display_name) { $a.author.display_name } else { continue }
            if ($rawName -match $instNoiseRegex) { continue }
            $cn = Get-CanonicalName $rawName
            $ainst = if ($a.institutions -and $a.institutions.Count -gt 0) { $a.institutions[0].display_name } else { "" }
            if (-not $nodesMap.ContainsKey($cn)) {
                $nodesMap[$cn] = @{ id = $cn; name = $cn; inst = $ainst; papers = 0; firstCount = 0; corrCount = 0; minYear = 9999; maxYear = 0 }
            }
            $nodesMap[$cn].papers += 1
            if ($yr -lt $nodesMap[$cn].minYear) { $nodesMap[$cn].minYear = $yr }
            if ($yr -gt $nodesMap[$cn].maxYear) { $nodesMap[$cn].maxYear = $yr }
        }

        foreach ($fa in $firstAuthors) {
            $faName = Get-CanonicalName $fa.author.display_name
            if ($faName -match $instNoiseRegex) { continue }
            if ($nodesMap.ContainsKey($faName)) { $nodesMap[$faName].firstCount += 1 }
            foreach ($ca in $corrAuthors) {
                $caName = Get-CanonicalName $ca.author.display_name
                if ($caName -match $instNoiseRegex) { continue }
                if ($nodesMap.ContainsKey($caName)) { $nodesMap[$caName].corrCount += 1 }

                $kCsv = "$title|$faName|$caName"
                if (-not $seenCsv.ContainsKey($kCsv)) {
                    $seenCsv[$kCsv] = $true
                    [void]$csvRows.Add([PSCustomObject]@{
                        title = $title; year = $yr; doi = $doi; camps = "targeted";
                        first_author = $faName; corresponding_author = $caName; corr_source = "OpenAlex"
                    })
                }
                if ($faName -ne $caName) {
                    $ek = "$faName|$caName"
                    if (-not $fcPapers.ContainsKey($ek)) {
                        $fcPapers[$ek] = @{ s = $faName; t = $caName; titles = [System.Collections.Generic.HashSet[string]]::new(); y1 = 9999; y2 = 0; p = [System.Collections.ArrayList]@() }
                    }
                    if ($fcPapers[$ek].titles.Add($title)) {
                        if ($yr -lt $fcPapers[$ek].y1) { $fcPapers[$ek].y1 = $yr }
                        if ($yr -gt $fcPapers[$ek].y2) { $fcPapers[$ek].y2 = $yr }
                        if ($fcPapers[$ek].p.Count -lt 5) { [void]$fcPapers[$ek].p.Add("[$yr] $title") }
                    }
                }
            }
        }

        $coAuths = @($auths | Select-Object -First 5)
        for ($i = 0; $i -lt $coAuths.Count; $i++) {
            for ($j = $i + 1; $j -lt $coAuths.Count; $j++) {
                $n1 = Get-CanonicalName $coAuths[$i].author.display_name
                $n2 = Get-CanonicalName $coAuths[$j].author.display_name
                if ($n1 -eq $n2 -or $n1 -match $instNoiseRegex -or $n2 -match $instNoiseRegex) { continue }
                $ek = if ($n1 -lt $n2) { "$n1|$n2" } else { "$n2|$n1" }
                if (-not $coEdges.ContainsKey($ek)) {
                    $coEdges[$ek] = @{ s = $n1; t = $n2; w = 0; y1 = $yr; y2 = $yr; p = [System.Collections.ArrayList]@() }
                }
                $coEdges[$ek].w += 1
            }
        }
    }
    Start-Sleep -Milliseconds 120
}

$csvRows | Export-Csv -Path (Join-Path $OutDir "metallic_glass_4000_network.csv") -NoTypeInformation -Encoding UTF8

$nodesOut = foreach ($n in $nodesMap.Values) {
    $role = if ($n.firstCount -gt 0 -and $n.corrCount -gt 0) { "both" } elseif ($n.corrCount -gt 0) { "corr" } else { "first" }
    [PSCustomObject]@{
        id = $n.id; name = $n.name; inst = $n.inst; papers = $n.papers;
        firstCount = $n.firstCount; corrCount = $n.corrCount; role = $role;
        minYear = $n.minYear; maxYear = $n.maxYear
    }
}
$fcOut = foreach ($e in $fcPapers.Values) {
    [PSCustomObject]@{ s = $e.s; t = $e.t; tp = "fc"; w = $e.titles.Count; y1 = $e.y1; y2 = $e.y2; p = @($e.p) }
}
$coOut = foreach ($e in $coEdges.Values) {
    [PSCustomObject]@{ s = $e.s; t = $e.t; tp = "co"; w = $e.w; y1 = $e.y1; y2 = $e.y2; p = @($e.p) }
}

([PSCustomObject]@{ nodes = @($nodesOut); fcEdges = @($fcOut); coEdges = @($coOut) }) | ConvertTo-Json -Depth 5 -Compress | Set-Content -Path (Join-Path $OutDir "network_4000.json") -Encoding UTF8
Write-Output "Updated: $($nodesOut.Count) nodes, $($fcOut.Count) fcEdges, $($coOut.Count) coEdges, $($csvRows.Count) CSV rows"
