# Local web server for previewing the portfolio (the 3D showroom needs http://, not file://).
# Usage: double-click "Open Showroom.bat" in the project folder, or run:
#   powershell -ExecutionPolicy Bypass -File tools\serve.ps1
param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot),
  [int]$Port = 8765,
  [switch]$Open
)

$Root = (Resolve-Path $Root).Path
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'; '.json' = 'application/json'; '.svg' = 'image/svg+xml'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.ico' = 'image/x-icon'
  '.pdf' = 'application/pdf'; '.gltf' = 'model/gltf+json'; '.glb' = 'model/gltf-binary'; '.bin' = 'application/octet-stream'
  '.hdr' = 'application/octet-stream'; '.woff2' = 'font/woff2'; '.txt' = 'text/plain; charset=utf-8'
}

# Find a free port (8765, 8766, ...)
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  try {
    $l = New-Object System.Net.HttpListener
    $l.Prefixes.Add("http://localhost:$p/")
    $l.Start()
    $listener = $l; $Port = $p; break
  } catch { }
}
if (-not $listener) { Write-Host "Could not find a free port." -ForegroundColor Red; exit 1 }

$url = "http://localhost:$Port/"
Write-Host ""
Write-Host "  Portfolio running at $url" -ForegroundColor Green
Write-Host "  Serving: $Root"
Write-Host "  Keep this window open while you browse. Close it (or press Ctrl+C) to stop."
Write-Host ""
if ($Open) { Start-Process $url }

while ($listener.IsListening) {
  try {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($rel -eq '' -or $rel.EndsWith('/')) { $rel += 'index.html' }
    $full = [IO.Path]::GetFullPath((Join-Path $Root $rel))
    if (-not $full.StartsWith($Root, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $full -PathType Leaf)) {
      $res.StatusCode = 404
    } else {
      $ext = [IO.Path]::GetExtension($full).ToLower()
      if ($types.ContainsKey($ext)) { $res.ContentType = $types[$ext] }
      $res.AddHeader('Cache-Control', 'no-cache')
      $bytes = [IO.File]::ReadAllBytes($full)
      if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
    }
    $res.Close()
  } catch {
    try { $ctx.Response.Close() } catch { }
  }
}
