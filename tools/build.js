import { cpSync, mkdirSync, rmSync } from 'node:fs'
rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
for (const file of [
  'index.html',
  'src',
  'public',
  'sw.js',
  'manifest.webmanifest',
  'style.css',
])
  cpSync(file, 'dist/' + file, { recursive: true })
