#!/usr/bin/env bash
# NeuroRecruit — автоматическая установка и запуск (Linux/Mac).
# Запуск: bash setup.sh

set -e

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"

cyan() { printf '\033[36m%s\033[0m\n' "$1"; }
green() { printf '\033[32m%s\033[0m\n' "$1"; }
yellow() { printf '\033[33m%s\033[0m\n' "$1"; }
red() { printf '\033[31m%s\033[0m\n' "$1"; }

step() { echo ""; cyan "==> $1"; }

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║   NeuroRecruit — Auto Setup (Linux/Mac)      ║"
echo "╚══════════════════════════════════════════════╝"

# --- Prerequisites ---
step "Проверка зависимостей"
if ! command -v python3 >/dev/null 2>&1; then
    red "❌ python3 не найден. Установи Python 3.9+ и перезапусти."
    exit 1
fi
if ! command -v node >/dev/null 2>&1; then
    red "❌ Node.js не найден. Установи Node 18+ и перезапусти."
    exit 1
fi
echo "  ✓ $(python3 --version 2>&1)"
echo "  ✓ Node $(node --version 2>&1)"

# --- Backend setup ---
step "Backend: venv + зависимости"
cd "$BACKEND"

if [ ! -d "venv" ]; then
    echo "  Создаю venv..."
    python3 -m venv venv
else
    echo "  venv уже есть."
fi

PYVENV="$BACKEND/venv/bin/python"
"$PYVENV" -m pip install --upgrade pip --quiet

echo "  Ставлю Python-пакеты (3-7 минут первый раз)..."
"$PYVENV" -m pip install -r requirements.txt --quiet
green "  ✓ Backend готов"

# --- (.env not needed — built-in OpenAI key works out of the box) ---

# --- Seed ---
step "Backend: seed БД"
if [ ! -f "neurorecruit.db" ]; then
    echo "  Заполняю БД (~30 секунд)..."
    "$PYVENV" seed_big.py || yellow "  ⚠ Seed упал, БД может быть пуста"
    green "  ✓ БД заполнена"
else
    echo "  БД уже есть. Чтобы пересоздать — удали backend/neurorecruit.db"
fi

# --- Frontend ---
step "Frontend: npm install"
cd "$FRONTEND"
if [ ! -d "node_modules" ]; then
    npm install --silent
else
    echo "  node_modules уже на месте."
fi
green "  ✓ Frontend готов"

# --- Launch ---
cd "$ROOT"
step "Запуск backend (8000) и frontend (5173)"

# Linux: предпочитаем gnome-terminal, иначе xterm, иначе фон.
# Mac: открываем новые окна Terminal через osascript.

launch_in_new_terminal() {
    local title="$1"
    local cmd="$2"

    if [[ "$OSTYPE" == "darwin"* ]]; then
        osascript -e "tell application \"Terminal\" to do script \"$cmd\""
    elif command -v gnome-terminal >/dev/null 2>&1; then
        gnome-terminal --title="$title" -- bash -c "$cmd; exec bash"
    elif command -v xterm >/dev/null 2>&1; then
        xterm -T "$title" -e bash -c "$cmd; exec bash" &
    else
        echo "  (нет терминала — запускаю в фоне, логи в /tmp/$title.log)"
        nohup bash -c "$cmd" > "/tmp/$title.log" 2>&1 &
    fi
}

launch_in_new_terminal "neurorecruit-backend" "cd '$BACKEND' && '$PYVENV' -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
sleep 2
launch_in_new_terminal "neurorecruit-frontend" "cd '$FRONTEND' && npm run dev"

echo ""
green "╔══════════════════════════════════════════════╗"
green "║              ✓ ВСЁ ЗАПУЩЕНО                  ║"
green "╚══════════════════════════════════════════════╝"
echo ""
echo "  Backend:  http://localhost:8000"
echo "  Frontend: http://localhost:5173"
echo ""
cyan "  Открой http://localhost:5173"
echo ""
echo "  Аккаунты (пароль test1234):"
echo "    Рекрутер:   recruiter@acme.com"
echo "    Соискатель: anna.strong@example.com"
echo ""
yellow "  Подожди ~30 секунд — backend грузит AI-модель."
echo ""

sleep 5
# Try to open browser
if command -v xdg-open >/dev/null 2>&1; then xdg-open "http://localhost:5173" >/dev/null 2>&1 || true; fi
if [[ "$OSTYPE" == "darwin"* ]]; then open "http://localhost:5173" || true; fi
