#!/usr/bin/env node
/**
 * Detects whether a DSH build ships its own Russian catalog.
 *
 * Since 0.2.2 DSH localizes itself, and from 0.3.0 the native catalog covers the
 * new packages too. When it is present, runs of string delta for that build are
 * informational: our dictionary is only used on builds without native Russian,
 * and chasing the delta would mean translating strings the product already has
 * (and redoing it on every alpha).
 *
 * Usage:
 *   node tools/lib/native-ru.mjs <packages-dir>
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * True when the package tree carries a native Russian catalog.
 * @param packagesDir - directory with extracted or installed `@deepseek-ai` packages.
 * @returns whether native Russian is shipped by the build.
 */
export function hasNativeRussian(packagesDir) {
  if (typeof packagesDir !== 'string' || !existsSync(packagesDir)) return false
  let entries
  try {
    entries = readdirSync(packagesDir, { withFileTypes: true })
  } catch {
    return false
  }
  let checked = 0
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const root = join(packagesDir, entry.name)
    // Ядро локали всегда несёт каталог языка; он же есть у любого ui-пакета.
    const localeFile = join(root, 'locale', 'ru.json')
    if (existsSync(localeFile)) {
      try {
        const parsed = JSON.parse(readFileSync(localeFile, 'utf8'))
        if (parsed !== null && typeof parsed === 'object' && Object.keys(parsed).length > 0) return true
      } catch {
        // повреждённый файл не доказательство
      }
    }
    const client = join(root, 'lib', 'client.js')
    if (existsSync(client)) {
      try {
        // Минифицированные словари объявлены как `const ru={` или `const ru = {`.
        if (/(?:const|var|let)\s+ru\s*=\s*\{/u.test(readFileSync(client, 'utf8'))) return true
      } catch {
        // нечитаемый бандл пропускаем
      }
    }
    checked += 1
    if (checked >= 200) break
  }
  return false
}

// CLI: печатает вердикт, чтобы им мог пользоваться workflow на bash.
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2]
  if (dir === undefined) {
    console.error('укажите каталог пакетов: node tools/lib/native-ru.mjs <packages-dir>')
    process.exit(2)
  }
  process.exit(hasNativeRussian(dir) ? 0 : 1)
}
