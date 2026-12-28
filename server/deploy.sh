#!/usr/bin/env bash
# Runs on the server as the deploy user: put the new feedback program in place, restart it, and go back if it isn't healthy.
set -euo pipefail
cd "${APP_DIR:?}/server"
PORT=3009 SERVICE=climb-lab
node --check incoming.mjs
if [ -f feedback.mjs ]; then
  if cmp -s incoming.mjs feedback.mjs && curl -fsS --max-time 5 "http://127.0.0.1:$PORT/api/health" 2>/dev/null | grep '"ready":true' >/dev/null; then echo "unchanged and healthy"; rm -f incoming.mjs; exit 0; fi
  cp -p feedback.mjs previous.mjs
fi
mv -f incoming.mjs feedback.mjs
sudo systemctl restart "$SERVICE"
body=""
for _ in $(seq 1 20); do
  body=$(curl -fsS --max-time 5 "http://127.0.0.1:$PORT/api/health" 2>/dev/null || true)
  case "$body" in *'"ready":true'*) echo "healthy: $body"; exit 0;; esac
  sleep 1
done
echo "!! not ready: ${body:-no answer}. ready:false means a setting is missing from the env file" >&2
if [ -f previous.mjs ]; then mv -f previous.mjs feedback.mjs; sudo systemctl restart "$SERVICE" || true; echo "went back to the previous version" >&2; fi
exit 1
