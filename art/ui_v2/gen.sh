#!/usr/bin/env bash
# usage: gen.sh <direction> <candidate letter> [parts...]
# Generates <direction>/r1/<part>_<letter>.jpg from <direction>/<part>.txt for every missing one.
cd "$(dirname "$0")"
dir="$1"; letter="$2"; shift 2
parts="${*:-panel header cards buttons tabbar topbar progress}"
mkdir -p "$dir/r1"
for p in $parts; do
  out="$dir/r1/${p}_${letter}.jpg"
  [ -f "$out" ] && continue
  bash ../../tools/generate_image.sh "$out" "$dir/$p.txt" || echo "FAILED $dir $p $letter"
done
