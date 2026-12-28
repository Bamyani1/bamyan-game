# The spare way for Windows, if it refuses bamyan.exe: the same game at the same address, with what every Windows has.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = 'http://localhost:5290/'
$types = @{ html = 'text/html; charset=utf-8'; js = 'text/javascript; charset=utf-8'; css = 'text/css; charset=utf-8'; json = 'application/json'; wasm = 'application/wasm'; svg = 'image/svg+xml'; png = 'image/png'; jpg = 'image/jpeg'; webp = 'image/webp'; avif = 'image/avif'; m4a = 'audio/mp4'; glb = 'model/gltf-binary'; woff2 = 'font/woff2'; txt = 'text/plain; charset=utf-8' }
Add-Type -AssemblyName System.IO.Compression
$parts = @(Get-ChildItem (Join-Path $here 'game') -Filter 'game.*' | Sort-Object Name)
$sum = ($parts | Measure-Object Length -Sum).Sum
$one = Join-Path $here 'game.whole'
if (-not (Test-Path $one) -or (Get-Item $one).Length -ne $sum) {
  Write-Host 'Preparing the game, only this first time ...'
  $out = [IO.File]::Create($one)
  try { foreach ($p in $parts) { $in = [IO.File]::OpenRead($p.FullName); try { $in.CopyTo($out, 1MB) } finally { $in.Dispose() } } } finally { $out.Dispose() }
}
$zip = New-Object IO.Compression.ZipArchive ([IO.File]::OpenRead($one)), ([IO.Compression.ZipArchiveMode]::Read)
$files = New-Object 'Collections.Generic.Dictionary[string,object]'
foreach ($e in $zip.Entries) { $files[$e.FullName] = $e }
$web = New-Object Net.HttpListener
$web.Prefixes.Add($url)
$web.Start()
Write-Host "`nThe game is ready: $url`nKeep this window open while you play. Close it to stop."
if (-not $env:BAMYAN_QUIET) { try { Start-Process chrome $url } catch { Start-Process $url } }
while ($true) {
  $c = $web.GetContext()
  $r = $c.Response
  try {
    $name = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if (-not $name) { $name = 'index.html' }
    $e = $null
    if (-not $files.TryGetValue($name, [ref]$e)) { $r.StatusCode = 404; continue }
    $kind = $types[[IO.Path]::GetExtension($name).TrimStart('.')]
    if (-not $kind) { $kind = 'application/octet-stream' }
    $r.ContentType = $kind
    $r.AddHeader('Cache-Control', 'no-cache')
    $r.ContentLength64 = $e.Length
    if ($c.Request.HttpMethod -ne 'HEAD') { $s = $e.Open(); try { $s.CopyTo($r.OutputStream, 1MB) } finally { $s.Dispose() } }
  } catch { Write-Host $_ } finally { try { $r.Close() } catch { } }
}
