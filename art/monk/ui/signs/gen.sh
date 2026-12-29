#!/usr/bin/env bash
# Generates every sign whose image is missing (text-to-image, tools/generate_image.sh), three at a time:
# the work is the service's, each lane starts on a key of its own (KEYS="J K H" for others). gen.sh <name>... takes only those.
cd "$(dirname "$0")"
names=("$@"); [ $# -eq 0 ] && for f in *.txt; do names+=("${f%.txt}"); done
keys=(${KEYS:-L M N})
for lane in 0 1 2; do
  (for ((i = lane; i < ${#names[@]}; i += 3)); do
    p=${names[i]}
    [ -f "$p.jpg" ] && continue
    MISTRAL_KEY=${keys[lane]} bash ../../../../tools/generate_image.sh "$p.jpg" "$p.txt" || echo "FAILED $p"
  done) &
done
wait
