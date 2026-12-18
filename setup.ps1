<#
.SYNOPSIS
  NeuroRecruit — автоматическая установка и запуск (Windows).

.DESCRIPTION
  Скрипт сам:
    1) создаст Python venv и поставит зависимости (sentence-transformers, FastAPI и др.)
    2) поставит npm-зависимости фронта
    3) создаст .env из .env.example (если его нет)
    4) заполнит БД через seed_big.py (если БД пустая)
    5) запустит backend (порт 8000) и frontend (порт 5173) в двух новых окнах

.NOTES
  Запускать из корня проекта: powershell -ExecutionPolicy Bypass -File setup.ps1
  Требования:
    - Python 3.9+ (https://python.org)
    - Node.js 18+ (https://nodejs.org)
#>

$ErrorActionPreference = 'Stop'

function Write-Step($msg) {
    Write-Host ""
    Write-Host "==> $msg" -ForegroundColor Cyan
}

function Test-Command($cmd) {
    try { Get-Command $cmd -ErrorAction Stop | Out-Null; return $true }
    catch { return $false }
}

$ROOT = $PSScriptRoot
if (-not $ROOT) { $ROOT = (Get-Location).Path }
$BACKEND = Join-Path $ROOT 'backend'
$FRONTEND = Join-Path $ROOT 'frontend'

Write-Host ""
Write-Host "╔══════════════════════════════════════════════╗" -ForegroundColor Magenta
Write-Host "║      NeuroRecruit — Auto Setup (Windows)     ║" -ForegroundColor Magenta
Write-Host "╚══════════════════════════════════════════════╝" -ForegroundColor Magenta

# --- 0. Prerequisites check ----------------------------------------------
Write-Step "Проверка зависимостей"
if (-not (Test-Command python)) {
    Write-Host "❌ Python не найден. Установи Python 3.9+ с https://python.org и перезапусти скрипт." -ForegroundColor Red
    exit 1
}
if (-not (Test-Command node)) {
    Write-Host "❌ Node.js не найден. Установи Node 18+ с https://nodejs.org и перезапусти скрипт." -ForegroundColor Red
    exit 1
}
$pyVersion = (python --version 2>&1).Trim()
$nodeVersion = (node --version 2>&1).Trim()
Write-Host "  ✓ $pyVersion"
Write-Host "  ✓ Node $nodeVersion"

# --- 1. Backend setup ----------------------------------------------------
Write-Step "Backend: создаём виртуальное окружение и ставим зависимости"
Set-Location $BACKEND

if (-not (Test-Path 'venv')) {
    Write-Host "  Создаю venv... (~30 секунд)"
    python -m venv venv
} else {
    Write-Host "  venv уже существует, пропускаю создание."
}

$pyVenv = Join-Path $BACKEND 'venv\Scripts\python.exe'
& $pyVenv -m pip install --upgrade pip --quiet 2>&1 | Out-Null

Write-Host "  Ставлю Python-пакеты (это займёт 3-7 минут на первой установке)..."
& $pyVenv -m pip install -r requirements.txt --quiet
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Ошибка установки Python-пакетов. Проверь requirements.txt и сеть." -ForegroundColor Red
    exit 1
}
Write-Host "  ✓ Backend готов" -ForegroundColor Green

# --- 2. (.env not needed — built-in OpenAI key works out of the box) -----

# --- 3. Seed DB ----------------------------------------------------------
Write-Step "Backend: заполнение тестовой БД (seed_big.py)"
$dbFile = Join-Path $BACKEND 'neurorecruit.db'
if (-not (Test-Path $dbFile)) {
    Write-Host "  Заполняю БД (~30 секунд, грузится модель эмбеддингов)..."
    & $pyVenv seed_big.py
    if ($LASTEXITCODE -ne 0) {
        Write-Host "⚠ Seed завершился с ошибкой. БД может быть пуста." -ForegroundColor Yellow
    } else {
        Write-Host "  ✓ БД заполнена: 3 рекрутера, 22 вакансии, 31 соискатель, ~96 заявок" -ForegroundColor Green
    }
} else {
    Write-Host "  БД уже существует. Чтобы пересоздать — удали backend\neurorecruit.db и запусти setup снова."
}

# --- 4. Frontend setup ---------------------------------------------------
Write-Step "Frontend: npm install"
Set-Location $FRONTEND
if (-not (Test-Path 'node_modules')) {
    Write-Host "  Ставлю npm-пакеты (~1-2 минуты)..."
    npm install --silent
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ npm install упал." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "  node_modules уже на месте, пропускаю."
}
Write-Host "  ✓ Frontend готов" -ForegroundColor Green

# --- 5. Launch -----------------------------------------------------------
Set-Location $ROOT
Write-Step "Запуск backend и frontend в новых окнах"

# Backend
$backendCmd = "cd /d `"$BACKEND`" && `"$pyVenv`" -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
Start-Process cmd.exe -ArgumentList "/k", $backendCmd -WindowStyle Normal

Start-Sleep -Seconds 2

# Frontend
$frontendCmd = "cd /d `"$FRONTEND`" && npm run dev"
Start-Process cmd.exe -ArgumentList "/k", $frontendCmd -WindowStyle Normal

Write-Host ""
Write-Host "╔══════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║              ✓ ВСЁ ЗАПУЩЕНО                  ║" -ForegroundColor Green
Write-Host "╚══════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""
Write-Host "  Backend:  http://localhost:8000" -ForegroundColor White
Write-Host "  Frontend: http://localhost:5173" -ForegroundColor White
Write-Host ""
Write-Host "  Открой http://localhost:5173 в браузере" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Аккаунты для входа (все пароли test1234):" -ForegroundColor White
Write-Host "    Рекрутер:   recruiter@acme.com" -ForegroundColor Gray
Write-Host "    Соискатель: anna.strong@example.com" -ForegroundColor Gray
Write-Host ""
Write-Host "  Подожди ~30 секунд после запуска — backend грузит AI-модель." -ForegroundColor Yellow
Write-Host "  Чтобы остановить — закрой два открывшихся окна терминала." -ForegroundColor Yellow
Write-Host ""

Start-Sleep -Seconds 5

# Try opening browser
try { Start-Process "http://localhost:5173" } catch {}
