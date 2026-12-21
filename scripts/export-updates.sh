#!/bin/sh
# Export the three updates for Android into dist/U1, dist/U2, dist/U3.
set -e
for u in U1 U2 U3; do
  EXPO_PUBLIC_UPDATE=$u npx expo export --platform android --output-dir "dist/$u" --clear
done
