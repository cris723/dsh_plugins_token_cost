# 会话 Token 与费用

把输入框下方原本的 Token 用量胶囊升级成一个更完整的小胶囊：同时显示当前会话的总 Token 和按 API 牌价折算的预估费用。点开就能看到缓存命中率、四类用量的 Token 数、各自费用，以及按模型拆分的明细。它占用的是原来那一格，不会在统计行里多挤进一项。

## 从 GitHub 安装

仓库根目录就是 DSH 插件包：[cris723/dsh_plugins_token_cost](https://github.com/cris723/dsh_plugins_token_cost)。

1. 打开 DSH 的「插件」页，点「添加插件」→「安装第三方插件」。
2. 在包名或 Git 地址输入框里填入 `https://github.com/cris723/dsh_plugins_token_cost`（也可以填 `github:cris723/dsh_plugins_token_cost`）。
3. 保持启用并点「安装」。安装完成后，任意有模型用量的会话都会在输入框下方显示合并后的用量与费用胶囊。

要求 DSH `^0.4.0-alpha.2`；仓库根目录的 `package.json` 已声明 `dsh.bundle.patch`，`index.js`、`client.js` 和 `cordis.patch.yml` 全部随仓库提供，不需要构建，也没有第三方运行时依赖。

## 怎么用

- 打开任意有模型用量的会话，输入框下方原来的用量胶囊会显示成 `8.95M tok · 预估 ¥0.711` 这样的合计；它替换的是内置 `usage` 控件，左边的轮次/速度、右边的朗读开关和上下文占用环都保持原样。
- 点一下胶囊，弹出「会话 Token 与费用」明细：
  - 顶部是预估费用和总 Token（含千分位精确值）；总 Token 下方同时显示约数和缓存命中率。
  - 「用量明细」列出**输入 · 缓存未命中**、**输入 · 缓存命中**、**输入 · 缓存写入**、**输出**，各自带 Token 数和折算费用，最后一行是总计。
  - 「按模型」列出本会话每个模型（`provider / model`）的 Token 与费用；未收录的模型会标成「未配置单价」，不计入金额，并在上方显示未计价 Token 数。
  - 底部注明计价模式、货币单位和「按调用时间与模型估算，非实际账单」。
- 再次点击胶囊、点击关闭按钮、点击面板外或按 `Esc` 都会关闭弹窗；键盘打开弹窗后焦点会进入弹窗，按 `Esc` 或关闭按钮关闭时回到胶囊。切换会话时自动收起；没有用量时不显示胶囊。
- 明细随会话日志实时更新，刷新、重开或恢复会话后仍按整份日志重算，不受聊天记录分页、压缩影响。

## 数据口径

- Token 来自会话日志里模型返回的 `usage`，由 Host 端会话投影汇总，不估算、不补数、不修改会话，也不发任何网络请求。
- 总计 = 输入（缓存未命中，`inputTokens`） + 输入（缓存命中，`cacheReadTokens`） + 输入（缓存写入，`cacheWriteTokens`） + 输出（`outputTokens`）。`reasoningTokens` 已包含在输出里，不会再重复相加；输入里的三种缓存桶互不重叠。
- 重试与中间样本的处理和 DSH 内置 `tokenUsage` 投影一致：同一步里尚未结算的临时样本会被后一次上报替换，重试或已经带 `finish` 的尝试继续累加，不重复计费。
- 只统计当前会话日志里的模型 Token 调用；独立子代理会话、Compaction 估算、TTS、搜索、文件解析等不在这里计费。
- 按**调用记录写入日志的时间**判断峰谷时段；极少数跨峰谷边界的请求可能有一分钟的归属误差，所以结果标注为「预估」。

## 内置 API 牌价（2026-12-26 查阅）

来源：[DeepSeek API 官方模型与价格页](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)。单位为人民币元 / 百万 tokens：

| 模型 | 时段 | 输入（缓存命中） | 输入（缓存未命中） | 输出 |
| --- | --- | ---: | ---: | ---: |
| `deepseek-flash` | 高峰 | 0.04 | 2 | 8 |
| `deepseek-flash` | 空闲 | 0.02 | 1 | 4 |
| `deepseek-v4-pro` | 高峰 | 0.30 | 9 | 27 |
| `deepseek-v4-pro` | 空闲 | 0.15 | 4.5 | 13.5 |

- 官方页注明旧模型名 `deepseek-v4-flash`、`deepseek-v4-flash-vision-exp` 仍按 Flash 价格计费，所以内置表也收录了这两个别名，价格与 `deepseek-flash` 相同。
- 缓存写入默认单价为 0（DeepSeek 当前不单独收缓存写入费）；其他供应商如有缓存写入费，请在配置里填写 `cacheWrite`。
- 北京时间周一至周五 09:00–12:00、14:00–18:00 为高峰，其余时段、周末及中国法定节假日全天为空闲。内置了官方通知里的 2026、2027 年法定节假日日期（[2026 年通知](https://www.gov.cn/gongbao/2025/issue_12406/202511/content_7048922.html)、[2027 年通知](https://www.gov.cn/zhengce/content/202611/content_7085101.htm)）；调休上班的周末仍按官方措辞算空闲。
- 2028 年及以后，未配置 `holidays` 时只按「工作日 + 时段」判断，节假日当天会暂时按高峰价估算；届时请更新 `holidays`，或把 `pricingMode` 固定成 `offPeak` / `peak`。
- `deepseek-account` 登录账号、API Key、套餐折扣等实际结算方式由 DSH / DeepSeek 决定；本插件只是用模型名对应的 API 牌价做估算，不是账单。页面单价也可能调整，请以官方页面为准并更新配置。

## 修改单价与计价方式

本插件没有在界面里改价的入口；单价来自插件行配置。请编辑当前 profile 的用户 patch 文件（Windows 桌面配置为 `%USERPROFILE%\.dsh\profiles\<profile>\cordis.patch.yml`，本机当前是 `desktop`），加入或修改：

```yaml
- id: dafeiyu-token-cost
  name: "@local/dsh-dafeiyu-token-cost"
  config:
    pricingMode: auto          # auto：按北京时间自动分峰谷；peak：全部按高峰；offPeak：全部按空闲
    currencySymbol: "¥"
    models:
      deepseek-flash:          # 覆盖内置模型时，只写要改的档位/字段，其余沿用内置值
        peak:
          output: 10
      deepseek-v4-pro:
        peak: { input: 9, cacheRead: 0.3, cacheWrite: 0, output: 27 }
        offPeak: { input: 4.5, cacheRead: 0.15, cacheWrite: 0, output: 13.5 }
      "openrouter/deepseek/deepseek-chat":   # 新模型可写 "provider/model" 或只写模型名
        peak: { input: 0.5, cacheRead: 0.1, output: 2 }   # 新模型只写一个档位时，另一档自动相同
        # offPeak 可省略；cacheWrite 可省略，默认 0
    # holidays: ["2028-01-01"]  # 可选；一旦提供就替换内置 2026–2027 节假日列表
```

字段说明：

- `models` 会与内置价目合并。键可以是 `模型名`（所有供应商共用）或 `provider/模型名`（更具体，优先级更高，例如 `openrouter/deepseek/deepseek-chat`）。
- 覆盖已有模型时，`peak` / `offPeak` 下只写想改的字段即可，未写的沿用内置值。新增模型至少写 `input`、`cacheRead`、`output`（`cacheWrite` 默认 0）；可以只写一个档位，另一档自动相同。
- 单价为非负有限数字，单位是 `currencySymbol` / 百万 tokens。`currencySymbol` 最长 8 个字符，只改变显示的货币符号，不做汇率换算；请保证所有单价与符号属于同一币种。
- `holidays` 是 `YYYY-MM-DD` 数组，用来覆盖内置节假日列表；不写或写 `null` 时使用内置列表，写 `[]` 表示不把任何日期当节假日。
- 配置改了之后，如果 DSH 没有自动重载，在「插件」里关开一次「会话 Token 与费用」即可按新价目重算历史会话。所有价格都以当前配置为准，不保存历史价目快照。

## 显示与语言

- 沿用 DSH 的明暗主题和排版：只使用 `--dsw-alias-*` 主题色，居中在输入框下方 dock，弹窗采用与内置统计相同的锚定定位和窄窗回退。
- 胶囊通过 `conversation.composer.dock` 的受支持同 id 覆盖机制（`id: usage`、`order: 1`、`priority: -1`）替换内置 `usage` 控件；缓存命中率移到了弹窗顶部，原有分类明细保留，并新增每类费用、按模型和未计价提示。DSH 更新该控件后如出现不兼容，禁用本插件即可恢复内置胶囊。
- 跟随 DSH 语言：内置简体中文与英文；其它语言回退英文。打开插件详情可看到本说明。

## 开发与验证

- Host：`index.js` 导出 `apply`、`normalizeConfig`、`classifyTier`、`computeView`、`createTokenCostProjection`，不依赖第三方包；`createTokenCostProjection` 便于离线测试折叠。
- Client：`client.js` 只从浏览器模块表取 `react`，通过 `useProjection('dafeiyuTokenCost')` 读取 Host 已算好的数据，通过 `conversation.composer.dock` 的 `id: usage` / `order: 1` / `priority: -1` 替换内置用量胶囊。
- 测试：`node test/projection.test.mjs`（在桌面版附带的 Node 中用 `ELECTRON_RUN_AS_NODE=1` 运行同样适用）。覆盖峰谷/节假日边界、重试替换、多模型与未计价、配置覆盖与校验、状态/视图校验及引用稳定性。

## 停用

在「插件」里关掉「会话 Token 与费用」即可：本插件的胶囊、弹窗、样式和 `dafeiyuTokenCost` 投影一并卸载，内置的 Token 用量胶囊自动恢复；不会修改任何会话数据。
