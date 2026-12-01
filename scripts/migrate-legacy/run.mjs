#!/usr/bin/env node
// Usage: node scripts/migrate-legacy/run.mjs <dir containing eco100-study, gbu100-study, acc100-study, hrm200-study>
//
// Reads the four legacy study sites (read-only) and writes content/<unit>/... JSON files plus
// content/MIGRATION_REPORT.md. Exits with an error if anything could not be converted.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { escapeInline, inlineToText } from '../../src/content/inlineParse.ts'
import { loadLegacyQuestions, loadLegacySite } from './load.mjs'
import { createConverter } from './convert.mjs'

const SITES = [
  { unit: 'eco100', dir: 'eco100-study', accent: 'indigo', periodLabel: 'Topic', order: 1 },
  { unit: 'gbu100', dir: 'gbu100-study', accent: 'teal', periodLabel: 'Topic', order: 2 },
  { unit: 'acc100', dir: 'acc100-study', accent: 'blue', periodLabel: 'Week', order: 3 },
  { unit: 'hrm200', dir: 'hrm200-study', accent: 'purple', periodLabel: 'Week', order: 4 },
]

const DESCRIPTIONS = {
  eco100: 'How people, firms and markets make choices under scarcity: supply and demand, elasticity, costs and market structures.',
  gbu100: 'Communication models, teamwork, intercultural communication, referencing, professional writing, presentations and persuasion.',
  acc100: 'The accounting equation, debits and credits, adjusting entries, completing the accounting cycle and accounting for retailers.',
  hrm200: 'What HRM is, HR planning and analytics, employment law, job analysis and design, and recruitment and selection.',
}

const legacyRoot = resolve(process.argv[2] ?? '../legacy')
const outRoot = resolve('content')
// Plain legacy strings are escaped so characters like * or ^ are shown literally. Every escaped
// string is checked to read back as exactly the original text, so nothing is lost or reformatted.
const roundTripFailures = []
const esc = (s) => {
  if (s == null) return undefined
  const plain = String(s).trim()
  const out = escapeInline(plain)
  if (inlineToText(out) !== plain) roundTripFailures.push(plain.slice(0, 80))
  return out
}
const write = (path, data) => {
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
}

function convertQuestion(unit, q, weekNumber) {
  const base = {
    key: `${unit}.${q.id}`.toLowerCase(),
    legacyId: q.id,
    week: weekNumber,
    type: q.type,
    prompt: esc(q.q),
    explanation: esc(q.explain) ?? '',
    source: q.source,
    ...(q.ref ? { sourceRef: q.ref } : {}),
    kind: q.kind,
    difficulty: 'medium',
    ...(q.flag ? { note: esc(q.flag) } : {}),
  }
  switch (q.type) {
    case 'mcq':
      return {
        ...base,
        options: q.options.map(esc),
        answer: q.answer,
        ...(q.why ? { whyWrong: q.why.map((w) => (w == null ? null : esc(w))) } : {}),
        ...(q.fixed || q.fixedOrder ? { fixedOrder: true } : {}),
      }
    case 'tf':
      return { ...base, answer: q.answer }
    case 'num':
      return { ...base, answer: q.answer, tolerance: q.tol ?? 0, ...(q.absOk ? { absOk: true } : {}), ...(q.unit ? { unit: q.unit } : {}), ...(q.steps ? { steps: q.steps.map(esc) } : {}) }
    case 'short':
      return { ...base, modelAnswer: esc(q.answer ?? q.model), ...(q.points ? { keyPoints: q.points.map(esc) } : {}) }
    default:
      throw new Error(`Unknown question type ${q.type} (${q.id})`)
  }
}

const report = []
let failed = false
rmSync(outRoot, { recursive: true, force: true })

for (const site of SITES) {
  const dir = join(legacyRoot, site.dir)
  const legacy = await loadLegacySite(dir)
  const rawQuestions = await loadLegacyQuestions(dir)
  const c = createConverter(site.unit)
  const unitDir = join(outRoot, site.unit)
  const counts = { weeks: 0, lessons: 0, questions: 0, glossary: 0, flashcards: 0, formulas: 0, mistakes: 0, takeaways: 0, comparisons: 0, coverage: 0 }

  write(join(unitDir, 'unit.json'), {
    id: site.unit,
    code: legacy.UNIT.code,
    slug: site.unit,
    name: legacy.UNIT.title,
    provider: legacy.UNIT.provider,
    description: DESCRIPTIONS[site.unit],
    accent: site.accent,
    periodLabel: site.periodLabel,
    displayOrder: site.order,
    quizzes: legacy.quizzes.map((q) => ({
      id: `${site.unit}.q${q.id}`,
      title: q.title,
      description: q.blurb,
      weekNumbers: q.topics.map((t) => legacy.topicById[t].num),
    })),
  })

  for (const t of legacy.topics) {
    const n = t.num
    c.setWhere(`${site.unit} week ${n} intro`)
    const lessons = t.sections.map((s, i) => {
      c.setWhere(`${site.unit} week ${n} lesson "${s.id}"`)
      return {
        key: `${site.unit}.w${n}.${s.id}`,
        legacySectionId: s.id,
        title: c.text(s.title),
        summary: esc(s.summary),
        displayOrder: i + 1,
        blocks: c.blocks(s.body),
      }
    })
    c.setWhere(`${site.unit} week ${n} intro`)
    const week = {
      unitId: site.unit,
      number: n,
      title: t.title,
      shortTitle: t.short,
      description: t.blurb,
      sources: t.source,
      topicTitle: t.title,
      intro: c.blocks(t.intro),
      objectives: t.objectives.map(esc),
      lessons,
      keyTakeaways: t.takeaways.map(esc),
      commonMistakes: t.mistakes.map((m) => ({ wrong: esc(m.wrong), right: esc(m.right) })),
      glossary: t.keyTerms.map((k, i) => ({ key: `${site.unit}.w${n}.term-${i + 1}`, term: esc(k.term), definition: esc(k.def) })),
      flashcards: t.cards.map((k, i) => ({ key: `${site.unit}.w${n}.card-${i + 1}`, front: esc(k.front), back: esc(k.back) })),
      formulas: t.formulas.map((f) => ({ name: esc(f.name), formula: esc(f.formula), use: esc(f.use), example: esc(f.example) })),
      comparisons: (legacy.comparisons ?? [])
        .filter((x) => x.topic === t.id)
        .map((x) => ({ key: `${site.unit}.${x.id}`, title: esc(x.title), a: esc(x.a), b: esc(x.b), rows: x.rows.map((r) => r.map(esc)), ...(x.tip ? { tip: esc(x.tip) } : {}) })),
      coverage: (legacy.coverage?.[t.id] ?? []).map(([material, covers, sectionId, note]) => ({
        material,
        covers,
        lessonKey: sectionId ? `${site.unit}.w${n}.${sectionId}` : null,
        ...(note ? { note } : {}),
      })),
    }
    for (const row of week.coverage)
      if (row.lessonKey && !lessons.some((l) => l.key === row.lessonKey)) {
        c.setWhere(`${site.unit} week ${n} coverage`)
        c.issues.push({ level: 'strict', where: `${site.unit} week ${n} coverage`, message: `Coverage row points at missing lesson ${row.lessonKey}` })
      }
    write(join(unitDir, 'weeks', `w${n}.json`), week)

    const qs = rawQuestions[n - 1].map((q) => convertQuestion(site.unit, q, n))
    write(join(unitDir, 'questions', `w${n}.json`), { unitId: site.unit, week: n, questions: qs })

    counts.weeks++
    counts.lessons += lessons.length
    counts.questions += qs.length
    counts.glossary += week.glossary.length
    counts.flashcards += week.flashcards.length
    counts.formulas += week.formulas.length
    counts.mistakes += week.commonMistakes.length
    counts.takeaways += week.keyTakeaways.length
    counts.comparisons += week.comparisons.length
    counts.coverage += week.coverage.length
  }

  const expected = {
    lessons: legacy.topics.reduce((s, t) => s + t.sections.length, 0),
    questions: legacy.questions.length,
    glossary: legacy.glossary.length,
    flashcards: legacy.flashcards.length - legacy.glossary.length, // legacy flashcards = definitions + concept cards
    formulas: legacy.formulas.length,
    comparisons: (legacy.comparisons ?? []).length,
  }
  const mismatches = Object.entries(expected).filter(([k, v]) => counts[k] !== v)
  const strict = c.issues.filter((i) => i.level === 'strict')
  if (mismatches.length || strict.length) failed = true
  report.push({ unit: site.unit, code: legacy.UNIT.code, counts, expected, mismatches, issues: c.issues, components: c.components, stats: c.stats })
}

// ---- Report ----
const lines = ['# Legacy content migration report', '', `Generated by \`scripts/migrate-legacy/run.mjs\` from the four original study sites (read-only).`, '']
lines.push('## Counts (new files vs original sites)', '', '| Unit | Weeks | Lessons | Questions | Glossary | Flashcards | Formulas | Comparisons | Coverage rows | Match |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for (const r of report)
  lines.push(`| ${r.code} | ${r.counts.weeks} | ${r.counts.lessons} | ${r.counts.questions} | ${r.counts.glossary} | ${r.counts.flashcards} | ${r.counts.formulas} | ${r.counts.comparisons} | ${r.counts.coverage} | ${r.mismatches.length ? 'NO: ' + r.mismatches.map(([k]) => k).join(', ') : 'yes'} |`)
lines.push('', '## Interactive and display components referenced by lessons', '', 'Shared (`core.`) components are data-driven and become platform components. Unit components are the existing bespoke tools, carried over as trusted code.', '', '| Component | Uses | Shown as | Props |', '| --- | --- | --- | --- |')
for (const r of report) for (const [k, v] of [...r.components].sort()) lines.push(`| \`${k}\` | ${v.count} | ${v.frame} | ${[...v.props].join(', ') || '(none)'} |`)
lines.push('', '## Block types produced', '', '| Unit | ' + ['paragraph', 'heading', 'list', 'callout', 'concept', 'example', 'formula', 'table', 'collapsible', 'interactive'].join(' | ') + ' |', '| --- |' + ' --- |'.repeat(10))
for (const r of report) lines.push(`| ${r.code} | ` + ['paragraph', 'heading', 'list', 'callout', 'concept', 'example', 'formula', 'table', 'collapsible', 'interactive'].map((k) => r.stats.blocks[k] ?? 0).join(' | ') + ' |')
lines.push('', '## Conversion notes', '', 'Strict issues stop the migration. Notes are small formatting changes worth a glance during review.', '')
for (const r of report) {
  const grouped = new Map()
  for (const i of r.issues) {
    const k = `${i.level}: ${i.message}`
    grouped.set(k, [...(grouped.get(k) ?? []), i.where])
  }
  lines.push(`### ${r.code}`, '')
  if (!grouped.size) lines.push('No issues.', '')
  for (const [k, ws] of grouped) lines.push(`- **${k}** (${ws.length}×): ${[...new Set(ws)].slice(0, 6).join('; ')}${new Set(ws).size > 6 ? '; …' : ''}`)
  lines.push('')
}
writeFileSync(join(outRoot, 'MIGRATION_REPORT.md'), lines.join('\n'))

for (const r of report) console.log(`${r.code}: ${JSON.stringify(r.counts)} ${r.mismatches.length ? 'MISMATCH ' + JSON.stringify(r.mismatches) : 'counts match'}; ${r.issues.filter((i) => i.level === 'strict').length} strict, ${r.issues.filter((i) => i.level === 'note').length} notes`)
if (roundTripFailures.length) {
  console.error(`${roundTripFailures.length} strings did not read back unchanged:`, roundTripFailures.slice(0, 5))
  failed = true
}
if (failed) {
  console.error('Migration has strict issues or count mismatches. See content/MIGRATION_REPORT.md')
  process.exit(1)
}
