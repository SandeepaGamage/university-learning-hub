import type { Lesson, LessonSummary, Quiz, Unit, Week } from '@/content/schema/structure'

/**
 * Real unit, week and quiz structure of the four existing study sites (audited 1 Dec 2026).
 * Lesson content is migrated in Phase 4; until then each unit has one demo lesson that exercises the block renderer.
 */
export const units: Unit[] = [
  { id: 'eco100', code: 'ECO100', slug: 'eco100', name: 'Economics for Business', provider: 'Polytechnic Institute Australia', description: 'How people, firms and markets make choices under scarcity: supply and demand, elasticity, costs and market structures.', accent: 'indigo', periodLabel: 'Topic', displayOrder: 1 },
  { id: 'gbu100', code: 'GBU100', slug: 'gbu100', name: 'Business Communications', provider: 'Polytechnic Institute Australia', description: 'Communication models, teamwork, intercultural communication, referencing, professional writing, presentations and persuasion.', accent: 'teal', periodLabel: 'Topic', displayOrder: 2 },
  { id: 'acc100', code: 'ACC100', slug: 'acc100', name: 'Principles of Accounting', provider: 'Polytechnic Institute Australia', description: 'The accounting equation, debits and credits, adjusting entries, completing the accounting cycle and accounting for retailers.', accent: 'blue', periodLabel: 'Week', displayOrder: 3 },
  { id: 'hrm200', code: 'HRM200', slug: 'hrm200', name: 'Human Resource Management', provider: 'Polytechnic Institute Australia', description: 'What HRM is, HR planning and analytics, employment law, job analysis and design, and recruitment and selection.', accent: 'purple', periodLabel: 'Week', displayOrder: 4 },
]

type W = [number, string, string, string]
const weekRows: Record<string, W[]> = {
  eco100: [
    [1, 'Introduction to Economics & the PPF', 'Economics & PPF', 'Scarcity, opportunity cost, thinking at the margin, incentives, efficiency and the production possibility frontier.'],
    [2, 'The Market Forces of Supply and Demand', 'Supply & Demand', 'How buyers and sellers interact in competitive markets to set the price and quantity of goods.'],
    [3, 'Elasticity and its Applications', 'Elasticity', 'How strongly buyers and sellers respond to changes in price, income and the prices of other goods, and what that means for revenue.'],
    [4, 'Production and Cost Analysis', 'Production & Costs', 'How firms turn inputs into output, why costs behave the way they do, and economies of scale.'],
    [5, 'Market Structures in the Real World', 'Market Structures', 'Perfect competition, monopolistic competition, oligopoly and monopoly, plus basic game theory.'],
  ],
  gbu100: [
    [1, 'Introduction to Communication, Academic Integrity & Time Management', 'Intro to communication', 'What communication is, communication models, academic integrity and time management.'],
    [2, 'Interpersonal Communication, Teamwork, Group Assignments & Research', 'Interpersonal & teams', 'Interpersonal communication, effective teamwork, Tuckman’s team stages, group assignments and research skills.'],
    [3, 'Intercultural Communication, Note-taking, Paraphrasing & Referencing', 'Intercultural & referencing', 'Culture and acculturation, Hofstede, GLOBE and Hall, note-taking, paraphrasing, summarising and APA 7th referencing.'],
    [4, 'Professional Writing, Reports vs Essays & Peer Feedback', 'Writing & reports', 'Clear professional writing, the writing process, essays vs reports, and giving peer feedback.'],
    [5, 'Presentations, Debate & Persuasion', 'Presentations & persuasion', 'Preparing and delivering presentations, debating and persuading an audience.'],
  ],
  acc100: [
    [1, 'The Role of Accounting in Decision Making', 'Accounting & the equation', 'What accounting is, ALORE, the accounting equation, transactions, the four financial statements and business structures.'],
    [2, 'Recording Business Transactions', 'Debits, credits & the ledger', 'Accounts, debits and credits, journal entries, posting to the ledger, the trial balance and finding errors.'],
    [3, 'The Adjusting Process and Preparing Financial Statements', 'Adjusting entries', 'Accrual vs cash basis, the five types of adjusting entry, the adjusted trial balance and the statements.'],
    [4, 'Completing the Accounting Cycle', 'Worksheet & closing', 'The worksheet, closing entries, the post-closing trial balance, the classified balance sheet and ratios.'],
    [5, 'Accounting for Retail Business and Operations', 'Retailing, GST & inventory', 'GST, perpetual inventory, purchases and sales, retailer statements, gross profit and cash flows.'],
  ],
  hrm200: [
    [1, 'Introduction to Human Resource Management', 'Introduction to HRM', 'What HRM is and why it matters, how it evolved, HR roles, drivers of change, ethics and strategy.'],
    [2, 'HR Planning and Analytics', 'HR planning & analytics', 'Human resource planning, forecasting demand and supply, reconciling them, and HR analytics.'],
    [3, 'HRM and the Law', 'HRM and the law', 'Australian employment law, discrimination, the National Employment Standards, WHS, bullying and dismissal.'],
    [4, 'Job Analysis, Job Design and Quality of Work Life', 'Job analysis & design', 'Job analysis methods, job descriptions and specifications, job design and quality of work life.'],
    [5, 'Recruitment and Selection', 'Recruitment & selection', 'Strategic recruitment, employer branding, recruitment methods and metrics, and the selection process.'],
  ],
}

export const weeks: Week[] = Object.entries(weekRows).flatMap(([unitId, rows]) =>
  rows.map(([number, title, shortTitle, description]) => ({ id: `${unitId}.w${number}`, unitId, number, title, shortTitle, description, displayOrder: number })),
)

export const quizzes: Quiz[] = [
  { id: 'eco100.q1', unitId: 'eco100', title: 'Quiz 1', description: 'Topics 1-2', weekNumbers: [1, 2] },
  { id: 'eco100.q2', unitId: 'eco100', title: 'Quiz 2', description: 'Topics 3-5', weekNumbers: [3, 4, 5] },
  { id: 'gbu100.q1', unitId: 'gbu100', title: 'Quiz 1', description: 'Topics 1-2', weekNumbers: [1, 2] },
  { id: 'gbu100.q2', unitId: 'gbu100', title: 'Quiz 2', description: 'Topics 3-5', weekNumbers: [3, 4, 5] },
  { id: 'acc100.q1', unitId: 'acc100', title: 'Quiz 1', description: 'Weeks 1-2', weekNumbers: [1, 2] },
  { id: 'acc100.q2', unitId: 'acc100', title: 'Quiz 2', description: 'Weeks 3-5', weekNumbers: [3, 4, 5] },
  { id: 'hrm200.q1', unitId: 'hrm200', title: 'Quiz 1', description: 'Weeks 1-2', weekNumbers: [1, 2] },
  { id: 'hrm200.q2', unitId: 'hrm200', title: 'Quiz 2', description: 'Weeks 1-5 (cumulative)', weekNumbers: [1, 2, 3, 4, 5] },
]

/** One demo lesson per unit (Week 1). Marked clearly as a preview until real content is migrated. */
function demoLesson(unit: Unit): Lesson {
  return {
    id: `${unit.id}.demo`,
    key: `${unit.id}.w1.platform-preview`,
    weekId: `${unit.id}.w1`,
    topicTitle: 'Platform preview',
    title: 'How lessons work in the Learning Hub',
    summary: 'A short preview lesson showing the lesson layout and interactive components. Real lessons arrive with the content migration.',
    displayOrder: 1,
    version: 1,
    objectives: ['See how lesson blocks are laid out', 'Try a step-through diagram', 'Tell lecture content apart from extra explanations'],
    blocks: [
      { type: 'callout', variant: 'info', title: 'Preview lesson', blocks: [{ type: 'paragraph', text: `This is a placeholder. The full ${unit.code} lessons from your existing study site will replace it once the content migration (Phase 4) is approved.` }] },
      { type: 'paragraph', text: 'Every lesson is built from **blocks**: paragraphs, concept cards, steps, formulas, tables, callouts and interactive activities. Claude writes these blocks from your lecture materials, and you approve them before students see them.' },
      { type: 'callout', variant: 'lecture', blocks: [{ type: 'paragraph', text: 'Boxes like this hold content taken directly from the lecture slides.' }] },
      { type: 'callout', variant: 'extra', blocks: [{ type: 'paragraph', text: 'Boxes like this hold extra explanations Claude added to help beginners. They are never presented as lecture content.' }] },
      {
        type: 'interactive',
        component: 'core.StepDiagram',
        title: 'How new content reaches students',
        props: {
          nodes: [
            { id: 'files', label: 'Lecture files' },
            { id: 'draft', label: 'Claude drafts' },
            { id: 'review', label: 'You review' },
            { id: 'live', label: 'Live for students' },
          ],
          steps: [
            { title: 'You add the lecture files', text: 'You give Claude the slides and say which unit and week they belong to.', focus: ['files'] },
            { title: 'Claude writes a draft', text: 'Lessons, quizzes and flashcards are written and checked automatically. Students cannot see drafts.', focus: ['draft'] },
            { title: 'You review it', text: 'You preview everything exactly as students will see it, then approve, request changes or reject.', focus: ['review'] },
            { title: 'It goes live', text: 'Only approved content is published, all at once, and student progress is never touched.', focus: ['live'] },
          ],
        },
      },
      { type: 'formula', label: 'Example formula block', expression: 'Progress (%) = lessons completed ÷ lessons available × 100', explanation: 'Formulas are shown in a consistent, readable style.' },
    ],
  }
}

export const lessons: Lesson[] = units.map(demoLesson)

export const lessonSummaries: LessonSummary[] = lessons.map(({ id, key, weekId, topicTitle, title, summary, displayOrder }) => ({ id, key, weekId, topicTitle, title, summary, displayOrder }))
