/**
 * 大肥鱼 · 会话 Token 与费用：Host 半边。
 *
 * 注册一个会话投影，只从已提交的会话日志里汇总供应商上报的 Token 用量，
 * 并按配置的 API 单价（默认是 DeepSeek 官方人民币牌价，区分模型与峰谷时段）
 * 折算预估费用。投影只产出纯数据，客户端不接触日志，也不做计费折叠。
 */

export const name = 'dafeiyu-token-cost'
export const inject = ['sessionProjections']

export const PROJECTION_KEY = 'dafeiyuTokenCost'
const STATE_VERSION = 1
const VIEW_VERSION = 1
const RATE_UNIT = 1_000_000
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000
const RATE_KEYS = ['input', 'cacheRead', 'cacheWrite', 'output']
const BUCKET_KEYS = ['inputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'outputTokens']
const TIERS = ['peak', 'offPeak']
const PRICING_MODES = ['auto', 'peak', 'offPeak']
const UNKNOWN_ROUTE = Object.freeze({ provider: '', model: '' })

/** 官方牌价页面（2026-12-26 查阅）：https://api-docs.deepseek.com/zh-cn/quick_start/pricing/ */
const PRICE_SOURCE_DATE = '2026-12-26'

const FLASH_RATES = Object.freeze({
  peak: Object.freeze({ input: 2, cacheRead: 0.04, cacheWrite: 0, output: 8 }),
  offPeak: Object.freeze({ input: 1, cacheRead: 0.02, cacheWrite: 0, output: 4 }),
})
const PRO_RATES = Object.freeze({
  peak: Object.freeze({ input: 9, cacheRead: 0.3, cacheWrite: 0, output: 27 }),
  offPeak: Object.freeze({ input: 4.5, cacheRead: 0.15, cacheWrite: 0, output: 13.5 }),
})

/** 内置默认价目；含官方文档注明的两个旧 Flash 模型名（按 Flash 价格计费）。 */
const DEFAULT_MODELS = Object.freeze({
  'deepseek-flash': FLASH_RATES,
  'deepseek-v4-flash': FLASH_RATES,
  'deepseek-v4-flash-vision-exp': FLASH_RATES,
  'deepseek-v4-pro': PRO_RATES,
})

/** 内置中国法定节假日（2026、2027，来源见 README）。调休上班的周末仍是空闲时段。 */
const BUILTIN_HOLIDAY_RANGES = [
  ['2026-01-01', '2026-01-03'],
  ['2026-02-15', '2026-02-23'],
  ['2026-04-04', '2026-04-06'],
  ['2026-05-01', '2026-05-05'],
  ['2026-06-19', '2026-06-21'],
  ['2026-09-25', '2026-09-27'],
  ['2026-10-01', '2026-10-07'],
  ['2027-01-01', '2027-01-03'],
  ['2027-02-05', '2027-02-13'],
  ['2027-04-03', '2027-04-05'],
  ['2027-05-01', '2027-05-05'],
  ['2027-06-09', '2027-06-09'],
  ['2027-09-15', '2027-09-15'],
  ['2027-10-01', '2027-10-07'],
]

function datesInRange(start, end) {
  const [year, month, day] = start.split('-').map(Number)
  const cursor = new Date(Date.UTC(year, month - 1, day))
  const last = Date.UTC(...end.split('-').map((part, index) => (index === 1 ? Number(part) - 1 : Number(part))))
  const dates = []
  while (cursor.getTime() <= last) {
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

const BUILTIN_HOLIDAYS = Object.freeze(
  [...new Set(BUILTIN_HOLIDAY_RANGES.flatMap(([start, end]) => datesInRange(start, end)))].sort(),
)

function configError(message) {
  throw new TypeError(`dafeiyu-token-cost: ${message}`)
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isNonNegativeNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function hasExactKeys(value, expected) {
  const keys = Object.keys(value)
  return keys.length === expected.length && expected.every(key => Object.hasOwn(value, key))
}

function zeroBuckets() {
  return { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 }
}

function zeroTier() {
  return { buckets: zeroBuckets(), requests: 0 }
}

function addBuckets(target, delta) {
  for (const key of BUCKET_KEYS) target[key] += delta[key]
}

function bucketEquals(left, right) {
  return BUCKET_KEYS.every(key => left[key] === right[key])
}

function cloneRate(rate) {
  return { input: rate.input, cacheRead: rate.cacheRead, cacheWrite: rate.cacheWrite, output: rate.output }
}

function cloneTierRates(rates) {
  return { peak: cloneRate(rates.peak), offPeak: cloneRate(rates.offPeak) }
}

function readTierRates(raw, base, required, label) {
  if (!isPlainObject(raw)) configError(`${label} must be an object of per-million-token rates`)
  for (const key of Object.keys(raw)) {
    if (!RATE_KEYS.includes(key)) configError(`${label}.${key} is not a known rate (use input, cacheRead, cacheWrite, output)`)
  }
  const result = {}
  for (const key of RATE_KEYS) {
    let value = raw[key]
    if (value === undefined && base !== undefined) value = base[key]
    if (value === undefined && key === 'cacheWrite') value = 0
    if (value === undefined) {
      if (required) configError(`${label}.${key} is required`)
      value = 0
    }
    if (!isNonNegativeNumber(value)) configError(`${label}.${key} must be a finite non-negative number`)
    result[key] = value
  }
  return result
}

function mergeModelRates(key, raw, base) {
  if (!isPlainObject(raw)) configError(`models.${key} must be an object with peak and/or offPeak rates`)
  for (const name of Object.keys(raw)) {
    if (name !== 'peak' && name !== 'offPeak') configError(`models.${key}.${name} is not a known tier (use peak or offPeak)`)
  }
  const hasPeak = raw.peak !== undefined
  const hasOffPeak = raw.offPeak !== undefined
  if (!hasPeak && !hasOffPeak) configError(`models.${key} needs peak and/or offPeak rates`)

  if (base !== undefined) {
    return {
      peak: hasPeak ? readTierRates(raw.peak, base.peak, false, `${key}.peak`) : cloneRate(base.peak),
      offPeak: hasOffPeak ? readTierRates(raw.offPeak, base.offPeak, false, `${key}.offPeak`) : cloneRate(base.offPeak),
    }
  }
  if (hasPeak && hasOffPeak) {
    return {
      peak: readTierRates(raw.peak, undefined, true, `${key}.peak`),
      offPeak: readTierRates(raw.offPeak, undefined, true, `${key}.offPeak`),
    }
  }
  // A new flat-rate model may provide only one tier; the other tier mirrors it.
  const single = readTierRates(hasPeak ? raw.peak : raw.offPeak, undefined, true, `${key}.${hasPeak ? 'peak' : 'offPeak'}`)
  return { peak: cloneRate(single), offPeak: cloneRate(single) }
}

function normalizeHolidays(raw) {
  if (raw === undefined || raw === null) return BUILTIN_HOLIDAYS
  if (!Array.isArray(raw)) configError('holidays must be an array of YYYY-MM-DD dates')
  if (raw.length > 1000) configError('holidays cannot contain more than 1000 dates')
  const seen = new Set()
  for (const value of raw) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      configError(`holidays contains an invalid date ${JSON.stringify(value)} (expected YYYY-MM-DD)`)
    }
    const parsed = new Date(`${value}T00:00:00Z`)
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      configError(`holidays contains a non-existent date ${JSON.stringify(value)}`)
    }
    seen.add(value)
  }
  return Object.freeze([...seen].sort())
}

/**
 * Merge user configuration with the built-in official price book and validate it.
 * @param {unknown} raw - the plugin row config (undefined is treated as empty).
 * @returns {object} normalized, immutable pricing configuration.
 */
export function normalizeConfig(raw) {
  if (raw === undefined || raw === null) raw = {}
  if (!isPlainObject(raw)) configError('config must be an object')
  const allowed = ['pricingMode', 'currencySymbol', 'holidays', 'models']
  for (const key of Object.keys(raw)) {
    if (!allowed.includes(key)) configError(`unknown config field ${JSON.stringify(key)}`)
  }

  const pricingMode = raw.pricingMode === undefined ? 'auto' : raw.pricingMode
  if (!PRICING_MODES.includes(pricingMode)) {
    configError('pricingMode must be "auto", "peak", or "offPeak"')
  }

  const currencySymbol = raw.currencySymbol === undefined ? '¥' : raw.currencySymbol
  if (typeof currencySymbol !== 'string' || currencySymbol.trim() === '' || currencySymbol.length > 8) {
    configError('currencySymbol must be a non-empty string of at most 8 characters')
  }

  const holidayList = normalizeHolidays(raw.holidays)
  const models = {}
  for (const [key, rates] of Object.entries(DEFAULT_MODELS)) models[key] = cloneTierRates(rates)
  if (raw.models !== undefined) {
    if (!isPlainObject(raw.models)) configError('models must be an object keyed by model name or provider/model')
    for (const [rawKey, value] of Object.entries(raw.models)) {
      const key = rawKey.trim()
      if (key === '') configError('models keys cannot be empty')
      const base = Object.hasOwn(models, key) ? models[key] : undefined
      models[key] = mergeModelRates(key, value, base)
    }
  }

  return Object.freeze({
    pricingMode,
    currencySymbol,
    holidays: Object.freeze(holidayList),
    holidaySet: new Set(holidayList),
    models,
    priceSourceDate: PRICE_SOURCE_DATE,
  })
}

/**
 * Beijing-time peak classification: weekdays 09:00–12:00 and 14:00–18:00,
 * excluding configured statutory holidays. Weekends are always off-peak.
 * @param {number} time - epoch milliseconds of the usage record.
 * @param {object} config - normalized config.
 * @returns {'peak' | 'offPeak'} priced tier for the record.
 */
export function classifyTier(time, config) {
  if (config.pricingMode !== 'auto') return config.pricingMode
  const stamp = Number.isFinite(time) ? time : 0
  const beijing = new Date(stamp + BEIJING_OFFSET_MS)
  const weekday = beijing.getUTCDay()
  if (weekday === 0 || weekday === 6) return 'offPeak'
  if (config.holidaySet.has(beijing.toISOString().slice(0, 10))) return 'offPeak'
  const minutes = beijing.getUTCHours() * 60 + beijing.getUTCMinutes()
  return (minutes >= 9 * 60 && minutes < 12 * 60) || (minutes >= 14 * 60 && minutes < 18 * 60) ? 'peak' : 'offPeak'
}

function readRoute(provider, model) {
  if (typeof provider !== 'string' || typeof model !== 'string') return null
  const cleanProvider = provider.trim()
  const cleanModel = model.trim()
  if (cleanProvider === '' || cleanModel === '') return null
  return { provider: cleanProvider, model: cleanModel }
}

function sameRoute(left, right) {
  if (left === null && right === null) return true
  return left !== null && right !== null && left.provider === right.provider && left.model === right.model
}

function routeKey(route) {
  return JSON.stringify([route.provider, route.model])
}

function createRouteEntry(route) {
  return { provider: route.provider, model: route.model, peak: zeroTier(), offPeak: zeroTier() }
}

function readCount(value) {
  return isCount(value) ? value : null
}

/** Read one provider usage sample into disjoint billing buckets. */
function bucketsFromUsage(usage) {
  if (!isPlainObject(usage)) return null
  const inputTokens = readCount(usage.inputTokens)
  const outputTokens = readCount(usage.outputTokens)
  if (inputTokens === null || outputTokens === null) return null
  const cacheReadTokens = usage.cacheReadTokens === undefined ? 0 : readCount(usage.cacheReadTokens)
  const cacheWriteTokens = usage.cacheWriteTokens === undefined ? 0 : readCount(usage.cacheWriteTokens)
  if (cacheReadTokens === null || cacheWriteTokens === null) return null
  return { inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens }
}

function lastStreamChunk(stream, type) {
  if (!Array.isArray(stream)) return undefined
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record = stream[index]
    if (record !== null && typeof record === 'object' && record.type === 'chunk'
      && record.chunk !== null && typeof record.chunk === 'object' && record.chunk.type === type) {
      return record.chunk
    }
  }
  return undefined
}

/** Same precedence as the built-in tokenUsage projection. */
function usageOf(event) {
  if (event.type === 'assistant/message' && event.data.usage !== undefined) return event.data.usage
  if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return undefined
  return lastStreamChunk(event.data.stream, 'usage')?.usage
}

function updateDraftTier(draft, key, route, tier, delta, requestDelta) {
  const previousEntry = Object.hasOwn(draft.buckets, key) ? draft.buckets[key] : undefined
  const source = previousEntry === undefined ? createRouteEntry(route) : previousEntry
  const nextEntry = { ...source, peak: { ...source.peak }, offPeak: { ...source.offPeak } }
  const slot = { buckets: { ...source[tier].buckets }, requests: source[tier].requests + requestDelta }
  if (slot.requests < 0) throw new Error('dafeiyu-token-cost: negative request count')
  for (const bucket of BUCKET_KEYS) {
    const value = slot.buckets[bucket] + delta[bucket]
    if (value < 0) throw new Error('dafeiyu-token-cost: negative token bucket')
    slot.buckets[bucket] = value
  }
  nextEntry[tier] = slot
  draft.buckets[key] = nextEntry
}

function applySample(state, event, usage, config) {
  const buckets = bucketsFromUsage(usage)
  if (buckets === null) return state
  const turn = readCount(event.data.turn)
  const step = readCount(event.data.step)
  if (turn === null || step === null) return state

  const route = state.route ?? UNKNOWN_ROUTE
  const key = routeKey(route)
  const tier = classifyTier(event.time, config)
  const previous = state.last !== null && state.last.turn === turn && state.last.step === step ? state.last : null
  const closesAttempt = event.type === 'assistant/attempt' && lastStreamChunk(event.data.stream, 'finish') !== undefined
  const nextLast = closesAttempt ? null : { turn, step, routeKey: key, tier, buckets: { ...buckets } }

  if (previous !== null && previous.routeKey === key && previous.tier === tier && bucketEquals(previous.buckets, buckets)) {
    if (nextLast !== null && state.last !== null
      && state.last.turn === nextLast.turn && state.last.step === nextLast.step
      && state.last.routeKey === nextLast.routeKey && state.last.tier === nextLast.tier) {
      return state
    }
    return { ...state, last: nextLast }
  }

  const draft = {
    ...state,
    totals: { ...state.totals },
    buckets: { ...state.buckets },
    last: nextLast,
  }
  if (previous !== null) {
    const negative = zeroBuckets()
    for (const bucket of BUCKET_KEYS) negative[bucket] = -previous.buckets[bucket]
    updateDraftTier(draft, previous.routeKey, UNKNOWN_ROUTE, previous.tier, negative, -1)
  }
  updateDraftTier(draft, key, route, tier, buckets, 1)
  addBuckets(draft.totals, buckets)
  if (previous !== null) addBuckets(draft.totals, {
    inputTokens: -previous.buckets.inputTokens,
    cacheReadTokens: -previous.buckets.cacheReadTokens,
    cacheWriteTokens: -previous.buckets.cacheWriteTokens,
    outputTokens: -previous.buckets.outputTokens,
  })
  let totalTokens = 0
  for (const bucket of BUCKET_KEYS) totalTokens += draft.totals[bucket]
  draft.totals.totalTokens = totalTokens
  if (previous === null) draft.totals.requests += 1
  return draft
}

function applyEvent(state, event, config) {
  if (event.type === 'llm/retry-started') {
    if (state.last === null || event.data?.turn !== state.last.turn || event.data?.step !== state.last.step) return state
    return { ...state, last: null }
  }

  let base = state
  if (event.type === 'request/header') {
    const route = readRoute(event.data?.header?.config?.provider, event.data?.header?.config?.model)
    if (route !== null && !sameRoute(state.route, route)) base = { ...state, route }
  } else if (event.type === 'request/context') {
    const route = readRoute(event.data?.provider, event.data?.model)
    if (route !== null && !sameRoute(state.route, route)) base = { ...state, route }
  } else if (event.type === 'assistant/message') {
    const route = readRoute(event.data?.message?.source?.provider, event.data?.message?.source?.model)
    if (route !== null && !sameRoute(state.route, route)) base = { ...state, route }
  }

  if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return base
  const usage = usageOf(event)
  if (usage === undefined) return base
  return applySample(base, event, usage, config)
}

function zeroTotals() {
  return { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0, totalTokens: 0, requests: 0 }
}

function zeroCosts() {
  return { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0, totalTokens: 0 }
}

function ratesForRoute(config, route) {
  if (route.provider !== '' && route.model !== '') {
    const qualified = `${route.provider}/${route.model}`
    if (Object.hasOwn(config.models, qualified)) return config.models[qualified]
  }
  if (route.model !== '' && Object.hasOwn(config.models, route.model)) return config.models[route.model]
  return null
}

function costOf(buckets, rate) {
  return (
    buckets.inputTokens * rate.input
    + buckets.cacheReadTokens * rate.cacheRead
    + buckets.cacheWriteTokens * rate.cacheWrite
    + buckets.outputTokens * rate.output
  ) / RATE_UNIT
}

/** Compute the client-facing totals and cost breakdown from folded state. */
export function computeView(state, config) {
  const costs = zeroCosts()
  const priced = { tokens: 0, requests: 0 }
  const unpriced = { tokens: 0, requests: 0 }
  const models = []

  for (const entry of Object.values(state.buckets)) {
    const tokens = zeroBuckets()
    let requests = 0
    for (const tier of TIERS) {
      addBuckets(tokens, entry[tier].buckets)
      requests += entry[tier].requests
    }
    let totalTokens = 0
    for (const bucket of BUCKET_KEYS) totalTokens += tokens[bucket]
    const rates = ratesForRoute(config, entry)
    const isPriced = rates !== null
    let modelCost = null
    if (isPriced) {
      let amount = 0
      for (const tier of TIERS) {
        const bucket = entry[tier].buckets
        const rate = rates[tier]
        const tierCost = costOf(bucket, rate)
        amount += tierCost
        costs.inputTokens += bucket.inputTokens * rate.input / RATE_UNIT
        costs.cacheReadTokens += bucket.cacheReadTokens * rate.cacheRead / RATE_UNIT
        costs.cacheWriteTokens += bucket.cacheWriteTokens * rate.cacheWrite / RATE_UNIT
        costs.outputTokens += bucket.outputTokens * rate.output / RATE_UNIT
      }
      costs.totalTokens += amount
      priced.tokens += totalTokens
      priced.requests += requests
      modelCost = amount
    } else {
      unpriced.tokens += totalTokens
      unpriced.requests += requests
    }
    if (requests > 0) {
      models.push({
        provider: entry.provider,
        model: entry.model,
        priced: isPriced,
        cost: modelCost,
        requests,
        tokens: { ...tokens, totalTokens },
      })
    }
  }

  models.sort((left, right) => right.tokens.totalTokens - left.tokens.totalTokens
    || left.provider.localeCompare(right.provider)
    || left.model.localeCompare(right.model))

  return {
    version: VIEW_VERSION,
    currencySymbol: config.currencySymbol,
    pricingMode: config.pricingMode,
    totals: { ...state.totals },
    costs,
    priced,
    unpriced,
    models,
    complete: unpriced.tokens === 0,
  }
}

function validateRouteShape(route) {
  if (!isPlainObject(route) || !hasExactKeys(route, ['provider', 'model'])) return false
  return typeof route.provider === 'string' && typeof route.model === 'string'
}

function validateBucketsShape(buckets) {
  if (!isPlainObject(buckets) || !hasExactKeys(buckets, BUCKET_KEYS)) return false
  return BUCKET_KEYS.every(key => isCount(buckets[key]))
}

function validateState(value) {
  if (!isPlainObject(value) || !hasExactKeys(value, ['totals', 'buckets', 'last', 'route'])) {
    throw new TypeError('state shape is invalid')
  }
  const { totals, buckets, last, route } = value
  if (!isPlainObject(totals) || !hasExactKeys(totals, [...BUCKET_KEYS, 'totalTokens', 'requests'])) {
    throw new TypeError('state totals are invalid')
  }
  if (!BUCKET_KEYS.every(key => isCount(totals[key])) || !isCount(totals.totalTokens) || !isCount(totals.requests)) {
    throw new TypeError('state totals contain invalid counts')
  }
  if (!isPlainObject(buckets)) throw new TypeError('state buckets are invalid')

  const summed = zeroBuckets()
  let summedRequests = 0
  for (const [key, entry] of Object.entries(buckets)) {
    if (!isPlainObject(entry) || !hasExactKeys(entry, ['provider', 'model', 'peak', 'offPeak'])) {
      throw new TypeError('state route bucket is invalid')
    }
    if (!validateRouteShape({ provider: entry.provider, model: entry.model })) {
      throw new TypeError('state route identity is invalid')
    }
    if (key !== routeKey({ provider: entry.provider, model: entry.model })) {
      throw new TypeError('state route key does not match its identity')
    }
    for (const tier of TIERS) {
      const slot = entry[tier]
      if (!isPlainObject(slot) || !hasExactKeys(slot, ['buckets', 'requests']) || !validateBucketsShape(slot.buckets) || !isCount(slot.requests)) {
        throw new TypeError('state tier bucket is invalid')
      }
      addBuckets(summed, slot.buckets)
      summedRequests += slot.requests
    }
  }
  if (!bucketEquals(summed, totals) || summedRequests !== totals.requests) {
    throw new TypeError('state totals do not match route buckets')
  }
  if (totals.totalTokens !== BUCKET_KEYS.reduce((sum, key) => sum + totals[key], 0)) {
    throw new TypeError('state totalTokens does not match its buckets')
  }
  if (route !== null && !validateRouteShape(route)) throw new TypeError('state current route is invalid')
  if (last !== null) {
    if (!isPlainObject(last) || !hasExactKeys(last, ['turn', 'step', 'routeKey', 'tier', 'buckets'])) {
      throw new TypeError('state last slot is invalid')
    }
    if (!isCount(last.turn) || !isCount(last.step) || !validateBucketsShape(last.buckets) || !TIERS.includes(last.tier)) {
      throw new TypeError('state last slot fields are invalid')
    }
    if (typeof last.routeKey !== 'string' || !Object.hasOwn(buckets, last.routeKey)) {
      throw new TypeError('state last slot references an unknown route')
    }
    const slot = buckets[last.routeKey][last.tier]
    if (slot.requests < 1 || !BUCKET_KEYS.every(key => slot.buckets[key] >= last.buckets[key])) {
      throw new TypeError('state last slot exceeds its route bucket')
    }
  }
}

function validateViewCounts(value, keys) {
  if (!isPlainObject(value) || !hasExactKeys(value, keys)) return false
  return keys.every(key => isCount(value[key]))
}

function validateView(value) {
  if (!isPlainObject(value) || !hasExactKeys(value, [
    'version', 'currencySymbol', 'pricingMode', 'totals', 'costs', 'priced', 'unpriced', 'models', 'complete',
  ])) throw new TypeError('view shape is invalid')
  if (value.version !== VIEW_VERSION || !PRICING_MODES.includes(value.pricingMode) || typeof value.currencySymbol !== 'string'
    || value.currencySymbol === '' || typeof value.complete !== 'boolean') {
    throw new TypeError('view header is invalid')
  }
  if (!validateViewCounts(value.totals, [...BUCKET_KEYS, 'totalTokens', 'requests'])) {
    throw new TypeError('view totals are invalid')
  }
  if (!isPlainObject(value.costs) || !hasExactKeys(value.costs, [...BUCKET_KEYS, 'totalTokens'])
    || !Object.values(value.costs).every(isNonNegativeNumber)) {
    throw new TypeError('view costs are invalid')
  }
  for (const group of ['priced', 'unpriced']) {
    if (!validateViewCounts(value[group], ['tokens', 'requests'])) throw new TypeError(`view ${group} is invalid`)
  }
  if (!Array.isArray(value.models)) throw new TypeError('view models are invalid')
  for (const sheet of value.models) {
    if (!isPlainObject(sheet) || !hasExactKeys(sheet, ['provider', 'model', 'priced', 'cost', 'requests', 'tokens'])) {
      throw new TypeError('view model entry is invalid')
    }
    if (typeof sheet.provider !== 'string' || typeof sheet.model !== 'string' || typeof sheet.priced !== 'boolean'
      || !isCount(sheet.requests) || !validateViewCounts(sheet.tokens, [...BUCKET_KEYS, 'totalTokens'])) {
      throw new TypeError('view model entry fields are invalid')
    }
    if (sheet.priced ? !isNonNegativeNumber(sheet.cost) : sheet.cost !== null) {
      throw new TypeError('view model price state is invalid')
    }
  }
}

function makeSchema(validate, label) {
  return {
    parse(value) {
      try {
        validate(value)
      } catch (error) {
        throw new TypeError(`${label}: ${error instanceof Error ? error.message : String(error)}`)
      }
      return JSON.parse(JSON.stringify(value))
    },
  }
}

/**
 * Build the session projection definition. Exported for offline tests.
 * @param {unknown} rawConfig - plugin row config.
 * @returns {object} projection definition for ctx.sessionProjections.register.
 */
export function createTokenCostProjection(rawConfig) {
  const config = normalizeConfig(rawConfig)
  const stateSchema = makeSchema(validateState, 'dafeiyu-token-cost state')
  const viewSchema = makeSchema(validateView, 'dafeiyu-token-cost view')
  let previousKey = null
  let previousView = null
  const viewCache = new WeakMap()

  function view(state) {
    const cached = viewCache.get(state)
    if (cached !== undefined) return cached
    const computed = computeView(state, config)
    const key = JSON.stringify(computed)
    const stable = key === previousKey ? previousView : computed
    if (stable === computed) {
      previousKey = key
      previousView = computed
    }
    viewCache.set(state, stable)
    return stable
  }

  return {
    key: PROJECTION_KEY,
    stateVersion: STATE_VERSION,
    stateSchema,
    init: () => ({ totals: zeroTotals(), buckets: {}, last: null, route: null }),
    apply: (state, event) => applyEvent(state, event, config),
    wire: { viewSchema, view, summary: false },
  }
}

/**
 * Register the projection on this plugin's fiber; unloading removes it.
 * @param {object} ctx - Host plugin context.
 * @param {unknown} config - row config from the bundle/profile patch.
 */
export async function apply(ctx, config) {
  const definition = createTokenCostProjection(config)
  await ctx.sessionProjections.register(definition)
}
