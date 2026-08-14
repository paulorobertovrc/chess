import { describe, it, expect } from 'vitest'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url))

/**
 * `src/rules/` e `src/director/` são a camada de domínio: nunca podem
 * importar `three`, senão a Fase 1/2 herda uma dependência de cena que
 * não deveriam ter. Esta é a trava barata que sustenta essa fronteira.
 */
const GUARDED_DIRS = ['rules', 'director']

const THREE_IMPORT_RE = /from\s+['"]three(\/[^'"]*)?['"]/

function listFilesRecursively(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...listFilesRecursively(full))
    } else if (entry.isFile() && /\.tsx?$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

describe('fronteira arquitetural', () => {
  for (const dirName of GUARDED_DIRS) {
    it(`src/${dirName}/ nunca importa 'three'`, () => {
      const dir = path.join(TESTS_DIR, '..', 'src', dirName)
      if (!fs.existsSync(dir)) {
        // Diretório ainda não existe (ex.: src/director/ só chega na Fase 2).
        return
      }
      const offenders = listFilesRecursively(dir).filter((file) => {
        const content = fs.readFileSync(file, 'utf8')
        return THREE_IMPORT_RE.test(content)
      })
      expect(offenders, `arquivos importando 'three' em src/${dirName}/`).toEqual([])
    })
  }
})
