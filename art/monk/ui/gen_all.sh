#!/usr/bin/env bash
# Generates every UI icon whose image is missing, one after the other (text-to-image).
cd "$(dirname "$0")"
# jade, copper, lock and settings are drawn in code: python vector_icons.py
for p in shop codex patrol tasks chest daily tab_train achieve; do
  [ -f "$p.jpg" ] && continue
  MISTRAL_KEY=${MISTRAL_KEY:-F} bash ../../../tools/generate_image.sh "$p.jpg" "$p.txt" || echo "FAILED $p"
done
