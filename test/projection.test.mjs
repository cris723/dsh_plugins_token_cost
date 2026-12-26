import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PROJECTION_KEY,
  classifyTier,
  computeView,
  createTokenCostProjection,
  normalizeConfig,
} from '../index.js'

const PEAK = Date.UTC(2026, 11, 25, 2, 0, 0) // Friday 10:00 Beijing
const OFF_PEAK = Date.UTC(2026, 11, 26, 2, 0, 0) // Saturday 10:00 Beijing
const HOLIDAY = Date.UTC(2026, 9, 1, 2, 0, 0) // National Day 10:00 Beijing

const FLASH = { provider: 'deepseek-account', model: 'deepseek-flash' }
const PRO = { provider: 'deepseek-account', model: 'deepseek-v4-pro' }
const OTHER = { provider: 'other-provider', model: 'mystery-model' }

function usage(inputTokens, outputTokens, cacheReadTokens = 0, cacheWriteTokens = 0) {
  return { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens }
}

function header(route = FLASH, model = route.model) {
  return {
    seq: 0, time: 0, type: 'request/header',
    data: { header: { config: { provider: route.provider, model } }, reason: 'initial' },
  }
}

function message(route, turn, step, time, sample, options = {}) {
  return {
    seq: 0, time, type: options.type ?? 'assistant/message',
    data: {
      turn, step,
      message: { role: 'assistant', source: { kind: 'model', ...route } },
      usage: options.usageInStream ? undefined : sample,
      stream: options.stream ?? (options.usageInStream
        ? [{ type: 'chunk', chunk: { type: 'usage', usage: sample } }, ...(options.finish ? [{ type: 'chunk', chunk: { type: 'finish', reason: { kind: 'stop' } } }] : [])]
        : []),
    },
  }
}

function attempt(turn, step, time, sample, finish = false) {
  return {
    seq: 0, time, type: 'assistant/attempt',
    data: {
      turn, step,
      stream: [{ type: 'chunk', chunk: { type: 'usage', usage: sample } }, ...(finish ? [{ type: 'chunk', chunk: { type: 'finish', reason: { kind: 'stop' } } }] : [])],
    },
  }
}

function fold(events, rawConfig) {
  const definition = createTokenCostProjection(rawConfig)
  let state = definition.init({}, 0)
  for (const event of events) {
    state = definition.apply(state, event)
    definition.stateSchema.parse(state)
    definition.wire.viewSchema.parse(definition.wire.view(state))
  }
  return { definition, state, view: definition.wire.view(state) }
}

test('merges built-in deepseek rates and classifies Beijing peak windows and holidays', () => {
  const config = normalizeConfig({})
  assert.equal(classifyTier(PEAK, config), 'peak')
  assert.equal(classifyTier(OFF_PEAK, config), 'offPeak')
  assert.equal(classifyTier(HOLIDAY, config), 'offPeak')

  const at = (hour, minute) => Date.UTC(2026, 11, 25, hour - 8, minute)
  assert.equal(classifyTier(at(8, 59), config), 'offPeak')
  assert.equal(classifyTier(at(9, 0), config), 'peak')
  assert.equal(classifyTier(at(11, 59), config), 'peak')
  assert.equal(classifyTier(at(12, 0), config), 'offPeak')
  assert.equal(classifyTier(at(13, 59), config), 'offPeak')
  assert.equal(classifyTier(at(14, 0), config), 'peak')
  assert.equal(classifyTier(at(17, 59), config), 'peak')
  assert.equal(classifyTier(at(18, 0), config), 'offPeak')

  const wider = normalizeConfig({ holidays: [] })
  assert.equal(classifyTier(HOLIDAY, wider), 'peak')
})

test('applies official Flash peak/off-peak rates to every bucket', () => {
  const { state, view } = fold([
    message(FLASH, 1, 1, PEAK, usage(1000, 200, 5000)),
    message(FLASH, 1, 2, OFF_PEAK, usage(500, 100, 6000, 100)),
  ])
  assert.equal(state.totals.totalTokens, 12900)
  assert.equal(state.totals.requests, 2)
  assert.equal(view.complete, true)
  assert.equal(view.priced.tokens, 12900)
  assert.equal(view.priced.requests, 2)
  assert.equal(view.unpriced.tokens, 0)
  assert.ok(Math.abs(view.costs.inputTokens - 0.0025) < 1e-12)
  assert.ok(Math.abs(view.costs.cacheReadTokens - 0.00032) < 1e-12)
  assert.ok(Math.abs(view.costs.cacheWriteTokens - 0) < 1e-12)
  assert.ok(Math.abs(view.costs.outputTokens - 0.002) < 1e-12)
  assert.ok(Math.abs(view.costs.totalTokens - 0.00482) < 1e-12)
  assert.equal(view.models.length, 1)
  assert.deepEqual(view.models[0], {
    ...FLASH, priced: true, cost: view.costs.totalTokens, requests: 2,
    tokens: { inputTokens: 1500, cacheReadTokens: 11000, cacheWriteTokens: 100, outputTokens: 300, totalTokens: 12900 },
  })
})

test('replaces interim samples in one step and never double-counts the final message', () => {
  const first = usage(1000, 100, 4000)
  const second = usage(1200, 150, 5000)
  const { state, view } = fold([
    header(),
    attempt(1, 1, PEAK, first),
    attempt(1, 1, PEAK, second),
    message(FLASH, 1, 1, PEAK, second),
  ])
  assert.deepEqual(
    { input: state.totals.inputTokens, output: state.totals.outputTokens, read: state.totals.cacheReadTokens, requests: state.totals.requests },
    { input: 1200, output: 150, read: 5000, requests: 1 },
  )
  assert.equal(state.totals.totalTokens, 6350)
  assert.ok(Math.abs(view.costs.totalTokens - (1200 * 2 + 5000 * 0.04 + 150 * 8) / 1e6) < 1e-12)
})

test('a finished attempt closes the replacement scope before the next sample', () => {
  const sample = usage(1000, 100, 4000)
  const { state } = fold([
    header(),
    attempt(1, 1, PEAK, sample, true),
    message(FLASH, 1, 1, PEAK, sample),
  ])
  assert.equal(state.totals.requests, 2)
  assert.equal(state.totals.totalTokens, 2 * 5100)
})

test('a retry keeps the earlier attempt and counts the replacement sample as new', () => {
  const first = usage(1000, 100, 4000)
  const second = usage(1200, 150, 5000)
  const { state, view } = fold([
    header(),
    attempt(1, 1, PEAK, first),
    { seq: 0, time: PEAK, type: 'llm/retry-started', data: { turn: 1, step: 1 } },
    attempt(1, 1, PEAK, second),
  ])
  assert.equal(state.totals.requests, 2)
  assert.equal(state.totals.totalTokens, 5100 + 6350)
  assert.ok(Math.abs(view.costs.totalTokens
    - ((1000 * 2 + 4000 * 0.04 + 100 * 8) + (1200 * 2 + 5000 * 0.04 + 150 * 8)) / 1e6) < 1e-12)
})

test('tracks multiple models, provider-qualified rates, and unpriced usage', () => {
  const { state, view } = fold([
    header(PRO),
    message(FLASH, 1, 1, PEAK, usage(1000, 100)),
    message(PRO, 1, 2, PEAK, usage(2000, 200, 10000)),
    message(OTHER, 1, 3, PEAK, usage(300, 30, 3000)),
  ], {
    models: {
      'other-provider/mystery-model': { peak: { input: 1, cacheRead: 0.1, output: 2 } },
    },
  })
  assert.equal(state.totals.totalTokens, 1000 + 100 + 2000 + 200 + 10000 + 300 + 30 + 3000)
  assert.equal(view.complete, true)
  assert.equal(view.models.length, 3)
  const byModel = Object.fromEntries(view.models.map(sheet => [sheet.model, sheet]))
  assert.equal(byModel['mystery-model'].priced, true)
  assert.ok(Math.abs(byModel['mystery-model'].cost - (300 * 1 + 3000 * 0.1 + 30 * 2) / 1e6) < 1e-12)
  assert.ok(Math.abs(byModel['deepseek-v4-pro'].cost - (2000 * 9 + 10000 * 0.3 + 200 * 27) / 1e6) < 1e-12)
  // The provider-qualified key wins over a plain model key.
  const qualified = fold([message(OTHER, 1, 1, PEAK, usage(1000, 100))], {
    models: {
      'mystery-model': { peak: { input: 100, cacheRead: 100, output: 100 } },
      'other-provider/mystery-model': { peak: { input: 1, cacheRead: 0, output: 2 } },
    },
  })
  assert.ok(Math.abs(qualified.view.costs.totalTokens - 1200 / 1e6) < 1e-12)
})

test('leaves unknown models unpriced and reports a partial estimate', () => {
  const { view } = fold([
    message(FLASH, 1, 1, PEAK, usage(1000, 100)),
    message(OTHER, 1, 2, PEAK, usage(500, 50, 1000)),
  ])
  assert.equal(view.complete, false)
  assert.equal(view.priced.tokens, 1100)
  assert.equal(view.unpriced.tokens, 1550)
  assert.equal(view.unpriced.requests, 1)
  const unknown = view.models.find(sheet => sheet.model === 'mystery-model')
  assert.equal(unknown.priced, false)
  assert.equal(unknown.cost, null)
  assert.ok(Math.abs(view.costs.totalTokens - (1000 * 2 + 100 * 8) / 1e6) < 1e-12)
  assert.equal(view.costs.cacheReadTokens, 0)
})

test('supports custom rates, fixed modes, and flat single-tier models', () => {
  const config = normalizeConfig({
    pricingMode: 'offPeak',
    currencySymbol: '$',
    models: {
      'deepseek-flash': { peak: { output: 16 } },
      'my-model': { peak: { input: 1, cacheRead: 0.1, output: 2 } },
    },
  })
  assert.equal(config.models['deepseek-flash'].peak.output, 16)
  assert.equal(config.models['deepseek-flash'].peak.input, 2)
  assert.equal(config.models['deepseek-flash'].offPeak.output, 4)
  assert.deepEqual(config.models['my-model'].peak, config.models['my-model'].offPeak)
  assert.equal(config.models['my-model'].peak.cacheWrite, 0)
  assert.equal(classifyTier(PEAK, config), 'offPeak')

  const { view } = fold([
    message(FLASH, 1, 1, PEAK, usage(1000, 100)),
    message({ provider: 'p', model: 'my-model' }, 1, 2, PEAK, usage(1000, 100)),
  ], { pricingMode: 'offPeak', currencySymbol: '$', models: { 'my-model': { peak: { input: 1, cacheRead: 0.1, output: 2 } } } })
  assert.equal(view.currencySymbol, '$')
  assert.equal(view.pricingMode, 'offPeak')
  assert.ok(Math.abs(view.costs.totalTokens - (1000 * 1 + 100 * 4 + 1000 * 1 + 100 * 2) / 1e6) < 1e-12)
})

test('rejects malformed config with actionable messages', () => {
  assert.throws(() => normalizeConfig({ pricingMod: 'auto' }), /unknown config field/)
  assert.throws(() => normalizeConfig({ pricingMode: 'cheap' }), /pricingMode/)
  assert.throws(() => normalizeConfig({ holidays: ['2026-02-30'] }), /non-existent date/)
  assert.throws(() => normalizeConfig({ holidays: 'today' }), /holidays must be an array/)
  assert.throws(() => normalizeConfig({ models: { 'deepseek-flash': { peak: { output: -1 } } } }), /finite non-negative/)
  assert.throws(() => normalizeConfig({ models: { fresh: { peak: {} } } }), /input is required/)
  assert.throws(() => normalizeConfig({ models: { fresh: { peak: { input: 1, cacheRead: 1 }, midnight: {} } } }), /not a known tier/)
})

test('validates state, clones outputs, and keeps unchanged views reference-stable', () => {
  const definition = createTokenCostProjection({})
  let state = definition.init({}, 0)
  state = definition.apply(state, header())
  state = definition.apply(state, message(FLASH, 1, 1, PEAK, usage(1000, 100)))
  const first = definition.wire.view(state)
  assert.equal(definition.stateSchema.parse(state).route.model, 'deepseek-flash')
  assert.notEqual(definition.stateSchema.parse(state), state)
  assert.equal(definition.wire.viewSchema.parse(first).models[0].model, 'deepseek-flash')
  assert.equal(definition.key, PROJECTION_KEY)

  const rerouted = { ...state, route: { ...PRO } }
  assert.notEqual(rerouted, state)
  assert.equal(definition.wire.view(rerouted), first)

  const next = definition.apply(state, message(PRO, 1, 2, PEAK, usage(10, 2)))
  assert.notEqual(definition.wire.view(next), first)

  assert.throws(() => definition.stateSchema.parse({ ...state, totals: { ...state.totals, totalTokens: 1 } }), /does not match/)
  assert.throws(() => definition.wire.viewSchema.parse({ ...first, complete: 'yes' }), /header is invalid/)
  assert.throws(() => definition.wire.viewSchema.parse({ ...first, costs: { ...first.costs, totalTokens: -1 } }), /costs are invalid/)
})

test('computeView exposes costs from a normalized config', () => {
  const config = normalizeConfig({})
  const definition = createTokenCostProjection({})
  let state = definition.init({}, 0)
  state = definition.apply(state, message(PRO, 1, 1, OFF_PEAK, usage(1000, 100, 10000)))
  const view = computeView(state, config)
  assert.ok(Math.abs(view.costs.totalTokens - (1000 * 4.5 + 10000 * 0.15 + 100 * 13.5) / 1e6) < 1e-12)
})
