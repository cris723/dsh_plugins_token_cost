window.__ModuleLoader__.load({
  id: '@local/dsh-dafeiyu-token-cost',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const NS = 'dafeiyu-token-cost';
    const PROJECTION_KEY = 'dafeiyuTokenCost';

    const zh = {
      'pill.prefix': '预估 {cost}',
      'pill.partialPrefix': '预估 {cost}+',
      'pill.unpriced': '未计价',
      'tokens.compact': '{value} tok',
      'pill.aria': '本会话共 {tokens} tokens，预估费用 {cost}；点击查看用量与费用明细',
      'pill.ariaPartial': '本会话共 {tokens} tokens，已计价部分预估费用 {cost}，部分模型未配置单价；点击查看明细',
      'pill.ariaUnpriced': '本会话共 {tokens} tokens，模型单价尚未配置；点击查看明细',
      'dialog.title': '会话 Token 与费用',
      'dialog.close': '关闭',
      'summary.cost': '预估费用',
      'summary.tokens': '总 Token',
      'summary.basisPriced': '按所配置的 API 单价估算',
      'summary.basisPartial': '仅已计价部分',
      'summary.basisNone': '尚未配置可用单价',
      'summary.compactTokens': '约 {value}',
      'summary.tokensAndCache': '约 {value} · 缓存命中 {percent}',
      'table.caption': 'Token 用量明细',
      'table.tokens': 'Tokens',
      'table.cost': '费用',
      'table.costPartial': '已计价费用',
      'value.unavailable': '—',
      'bucket.input': '输入 · 缓存未命中',
      'bucket.cacheRead': '输入 · 缓存命中',
      'bucket.cacheWrite': '输入 · 缓存写入',
      'bucket.output': '输出',
      'bucket.total': '总计',
      'models.title': '按模型',
      'model.unknown': '未知模型',
      'model.unpriced': '未配置单价',
      'model.tokens': '{tokens} tokens',
      'warning.unpriced': '另有 {tokens} tokens 来自未配置单价的模型，未计入预估费用。',
      'warning.allUnpriced': '本会话的 {tokens} tokens 来自未配置单价的模型，均未计入预估费用。',
      'footer.note': '按调用时间与模型估算，非实际账单；单价可在插件配置中修改。',
      'footer.unit': '单位：{symbol} / 百万 tokens',
      'mode.auto': '峰谷自动（北京时间）',
      'mode.peak': '固定按高峰价',
      'mode.offPeak': '固定按空闲价',
    };

    const en = {
      'pill.prefix': 'est. {cost}',
      'pill.partialPrefix': 'est. {cost}+',
      'pill.unpriced': 'Unpriced',
      'tokens.compact': '{value} tok',
      'pill.aria': '{tokens} tokens total, estimated cost {cost}; open usage and cost details',
      'pill.ariaPartial': '{tokens} tokens total, estimated cost {cost} for priced models only; some models have no price; open details',
      'pill.ariaUnpriced': '{tokens} tokens total; no model prices are configured; open details',
      'dialog.title': 'Session tokens & cost',
      'dialog.close': 'Close',
      'summary.cost': 'Estimated cost',
      'summary.tokens': 'Total tokens',
      'summary.basisPriced': 'At configured API rates',
      'summary.basisPartial': 'Priced models only',
      'summary.basisNone': 'No prices configured',
      'summary.compactTokens': '≈ {value}',
      'summary.tokensAndCache': '≈ {value} · cache hit {percent}',
      'table.caption': 'Token usage breakdown',
      'table.tokens': 'Tokens',
      'table.cost': 'Cost',
      'table.costPartial': 'Priced cost',
      'value.unavailable': '—',
      'bucket.input': 'Input · cache miss',
      'bucket.cacheRead': 'Input · cache hit',
      'bucket.cacheWrite': 'Input · cache write',
      'bucket.output': 'Output',
      'bucket.total': 'Total',
      'models.title': 'By model',
      'model.unknown': 'Unknown model',
      'model.unpriced': 'No price configured',
      'model.tokens': '{tokens} tokens',
      'warning.unpriced': '{tokens} tokens come from models without a configured price and are not included in the estimate.',
      'warning.allUnpriced': 'All {tokens} tokens come from models without a configured price and are excluded from the estimate.',
      'footer.note': 'Estimated from call time and model, not an actual bill. Change prices in the plugin configuration.',
      'footer.unit': 'Unit: {symbol} per million tokens',
      'mode.auto': 'Peak/off-peak auto (Beijing time)',
      'mode.peak': 'Fixed peak rates',
      'mode.offPeak': 'Fixed off-peak rates',
    };

    const CSS = [
      '.dftc-anchor{display:inline-flex;min-width:0;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));}',
      '.dftc-pill{display:inline-flex;align-items:center;gap:5px;box-sizing:border-box;max-width:100%;padding:1px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-variant-numeric:tabular-nums;line-height:inherit;white-space:nowrap;cursor:pointer;}',
      '.dftc-pill svg{flex:none;width:14px;height:14px;color:var(--dsw-alias-brand-primary);}',
      '.dftc-pill[aria-expanded="true"]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);}',
      '@media (hover:hover){.dftc-pill:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);}}',
      '.dftc-pill:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.dftc-pill-cost{font-weight:600;color:var(--dsw-alias-label-primary);}',
      '.dftc-pill-cost-warn{color:var(--dsw-alias-state-warn-primary);}',
      '.dftc-pill .dftc-pill-caret{width:11px;height:11px;margin-left:-1px;color:var(--dsw-alias-label-secondary);transition:transform .12s ease;}',
      '.dftc-pill[aria-expanded="true"] .dftc-pill-caret{color:var(--dsw-alias-label-primary);transform:rotate(180deg);}',
      '.dftc-pill-dot{width:3px;height:3px;flex:none;border-radius:50%;background:var(--dsw-alias-label-secondary);opacity:.55;}',
      '.dftc-pill-tokens{min-width:0;overflow:hidden;text-overflow:ellipsis;}',
      '.dftc-panel{position:fixed;z-index:1100;box-sizing:border-box;width:min(392px,calc(100vw - 24px));padding:16px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-overlay);box-shadow:0 12px 32px color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;cursor:default;text-align:left;max-height:calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top,12px)));overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:anchor(left);right:12px;position-try-fallbacks:--dftc-window,--dftc-below,--dftc-below-wide,--dftc-tall,--dftc-viewport;align-self:end;justify-self:start;height:fit-content;min-height:0;margin:0;}',
      '.dftc-panel:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}',
      '@position-try --dftc-window{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:12px;right:12px;margin:0;align-self:safe end;justify-self:safe end;}',
      '@position-try --dftc-below{top:calc(anchor(bottom) + 8px);bottom:12px;align-self:start;}',
      '@position-try --dftc-below-wide{top:calc(anchor(bottom) + 8px);bottom:12px;left:12px;right:12px;align-self:start;justify-self:safe end;}',
      '@position-try --dftc-tall{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:12px;left:anchor(left);right:12px;margin:0;align-self:safe start;justify-self:start;}',
      '@position-try --dftc-viewport{position-area:none;inset:max(12px,var(--dsh-frame-overlay-top,12px)) 12px 12px;margin:0;align-self:safe start;justify-self:safe end;}',
      '.dftc-head{display:flex;align-items:center;gap:6px;margin-bottom:12px;color:var(--dsw-alias-label-primary);}',
      '.dftc-head-icon{display:inline-flex;align-items:center;color:var(--dsw-alias-brand-primary);}',
      '.dftc-head-icon svg{width:16px;height:16px;}',
      '.dftc-title{flex:1;min-width:0;margin:0;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary);}',
      '.dftc-close{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;}',
      '.dftc-close svg{width:14px;height:14px;}',
      '@media (hover:hover){.dftc-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);}}',
      '.dftc-close:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.dftc-summary{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;padding:12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);}',
      '.dftc-metric{display:flex;flex-direction:column;min-width:0;}',
      '.dftc-metric-right{text-align:right;}',
      '.dftc-metric-label{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);}',
      '.dftc-metric-value{margin-top:2px;font-size:22px;font-weight:600;line-height:30px;letter-spacing:-.01em;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;}',
      '.dftc-metric-value-text{font-size:16px;line-height:30px;color:var(--dsw-alias-state-warn-primary);}',
      '.dftc-metric-note{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);}',
      '.dftc-section{margin-top:14px;}',
      '.dftc-section-title{margin:0 0 4px;font-size:11px;font-weight:600;line-height:16px;color:var(--dsw-alias-label-secondary);}',
      '.dftc-table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;}',
      '.dftc-table th,.dftc-table td{padding:5px 0;border:0;background:transparent;text-align:right;vertical-align:top;white-space:nowrap;}',
      '.dftc-table thead th{padding-top:2px;padding-bottom:4px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:11px;font-weight:400;color:var(--dsw-alias-label-secondary);}',
      '.dftc-table th:first-child,.dftc-table td:first-child{padding-right:12px;text-align:left;white-space:normal;}',
      '.dftc-table td:nth-child(2),.dftc-table th:nth-child(2){padding-left:8px;color:var(--dsw-alias-label-primary);}',
      '.dftc-table td:nth-child(3),.dftc-table th:nth-child(3){padding-left:16px;color:var(--dsw-alias-label-primary);}',
      '.dftc-table tbody th{font-weight:400;color:var(--dsw-alias-label-secondary);}',
      '.dftc-table tfoot th,.dftc-table tfoot td{padding-top:7px;border-top:1px solid var(--dsw-alias-border-l2);font-weight:600;color:var(--dsw-alias-label-primary);}',
      '.dftc-caption{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;}',
      '.dftc-warning{margin-top:8px;padding:7px 9px;border-radius:7px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-warn-primary);font-size:12px;line-height:18px;}',
      '.dftc-models{list-style:none;margin:2px 0 0;padding:0;}',
      '.dftc-model{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:5px 0;}',
      '.dftc-model + .dftc-model{border-top:1px solid var(--dsw-alias-border-l1);}',
      '.dftc-model-main{min-width:0;}',
      '.dftc-model-name{color:var(--dsw-alias-label-primary);font-weight:500;overflow-wrap:anywhere;}',
      '.dftc-model-tokens{margin-top:1px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;font-variant-numeric:tabular-nums;white-space:nowrap;}',
      '.dftc-model-cost{flex:none;color:var(--dsw-alias-label-primary);font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right;}',
      '.dftc-model-cost-unpriced{flex:none;max-width:130px;color:var(--dsw-alias-state-warn-primary);font-size:11px;line-height:18px;text-align:right;white-space:normal;}',
      '.dftc-foot{margin-top:12px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}',
      '.dftc-foot-line + .dftc-foot-line{margin-top:2px;}',
      '@media (prefers-reduced-motion:reduce){.dftc-pill,.dftc-pill .dftc-pill-caret,.dftc-close{transition:none;}}',
    ].join('\n');

    function formatExact(value) {
      return String(Math.round(Number.isFinite(value) ? Math.max(0, value) : 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    function formatCompact(value) {
      const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
      if (safe < 1_000) return String(Math.round(safe));
      const units = [[1_000_000_000, 'B'], [1_000_000, 'M'], [1_000, 'K']];
      for (const [divisor, suffix] of units) {
        if (safe < divisor) continue;
        const scaled = safe / divisor;
        const text = scaled >= 100 ? String(Math.round(scaled)) : String(Math.round(scaled * 10) / 10);
        return text + suffix;
      }
      return String(Math.round(safe));
    }

    function groupedFixed(value, decimals) {
      const [whole, fraction] = value.toFixed(decimals).split('.');
      const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return fraction === undefined ? grouped : grouped + '.' + fraction;
    }

    function formatMoney(value, symbol, compact) {
      const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
      if (safe === 0) return symbol + '0.00';
      if (safe < 0.0001) return '<' + symbol + '0.0001';
      if (compact) {
        const decimals = safe >= 1 ? 2 : safe >= 0.01 ? 3 : 4;
        return symbol + groupedFixed(safe, decimals);
      }
      return symbol + groupedFixed(safe, 4);
    }

    function roundedPercentUnits(cacheReadTokens, denominator, decimalPlaces) {
      const unitsPerPercent = decimalPlaces === 0 ? 1 : 10;
      const scale = unitsPerPercent * 100;
      const doubledScale = scale * 2;
      const denominatorQuotient = Math.floor(denominator / doubledScale);
      const denominatorRemainder = denominator % doubledScale;
      let lower = 0;
      let upper = scale;
      while (lower < upper) {
        const candidate = Math.floor((lower + upper + 1) / 2);
        const factor = candidate * 2 - 1;
        const threshold = factor * denominatorQuotient
          + Math.ceil(factor * denominatorRemainder / doubledScale);
        if (cacheReadTokens >= threshold) lower = candidate;
        else upper = candidate - 1;
      }
      return lower;
    }

    function displayPercentUnits(units, decimalPlaces) {
      if (decimalPlaces === 0) return String(units);
      const whole = Math.floor(units / 10);
      const tenths = units % 10;
      return tenths === 0 ? String(whole) : whole + '.' + tenths;
    }

    // Never rounds a partial cache hit up to 100%.
    function formatCacheHitPercent(cacheReadTokens, promptTokens) {
      if (promptTokens <= 0) return null;
      const missedInputTokens = promptTokens - cacheReadTokens;
      if (missedInputTokens <= 0) return '100%';
      const roundedUnits = roundedPercentUnits(cacheReadTokens, promptTokens, 0);
      if (roundedUnits < 100) return displayPercentUnits(roundedUnits, 0) + '%';
      let distinguishingPlaces = 1;
      let scaledDoubleGap = missedInputTokens * 200;
      const denominatorTens = Math.floor(promptTokens / 10);
      while (scaledDoubleGap <= denominatorTens) {
        scaledDoubleGap *= 10;
        distinguishingPlaces += 1;
      }
      const denominatorOnes = promptTokens % 10;
      let roundedLoss = 5;
      for (let loss = 1; loss < 5; loss += 1) {
        const factor = loss * 2 + 1;
        const threshold = factor * denominatorTens + Math.floor(factor * denominatorOnes / 10);
        if (scaledDoubleGap <= threshold) {
          roundedLoss = loss;
          break;
        }
      }
      return '99.' + '9'.repeat(distinguishingPlaces - 1) + String(10 - roundedLoss) + '%';
    }

    function modeLabel(mode, t) {
      if (mode === 'peak') return t('mode.peak');
      if (mode === 'offPeak') return t('mode.offPeak');
      return t('mode.auto');
    }

    function routeLabel(sheet, t) {
      const provider = typeof sheet.provider === 'string' ? sheet.provider.trim() : '';
      const model = typeof sheet.model === 'string' ? sheet.model.trim() : '';
      if (provider === '' && model === '') return t('model.unknown');
      if (provider === '') return model;
      if (model === '') return provider;
      return provider + ' / ' + model;
    }

    function CoinGlyph(props) {
      const size = props.size === undefined ? 14 : props.size;
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
      },
        h('circle', { cx: 8, cy: 8, r: 6.15 }),
        h('path', { d: 'M5.25 5.15 8 8.05l2.75-2.9' }),
        h('path', { d: 'M8 8.05v3.35' }),
        h('path', { d: 'M5.75 8.55h4.5' }),
        h('path', { d: 'M6.1 10.55h3.8' }),
      );
    }

    function CloseGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', 'aria-hidden': 'true',
      },
        h('path', { d: 'M4 4l8 8M12 4l-8 8' }),
      );
    }

    function TokenCostDock({ sessionId, useProjection, useDocumentPortal, t }) {
      const view = useProjection(PROJECTION_KEY);
      const Portal = useDocumentPortal();
      const [open, setOpen] = React.useState(false);
      const rootRef = React.useRef(null);
      const triggerRef = React.useRef(null);
      const panelRef = React.useRef(null);
      const restoreFocusRef = React.useRef(false);
      const rawId = React.useId().replace(/[^\w-]/g, '');
      const anchorName = '--dftc-cost-' + rawId;
      const titleId = 'dftc-title-' + rawId;
      const panelId = 'dftc-panel-' + rawId;
      const triggerId = 'dftc-pill-' + rawId;
      const hasUsage = view !== undefined && view.totals.totalTokens > 0;

      const closePopover = React.useCallback((restoreFocus) => {
        if (restoreFocus) {
          const active = document.activeElement;
          if (active === document.body || (panelRef.current !== null && panelRef.current.contains(active))) {
            restoreFocusRef.current = true;
          }
        }
        setOpen(false);
      }, []);

      React.useEffect(() => {
        if (open) {
          panelRef.current?.focus({ preventScroll: true });
          return undefined;
        }
        if (restoreFocusRef.current) {
          restoreFocusRef.current = false;
          triggerRef.current?.focus({ preventScroll: true });
        }
        return undefined;
      }, [open]);

      React.useEffect(() => {
        restoreFocusRef.current = false;
        setOpen(false);
      }, [sessionId]);

      React.useEffect(() => {
        if (!hasUsage && open) {
          restoreFocusRef.current = false;
          setOpen(false);
        }
      }, [hasUsage, open]);

      React.useEffect(() => {
        if (!open) return undefined;
        const inside = (target) => target instanceof Node
          && (rootRef.current?.contains(target) === true || panelRef.current?.contains(target) === true);
        const onPointerDown = (event) => {
          if (event.target instanceof Node && !inside(event.target)) closePopover(false);
        };
        const onClick = (event) => {
          if (event.target instanceof Node && !inside(event.target)) closePopover(false);
        };
        const onKeyDown = (event) => {
          if (event.key === 'Escape') closePopover(true);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('click', onClick, true);
        document.addEventListener('keydown', onKeyDown);
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true);
          document.removeEventListener('click', onClick, true);
          document.removeEventListener('keydown', onKeyDown);
        };
      }, [open, closePopover]);

      if (!hasUsage) return null;

      const { totals, costs, priced, unpriced, models, currencySymbol, complete, pricingMode } = view;
      const symbol = typeof currencySymbol === 'string' && currencySymbol !== '' ? currencySymbol : '¥';
      const tokenCompact = t('tokens.compact', { value: formatCompact(totals.totalTokens) });
      const tokenExact = formatExact(totals.totalTokens);
      const promptTokens = totals.inputTokens + totals.cacheReadTokens + totals.cacheWriteTokens;
      const cacheHitText = formatCacheHitPercent(totals.cacheReadTokens, promptTokens);
      const tokensNote = cacheHitText === null
        ? t('summary.compactTokens', { value: formatCompact(totals.totalTokens) })
        : t('summary.tokensAndCache', { value: formatCompact(totals.totalTokens), percent: cacheHitText });
      const hasPriced = priced.tokens > 0;
      let pillCost;
      let aria;
      if (!hasPriced) {
        pillCost = t('pill.unpriced');
        aria = t('pill.ariaUnpriced', { tokens: tokenExact });
      } else {
        const shortCost = formatMoney(costs.totalTokens, symbol, true);
        pillCost = complete ? t('pill.prefix', { cost: shortCost }) : t('pill.partialPrefix', { cost: shortCost });
        aria = complete
          ? t('pill.aria', { cost: shortCost, tokens: tokenExact })
          : t('pill.ariaPartial', { cost: shortCost, tokens: tokenExact });
      }

      const dialogCost = hasPriced
        ? formatMoney(costs.totalTokens, symbol, false) + (complete ? '' : '+')
        : t('model.unpriced');
      const costBasis = hasPriced
        ? (complete ? t('summary.basisPriced') : t('summary.basisPartial'))
        : t('summary.basisNone');
      const breakdownRows = [
        { key: 'input', label: t('bucket.input'), tokens: totals.inputTokens, cost: costs.inputTokens },
        { key: 'cacheRead', label: t('bucket.cacheRead'), tokens: totals.cacheReadTokens, cost: costs.cacheReadTokens },
        { key: 'cacheWrite', label: t('bucket.cacheWrite'), tokens: totals.cacheWriteTokens, cost: costs.cacheWriteTokens },
        { key: 'output', label: t('bucket.output'), tokens: totals.outputTokens, cost: costs.outputTokens },
      ];
      const costHeader = hasPriced && !complete ? t('table.costPartial') : t('table.cost');
      const unavailable = t('value.unavailable');

      const panel = h('div', {
        ref: panelRef,
        id: panelId,
        className: 'dftc-panel',
        role: 'dialog',
        'aria-labelledby': titleId,
        tabIndex: -1,
        style: { positionAnchor: anchorName },
      },
        h('div', { className: 'dftc-head' },
          h('span', { className: 'dftc-head-icon' }, h(CoinGlyph, { size: 16 })),
          h('h2', { id: titleId, className: 'dftc-title' }, t('dialog.title')),
          h('button', {
            type: 'button',
            className: 'dftc-close',
            'aria-label': t('dialog.close'),
            title: t('dialog.close'),
            onClick: () => { closePopover(true); },
          }, h(CloseGlyph)),
        ),
        h('div', { className: 'dftc-summary' },
          h('div', { className: 'dftc-metric' },
            h('span', { className: 'dftc-metric-label' }, t('summary.cost')),
            h('span', { className: 'dftc-metric-value' + (hasPriced ? '' : ' dftc-metric-value-text') }, dialogCost),
            h('span', { className: 'dftc-metric-note' }, costBasis),
          ),
          h('div', { className: 'dftc-metric dftc-metric-right' },
            h('span', { className: 'dftc-metric-label' }, t('summary.tokens')),
            h('span', { className: 'dftc-metric-value' }, tokenExact),
            h('span', { className: 'dftc-metric-note' }, tokensNote),
          ),
        ),
        h('div', { className: 'dftc-section' },
          h('table', { className: 'dftc-table' },
            h('caption', { className: 'dftc-caption' }, t('table.caption')),
            h('thead', null,
              h('tr', null,
                h('th', { scope: 'col' }, ''),
                h('th', { scope: 'col' }, t('table.tokens')),
                h('th', { scope: 'col' }, costHeader),
              ),
            ),
            h('tbody', null,
              breakdownRows.map(row => h('tr', { key: row.key },
                h('th', { scope: 'row' }, row.label),
                h('td', null, formatExact(row.tokens)),
                h('td', null, hasPriced ? formatMoney(row.cost, symbol, false) : unavailable),
              )),
            ),
            h('tfoot', null,
              h('tr', null,
                h('th', { scope: 'row' }, t('bucket.total')),
                h('td', null, tokenExact),
                h('td', null, hasPriced ? formatMoney(costs.totalTokens, symbol, false) + (complete ? '' : '+') : unavailable),
              ),
            ),
          ),
          unpriced.tokens > 0
            ? h('div', { className: 'dftc-warning', role: 'note' },
              t(hasPriced ? 'warning.unpriced' : 'warning.allUnpriced', { tokens: formatExact(unpriced.tokens) }))
            : null,
        ),
        h('div', { className: 'dftc-section' },
          h('h3', { className: 'dftc-section-title' }, t('models.title')),
          h('ul', { className: 'dftc-models' },
            models.map((sheet, index) => h('li', { key: sheet.provider + '\u0000' + sheet.model + '\u0000' + String(index), className: 'dftc-model' },
              h('div', { className: 'dftc-model-main' },
                h('div', { className: 'dftc-model-name' }, routeLabel(sheet, t)),
                h('div', { className: 'dftc-model-tokens' }, t('model.tokens', { tokens: formatCompact(sheet.tokens.totalTokens) })),
              ),
              sheet.priced
                ? h('span', { className: 'dftc-model-cost' }, formatMoney(sheet.cost, symbol, false))
                : h('span', { className: 'dftc-model-cost-unpriced' }, t('model.unpriced')),
            )),
          ),
        ),
        h('div', { className: 'dftc-foot' },
          h('div', { className: 'dftc-foot-line' }, t('footer.note')),
          h('div', { className: 'dftc-foot-line' }, modeLabel(pricingMode, t) + ' · ' + t('footer.unit', { symbol })),
        ),
      );

      return h('span', { ref: rootRef, style: { anchorName }, className: 'dftc-anchor' },
        h('button', {
          ref: triggerRef,
          id: triggerId,
          type: 'button',
          className: 'dftc-pill',
          'aria-label': aria,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-controls': panelId,
          title: aria,
          onClick: () => {
            if (open) closePopover(false);
            else setOpen(true);
          },
        },
          h('span', { className: 'dftc-pill-tokens' }, tokenCompact),
          h('span', { className: 'dftc-pill-dot', 'aria-hidden': 'true' }),
          h('span', { className: 'dftc-pill-cost' + (hasPriced ? '' : ' dftc-pill-cost-warn') }, pillCost),
          h('svg', {
            className: 'dftc-pill-caret', viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor',
            strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
          }, h('path', { d: 'M3 4.5 6 7.5 9 4.5' })),
        ),
        open ? h(Portal, null, panel) : null,
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const style = document.createElement('style');
          style.setAttribute('data-dafeiyu-token-cost', 'style');
          style.textContent = CSS;
          document.head.appendChild(style);
          return () => { style.remove(); };
        }, 'dafeiyu-token-cost: styles');
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dafeiyu-token-cost: locales');

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'usage',
          order: 1,
          // Shadow the built-in usage pill so the combined reading replaces it instead of squeezing the dock.
          priority: -1,
          locale: NS,
        }, TokenCostDock));
      },
    };
  },
});
