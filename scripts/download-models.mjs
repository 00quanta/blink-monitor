#!/usr/bin/env node
// Downloads the MediaPipe Face Landmarker model into public/models so the app
// serves it itself. Optional: without it the app fetches the same file from
// Google's model storage at runtime. Usage: npm run models [-- --force]
import { mkdir, writeFile, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public', 'models', 'face_landmarker.task')

const present = await stat(out).then((s) => s.size > 0, () => false)
if (present && !process.argv.includes('--force')) {
  console.log(`✓ already present: ${out}`)
  process.exit(0)
}

const res = await fetch(MODEL_URL)
if (!res.ok) {
  console.error(`✗ download failed: HTTP ${res.status}`)
  process.exit(1)
}
const buf = Buffer.from(await res.arrayBuffer())
await mkdir(dirname(out), { recursive: true })
await writeFile(out, buf)
console.log(`↓ face_landmarker.task (${(buf.length / 1024 / 1024).toFixed(1)} MB) → ${out}`)
