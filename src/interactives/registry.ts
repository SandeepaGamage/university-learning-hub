import type { ComponentType } from 'react'
import { z, type ZodType } from 'zod'

/**
 * The only place interactive components are wired up. Lessons reference a component by key
 * (e.g. "core.Journal" or "eco100.SupplyDemandLab") and pass JSON props; the props are validated
 * against the component's schema before rendering. Components are lazy-loaded, so each unit's
 * tools only download when a lesson that uses them is opened.
 */
export interface InteractiveDefinition {
  key: string
  title: string
  description: string
  load: () => Promise<{ default: ComponentType<Record<string, unknown>> }>
  loadSchema: () => Promise<ZodType>
  /** The component draws its own card (the unit tools carried over from the original sites). */
  selfFramed?: boolean
}

type AnyComponent = ComponentType<Record<string, unknown>>
const pick =
  <M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M & string) =>
  () =>
    load().then((m) => ({ default: m[name] as AnyComponent }))

const teaching = () => import('./core/teaching')
const teachingSchema = () => import('./core/teaching.schema')

const core = (name: string, title: string, description: string): InteractiveDefinition => ({
  key: `core.${name}`,
  title,
  description,
  load: pick(teaching, name as keyof Awaited<ReturnType<typeof teaching>> & string),
  loadSchema: () => teachingSchema().then((m) => (m as unknown as Record<string, ZodType>)[`${name}Props`]),
})

const presentation = () => import('./eco100/Presentation')
const presentationTool = (name: keyof Awaited<ReturnType<typeof presentation>> & string, title: string, description: string): InteractiveDefinition => ({
  key: `eco100.${name}`,
  title,
  description,
  load: pick(presentation, name),
  loadSchema: () => import('./eco100/presentation.schema').then((m) => (m as unknown as Record<string, ZodType>)[`${name}Props`]),
  selfFramed: true,
})

// Unit tools carried over from the original study sites. They take no settings.
const NoProps = z.object({}).strict()
const legacy = {
  eco100: {
    t1: () => import('./legacy/eco100/Topic1Diagrams.jsx'),
    t2: () => import('./legacy/eco100/Topic2Diagrams.jsx'),
    t3: () => import('./legacy/eco100/Topic3Diagrams.jsx'),
    t4: () => import('./legacy/eco100/Topic4Diagrams.jsx'),
    t5: () => import('./legacy/eco100/Topic5Diagrams.jsx'),
    case: () => import('./eco100/TechnoSmart'),
  },
  gbu100: {
    t1: () => import('./legacy/gbu100/Topic1Diagrams.jsx'),
    t2: () => import('./legacy/gbu100/Topic2Diagrams.jsx'),
    t3: () => import('./legacy/gbu100/Topic3Diagrams.jsx'),
  },
  acc100: {
    t1: () => import('./legacy/acc100/Topic1Diagrams.jsx'),
    t2: () => import('./legacy/acc100/Topic2Diagrams.jsx'),
    t3: () => import('./legacy/acc100/Topic3Diagrams.jsx'),
    t4: () => import('./legacy/acc100/Topic4Diagrams.jsx'),
    t5: () => import('./legacy/acc100/Topic5Diagrams.jsx'),
  },
  hrm200: { tools: () => import('./legacy/hrm200/HrmTools.jsx') },
}

const UNIT_TOOLS: [string, () => Promise<Record<string, unknown>>, string, string][] = [
  ['eco100', legacy.eco100.t1, 'PPFExplorer', 'Production possibilities frontier'],
  ['eco100', legacy.eco100.t1, 'MarginalExplorer', 'Marginal benefit and marginal cost'],
  ['eco100', legacy.eco100.t2, 'SupplyDemandLab', 'Supply and demand lab'],
  ['eco100', legacy.eco100.t2, 'MarketDemandBuilder', 'Building market demand'],
  ['eco100', legacy.eco100.t3, 'ElasticityCalculator', 'Elasticity calculator'],
  ['eco100', legacy.eco100.t3, 'ElasticityAlongDemand', 'Elasticity along a demand curve'],
  ['eco100', legacy.eco100.t3, 'ElasticityShapes', 'Shapes of elasticity'],
  ['eco100', legacy.eco100.t4, 'ProductCurves', 'Total, average and marginal product'],
  ['eco100', legacy.eco100.t4, 'CostExplorer', 'Cost curves explorer'],
  ['eco100', legacy.eco100.t4, 'LRACDiagram', 'Long-run average cost'],
  ['eco100', legacy.eco100.t5, 'CompetitiveFirmTable', 'Competitive firm table'],
  ['eco100', legacy.eco100.t5, 'MonopolyDiagram', 'Monopoly diagram'],
  ['eco100', legacy.eco100.t5, 'PayoffGame', 'Payoff matrix game'],
  ['eco100', legacy.eco100.case, 'CaseExplorer', 'Case data explorer'],
  ['eco100', legacy.eco100.case, 'EntrySupplyShift', 'A new firm shifts supply'],
  ['eco100', legacy.eco100.case, 'PriceReaction', 'How far sales move when price changes'],
  ['eco100', legacy.eco100.case, 'MidpointRebuild', 'Rebuild the midpoint table'],
  ['eco100', legacy.eco100.case, 'DemandSplit', 'Price effect or demand shift'],
  ['eco100', legacy.eco100.case, 'PricingManager', 'Pricing manager'],
  ['eco100', legacy.eco100.case, 'RevenueCurves', 'Revenue at every price change'],
  ['eco100', legacy.eco100.case, 'IncomeShift', 'Boom and recession'],
  ['gbu100', legacy.gbu100.t1, 'ModelExplorer', 'Communication models'],
  ['gbu100', legacy.gbu100.t1, 'PriestleyChart', 'Priestley chart'],
  ['gbu100', legacy.gbu100.t1, 'MatrixGrid', 'Prioritising matrix'],
  ['gbu100', legacy.gbu100.t2, 'TuckmanRing', 'Tuckman’s stages'],
  ['gbu100', legacy.gbu100.t2, 'CraapEvaluator', 'CRAAP test'],
  ['gbu100', legacy.gbu100.t2, 'SearchOperators', 'Search operators'],
  ['gbu100', legacy.gbu100.t3, 'BennettStairs', 'Bennett’s stages'],
  ['gbu100', legacy.gbu100.t3, 'HofstedeScales', 'Hofstede’s dimensions'],
  ['gbu100', legacy.gbu100.t3, 'HallContinuum', 'Hall’s context continuum'],
  ['gbu100', legacy.gbu100.t3, 'Iceberg', 'Culture iceberg'],
  ['gbu100', legacy.gbu100.t3, 'ParaphraseChecker', 'Paraphrase checker'],
  ['gbu100', legacy.gbu100.t3, 'CitationBuilder', 'Citation builder'],
  ['acc100', legacy.acc100.t1, 'EquationSimulator', 'Accounting equation simulator'],
  ['acc100', legacy.acc100.t1, 'AloreSorter', 'ALORE sorter'],
  ['acc100', legacy.acc100.t2, 'DebitCreditFinder', 'Debit or credit?'],
  ['acc100', legacy.acc100.t2, 'JournalToLedger', 'Journal to ledger'],
  ['acc100', legacy.acc100.t2, 'ErrorFinder', 'Find the error'],
  ['acc100', legacy.acc100.t3, 'AdjustmentExplorer', 'Adjusting entries explorer'],
  ['acc100', legacy.acc100.t3, 'AdjustedTBBuilder', 'Adjusted trial balance builder'],
  ['acc100', legacy.acc100.t3, 'CashVsAccrual', 'Cash vs accrual'],
  ['acc100', legacy.acc100.t4, 'WorksheetStepper', 'Worksheet step by step'],
  ['acc100', legacy.acc100.t4, 'ClosingStepper', 'Closing entries step by step'],
  ['acc100', legacy.acc100.t5, 'InventoryCard', 'Inventory card'],
  ['acc100', legacy.acc100.t5, 'CashFlowSorter', 'Cash flow sorter'],
  ['hrm200', legacy.hrm200.tools, 'WorkforceGap', 'Workforce gap'],
  ['hrm200', legacy.hrm200.tools, 'MarkovDemo', 'Markov analysis'],
  ['hrm200', legacy.hrm200.tools, 'TurnoverCalc', 'Turnover calculator'],
  ['hrm200', legacy.hrm200.tools, 'DismissalChecker', 'Unfair dismissal checker'],
  ['hrm200', legacy.hrm200.tools, 'JCMExplorer', 'Job characteristics model'],
  ['hrm200', legacy.hrm200.tools, 'RecruitMetrics', 'Recruitment metrics'],
  ['hrm200', legacy.hrm200.tools, 'SelectionDecision', 'Selection decision'],
]

const defs: InteractiveDefinition[] = [
  {
    key: 'core.StepDiagram',
    title: 'Step-through diagram',
    description: 'Builds a process or flow one step at a time, with play, pause, replay and step controls.',
    load: () => import('./core/StepDiagram') as unknown as Promise<{ default: AnyComponent }>,
    loadSchema: () => import('./core/StepDiagram.schema').then((m) => m.StepDiagramProps),
  },
  core('Journal', 'General journal', 'Journal entries laid out like a hand-written journal.'),
  core('TAccount', 'T-account', 'A ledger account with debit and credit sides and a balance.'),
  core('Statement', 'Financial statement', 'A simple vertical financial statement.'),
  core('InfoGrid', 'Info cards', 'Cards that open a beginner explanation when tapped.'),
  core('Flow', 'Process steps', 'A clickable process or timeline.'),
  core('VS', 'Comparison table', 'Two things compared side by side.'),
  core('Sorter', 'Scenario sorter', 'Read each scenario and pick its category.'),
  core('ClickSort', 'Sorting game', 'Place each item in the right group.'),
  core('OrderGame', 'Put in order', 'Click the steps in the right order.'),
  core('Explorer', 'Explorer', 'Tabs that reveal the detail of each item.'),
  {
    key: 'core.Predict',
    title: 'Your prediction',
    description: 'A guess before the explanation, with feedback on every option.',
    load: () => import('./core/Predict') as unknown as Promise<{ default: AnyComponent }>,
    loadSchema: () => import('./core/Predict.schema').then((m) => m.PredictProps),
  },
  presentationTool('CaseSlide', 'Assignment slide', 'A picture of slide 8, 9 or 10.'),
  presentationTool('SlideScript', 'Slide script', 'What to say on one slide, with the saved speaker names filled in.'),
  presentationTool('HandoverNames', 'Handover names', 'Names of the speakers before and after, used in the scripts.'),
  presentationTool('SlideRehearsal', 'Rehearsal timer', 'Timed practice with full script, keywords or no notes.'),
  presentationTool('LecturerQuestions', 'Lecturer questions', 'Likely questions with model answers.'),
  ...UNIT_TOOLS.map(([unit, load, name, title]) => ({
    key: `${unit}.${name}`,
    title,
    description: `Interactive tool from the original ${unit.toUpperCase()} study site.`,
    load: pick(load, name),
    loadSchema: async () => NoProps,
    selfFramed: true,
  })),
]

export const INTERACTIVES: Record<string, InteractiveDefinition> = Object.fromEntries(defs.map((d) => [d.key, d]))
