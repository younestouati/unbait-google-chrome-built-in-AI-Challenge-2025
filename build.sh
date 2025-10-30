#!/bin/bash
rm -r dist

# Build all configs
vite build --config vite.config.index.ts
vite build --config vite.config.background.ts
vite build --config vite.config.content.ts

# Move all built files to the root of dist
mv dist/index/* dist/
mv dist/background/* dist/
mv dist/content/* dist/

# Remove subdirectories
rm -r dist/index dist/background dist/content
