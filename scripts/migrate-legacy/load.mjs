// Loads a legacy study site's content (src/content/index.js) by bundling it with esbuild and importing it in Node.
// JSX is evaluated to React element trees, which convert.mjs then walks. Nothing in the legacy repo is modified.
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function loadLegacySite(siteDir) {
  const entry = resolve(siteDir, 'src/content/index.js')
  const out = join(mkdtempSync(join(tmpdir(), 'ulh-legacy-')), 'content.mjs')
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    loader: { '.js': 'jsx', '.jsx': 'jsx' },
    keepNames: true, // component names survive bundling so the converter can recognise them
    write: false,
    logLevel: 'silent',
    nodePaths: [resolve(siteDir, 'node_modules')],
  })
  writeFileSync(out, result.outputFiles[0].text)
  const mod = await import(pathToFileURL(out).href)
  // comparisons.js and coverage.js are separate modules in every site.
  const extra = {}
  for (const name of ['comparisons', 'coverage']) {
    const r = await build({ entryPoints: [resolve(siteDir, `src/content/${name}.js`)], bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', loader: { '.js': 'jsx' }, keepNames: true, write: false, logLevel: 'silent', nodePaths: [resolve(siteDir, 'node_modules')] })
    const f = join(mkdtempSync(join(tmpdir(), 'ulh-legacy-')), `${name}.mjs`)
    writeFileSync(f, r.outputFiles[0].text)
    extra[name] = (await import(pathToFileURL(f).href)).default
  }
  return { ...mod, ...extra }
}

/** Raw question arrays exactly as written (before the legacy site's runtime shuffling / normalising). */
export async function loadLegacyQuestions(siteDir) {
  const contents = [1, 2, 3, 4, 5].map((n) => `export { default as q${n} } from './questions/q${n}.js'`).join('\n')
  const r = await build({
    stdin: { contents, resolveDir: resolve(siteDir, 'src/content'), loader: 'js' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    loader: { '.js': 'jsx' },
    write: false,
    logLevel: 'silent',
    nodePaths: [resolve(siteDir, 'node_modules')],
  })
  const f = join(mkdtempSync(join(tmpdir(), 'ulh-legacy-')), 'questions.mjs')
  writeFileSync(f, r.outputFiles[0].text)
  const m = await import(pathToFileURL(f).href)
  return [m.q1, m.q2, m.q3, m.q4, m.q5]
}
