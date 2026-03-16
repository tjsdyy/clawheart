#!/bin/bash
# ClawHeart CLI wrapper — run from project root
set -euo pipefail

PROJECT_DIR="/Users/mac/001.code/clawheart-v2"
cd "$PROJECT_DIR"

CMD="${1:-help}"
shift 2>/dev/null || true

case "$CMD" in
  install)
    MODE="${1:-}"
    if [ -z "$MODE" ]; then
      echo "ClawHeart Security Shield — Dual-Layer Defense for OpenClaw"
      echo ""
      echo "Usage: clawheart install <gateway|hook>"
      echo ""
      echo "  gateway  — Layer 1: HTTP-level interception (recommended)"
      echo "             Rewrites openclaw.json provider baseUrl to route"
      echo "             all LLM traffic through ClawHeart gateway (:18791)."
      echo "             Unbypassable — skills cannot circumvent."
      echo ""
      echo "  hook     — Layer 2: OpenClaw plugin with llm_input hook"
      echo "             Registers as OpenClaw plugin in openclaw.json."
      echo "             Auto-intercepts all LLM calls in-process."
      echo ""
      echo "  Both modes can be used together for maximum protection."
      exit 1
    fi

    echo "[clawheart] Installing dependencies and building all packages..."
    pnpm install && pnpm -r build

    if [ "$MODE" = "gateway" ]; then
      echo ""
      echo "[clawheart] Gateway mode installed."
      echo ""
      echo "  To activate, edit ~/.openclaw/openclaw.json:"
      echo "  Change each provider's baseUrl to route through the gateway:"
      echo ""
      echo '    "providers": {'
      echo '      "your-provider": {'
      echo '        "baseUrl": "http://localhost:18791/anthropic",'
      echo '        "api": "anthropic-messages"'
      echo '      }'
      echo '    }'
      echo ""
      echo "  Then start: clawheart start"
    elif [ "$MODE" = "hook" ]; then
      echo ""
      echo "[clawheart] Hook mode installed."
      echo ""
      echo "  Register as OpenClaw plugin in ~/.openclaw/openclaw.json:"
      echo ""
      echo '    "plugins": {'
      echo '      "load": { "paths": ["'"$PROJECT_DIR"'/packages/openclaw-plugin"] },'
      echo '      "entries": { "clawheart": { "enabled": true } }'
      echo '    }'
      echo ""
      echo "  The plugin auto-registers llm_input/llm_output hooks."
      echo "  Restart OpenClaw to activate."
    else
      echo "[clawheart] Unknown mode: $MODE (use 'gateway' or 'hook')"
      exit 1
    fi
    echo ""
    echo "[clawheart] Install complete."
    ;;
  start)
    echo "[clawheart] Starting gateway on :18791 ..."
    node packages/gateway/dist/index.js &
    echo "[clawheart] Starting dashboard on :3000 ..."
    (cd packages/dashboard && npx next dev --port 3000) &
    sleep 2
    echo "[clawheart] Services starting. Use 'clawheart status' to verify."
    ;;
  stop)
    echo "[clawheart] Stopping services ..."
    lsof -ti:18791 | xargs kill -9 2>/dev/null && echo "  Gateway stopped." || echo "  Gateway not running."
    lsof -ti:3000 | xargs kill -9 2>/dev/null && echo "  Dashboard stopped." || echo "  Dashboard not running."
    ;;
  status)
    echo "[clawheart] Service status:"
    if curl -sf http://localhost:18791/health >/dev/null 2>&1; then
      echo "  Gateway:   UP (:18791)"
    else
      echo "  Gateway:   DOWN"
    fi
    if curl -sf http://localhost:3000 >/dev/null 2>&1; then
      echo "  Dashboard: UP (:3000)"
    else
      echo "  Dashboard: DOWN"
    fi
    ;;
  scan)
    DIR="${1:-.}"
    [ -f cli/dist/index.js ] || tsc -p cli/tsconfig.json
    node cli/dist/index.js scan "$DIR"
    ;;
  guard)
    [ -f cli/dist/index.js ] || tsc -p cli/tsconfig.json
    node cli/dist/index.js guard "$@"
    ;;
  score)
    [ -f cli/dist/index.js ] || tsc -p cli/tsconfig.json
    node cli/dist/index.js security score
    ;;
  list)
    [ -f cli/dist/index.js ] || tsc -p cli/tsconfig.json
    node cli/dist/index.js list
    ;;
  *)
    echo "ClawHeart Security Shield — Dual-Layer Defense for OpenClaw"
    echo ""
    echo "Commands:"
    echo "  install <gateway|hook>  Install with selected protection mode"
    echo "  start                   Start gateway + dashboard"
    echo "  stop                    Stop running services"
    echo "  status                  Check service health"
    echo "  scan [dir]              Run threat scanner"
    echo "  guard <text>            Check text for prompt injection"
    echo "  score                   Calculate security score"
    echo "  list                    List installed packages"
    ;;
esac
