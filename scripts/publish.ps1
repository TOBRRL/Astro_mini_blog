param(
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   ACCIRE 博客一键同步与推送 (GitHub)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. 查找 Node.js
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
  $NodeExe = $nodeCmd.Source
} else {
  $FallbackNode = "C:\Users\accir\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
  if (Test-Path $FallbackNode) {
    $NodeExe = $FallbackNode
  } else {
    Write-Host "[错误] 未找到 node.exe，请先安装 Node.js 或检查路径。" -ForegroundColor Red
    if (-not $DryRun) { Read-Host "按回车键退出" }
    exit 1
  }
}

# 2. 自动同步远程封面（电影/书籍/音乐/游戏/器物）
Write-Host "[1/4] 正在同步新增条目的远程封面..." -ForegroundColor Yellow
if (Test-Path "scripts\sync-media-covers.mjs") {
  & $NodeExe "scripts\sync-media-covers.mjs"
  if ($LASTEXITCODE -ne 0) { throw "媒体封面同步失败" }
}
if (Test-Path "scripts\sync-goods-images.mjs") {
  & $NodeExe "scripts\sync-goods-images.mjs"
  if ($LASTEXITCODE -ne 0) { throw "器物图片同步失败" }
}

# 3. 本地构建校验（避免把写错语法的 Markdown 推上去）
Write-Host ""
Write-Host "[2/4] 正在本地构建校验 (astro build)..." -ForegroundColor Yellow
& $NodeExe "node_modules\astro\bin\astro.mjs" build
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "[错误] 构建失败，已中止推送！请根据上面的报错检查刚改过的文件。" -ForegroundColor Red
  if (-not $DryRun) { Read-Host "按回车键退出" }
  exit 1
}

# 4. 检查 Git 改动
Write-Host ""
Write-Host "[3/4] 检查本地改动..." -ForegroundColor Yellow
$changes = git status --short
if (-not $changes) {
  Write-Host "没有检测到任何新改动，无需推送。" -ForegroundColor Green
  if (-not $DryRun) { Read-Host "按回车键退出" }
  exit 0
}

Write-Host "检测到以下文件变更：" -ForegroundColor Gray
$changes | ForEach-Object { Write-Host "  $_" -ForegroundColor Gray }
Write-Host ""

if ($DryRun) {
  Write-Host "[DryRun] 校验完成，未执行提交与推送。" -ForegroundColor Green
  exit 0
}

# 5. 输入提交备注（直接回车自动生成时间戳备注）
$defaultMsg = "update: $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
$msg = Read-Host "请输入更新说明（直接按回车默认使用 '$defaultMsg'）"
if ([string]::IsNullOrWhiteSpace($msg)) {
  $msg = $defaultMsg
}

Write-Host ""
Write-Host "[4/4] 正在提交并推送到 GitHub (origin/main)..." -ForegroundColor Yellow
git add -A
git -c user.name="TOBRRL" -c user.email="accireyy@gmail.com" commit -m "$msg"
if ($LASTEXITCODE -ne 0) {
  Write-Host "[错误] git commit 失败。" -ForegroundColor Red
  Read-Host "按回车键退出"
  exit 1
}

git push origin main
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "[错误] 推送到 GitHub 失败，请检查网络连接或代理后重试。" -ForegroundColor Red
  Read-Host "按回车键退出"
  exit 1
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  推送成功！Vercel 正在自动部署上线" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Read-Host "按回车键关闭窗口"
