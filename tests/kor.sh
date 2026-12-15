#!/bin/bash
# Kör Väderkolls tester med påhittad väderdata. Kräver Node, Python och Playwright med Chromium.
# Användning: bash tests/kor.sh   (skriver "ALLA TESTER OK" eller vad som är fel)
cd "$(dirname "$0")/.."
if [ ! -f tests/.leaflet/package/dist/leaflet.js ]; then
  mkdir -p tests/.leaflet && (cd tests/.leaflet && npm pack leaflet@1.9.4 --silent >/dev/null && tar xzf leaflet-1.9.4.tgz)
fi
python3 -m http.server 8765 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 1
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
STATUS=0
for t in svep felfall funktioner kanter; do node "tests/$t.js" 2>/dev/null | grep -E "^(OK|FEL|- )" || STATUS=1; [ "${PIPESTATUS[0]}" = "0" ] || STATUS=1; done
[ $STATUS = 0 ] && echo "ALLA TESTER OK" || echo "NÅGOT TEST MISSLYCKADES"
exit $STATUS
