#!/usr/bin/env bash
# OutbackServers app starter — restarts automatically if the server exits.
cd "$(dirname "$0")"
while true; do
  if [ -f .next/BUILD_ID ]; then
    echo "Starting production server…"
    npm start
  else
    echo "No production build found — starting dev server…"
    npm run dev
  fi
  echo "Server stopped — restarting in 5s…"
  sleep 5
done
