// portfolioCalculator.js
// ポートフォリオの集計・期待リターン＆標準偏差（相関考慮）＆暴落試算・
// 目標配分とのギャップ分析・ノーセル/フルリバランス計算を担う純粋関数モジュール。

import {
  ASSET_CLASSES,
  ASSET_CLASS_MAP,
  ASSET_GROUPS,
  ACCOUNT_TYPES,
} from './assetClasses.js'

/**
 * 2つの資産クラス間の簡易長期相関係数を返す（ポートフォリオ分散効果の概算用）
 */
function getCorrelation(classA, classB) {
  if (classA.id === classB.id) return 1.0
  if (classA.id === 'cash' || classB.id === 'cash') return 0.05

  const gA = classA.groupId
  const gB = classB.groupId
  if (gA === gB) {
    if (gA === 'foreign_stock') return 0.85
    if (gA === 'safe') return 0.2
    return 0.45
  }

  const pair = [gA, gB].sort().join('_')
  switch (pair) {
    case 'foreign_stock_jp_stock':
      return 0.72
    case 'foreign_bond_foreign_stock':
      return 0.40
    case 'foreign_bond_jp_stock':
      return 0.35
    case 'alt_foreign_stock':
    case 'alt_jp_stock':
      return 0.45
    case 'alt_foreign_bond':
      return 0.30
    case 'foreign_bond_safe':
      return 0.15
    case 'foreign_stock_safe':
    case 'jp_stock_safe':
    case 'alt_safe':
      return 0.10
    default:
      return 0.25
  }
}

/**
 * 保有明細を集計し、総資産・現金/投資内訳・クラス別・グループ別・口座別・固定保有内訳を返す
 */
export function summarizeHoldings(holdings = []) {
  const safeList = Array.isArray(holdings) ? holdings : []

  let totalAssets = 0
  let cashTotal = 0
  let investmentTotal = 0
  let safeAssetsTotal = 0
  let riskAssetsTotal = 0
  let fixedTotal = 0
  let adjustableTotal = 0

  const classTotals = Object.fromEntries(ASSET_CLASSES.map((c) => [c.id, 0]))
  const groupTotals = Object.fromEntries(ASSET_GROUPS.map((g) => [g.id, 0]))
  const accountTotals = Object.fromEntries(ACCOUNT_TYPES.map((a) => [a.id, 0]))

  for (const h of safeList) {
    const amount = Math.max(0, Math.round(Number(h?.amount) || 0))
    if (amount <= 0) continue

    const cls = ASSET_CLASS_MAP[h.assetClassId] || ASSET_CLASS_MAP.crypto_other
    const accId = ACCOUNT_TYPES.some((a) => a.id === h.accountType) ? h.accountType : 'other'

    totalAssets += amount
    if (cls.id === 'cash') cashTotal += amount
    else investmentTotal += amount

    if (cls.riskBucket === 'safe') safeAssetsTotal += amount
    else riskAssetsTotal += amount

    if (h.excludeFromRebalance) fixedTotal += amount
    else adjustableTotal += amount

    classTotals[cls.id] = (classTotals[cls.id] || 0) + amount
    groupTotals[cls.groupId] = (groupTotals[cls.groupId] || 0) + amount
    accountTotals[accId] = (accountTotals[accId] || 0) + amount
  }

  const toPct = (val, denom) => (denom > 0 ? Math.round((val / denom) * 1000) / 10 : 0)

  const byClass = ASSET_CLASSES.map((c) => ({
    ...c,
    amount: classTotals[c.id] || 0,
    ratio: toPct(classTotals[c.id] || 0, totalAssets),
  }))

  const byGroup = ASSET_GROUPS.map((g) => ({
    ...g,
    amount: groupTotals[g.id] || 0,
    ratio: toPct(groupTotals[g.id] || 0, totalAssets),
  }))

  const byAccount = ACCOUNT_TYPES.map((a) => ({
    ...a,
    amount: accountTotals[a.id] || 0,
    ratio: toPct(accountTotals[a.id] || 0, totalAssets),
  }))

  return {
    totalAssets,
    cashTotal,
    investmentTotal,
    safeAssetsTotal,
    riskAssetsTotal,
    safeRatio: toPct(safeAssetsTotal, totalAssets),
    riskRatio: toPct(riskAssetsTotal, totalAssets),
    fixedTotal,
    adjustableTotal,
    byClass,
    byGroup,
    byAccount,
  }
}

/**
 * ポートフォリオの期待リターン・標準偏差（相関考慮）・想定レンジ（±1σ / -2σ暴落時）を計算する
 * あわせてライフプラン連携用に「投資資産（現金除く）のみの期待リターン」も算出する
 */
export function calculateRiskMetrics(holdings = []) {
  const summary = summarizeHoldings(holdings)
  const { totalAssets, investmentTotal, byClass } = summary

  if (totalAssets <= 0) {
    return {
      totalAssets: 0,
      expectedReturnPct: 0,
      investmentOnlyReturnPct: 0,
      volatilityPct: 0,
      expectedAnnualGain: 0,
      goodYearChange: 0,
      badYearChange: 0,
      crashChange: 0,
      crashRemainingAssets: 0,
    }
  }

  const activeClasses = byClass.filter((c) => c.amount > 0)

  // 全体ポートフォリオの加重期待リターン
  let expectedReturn = 0
  for (const c of activeClasses) {
    const w = c.amount / totalAssets
    expectedReturn += w * c.expectedReturn
  }

  // 投資資産（cash以外）のみの加重期待リターン（ライフプランの投資利回り提案用）
  let investmentOnlyReturn = 0
  if (investmentTotal > 0) {
    for (const c of activeClasses) {
      if (c.id === 'cash') continue
      const w = c.amount / investmentTotal
      investmentOnlyReturn += w * c.expectedReturn
    }
  }

  // 分散（共分散行列 Σ w_i w_j σ_i σ_j ρ_ij）からポートフォリオ標準偏差を算出
  let variance = 0
  for (let i = 0; i < activeClasses.length; i += 1) {
    const ci = activeClasses[i]
    const wi = ci.amount / totalAssets
    for (let j = 0; j < activeClasses.length; j += 1) {
      const cj = activeClasses[j]
      const wj = cj.amount / totalAssets
      const rho = getCorrelation(ci, cj)
      variance += wi * wj * ci.volatility * cj.volatility * rho
    }
  }

  const volatility = Math.sqrt(Math.max(0, variance))
  const expectedReturnPct = Math.round(expectedReturn * 10) / 10
  const investmentOnlyReturnPct = Math.round(investmentOnlyReturn * 10) / 10
  const volatilityPct = Math.round(volatility * 10) / 10

  // 1年後の想定レンジ：期待リターン ± 1σ、リーマンショック級暴落：期待リターン - 2σ（下限 -95%）
  const goodPct = expectedReturn + volatility
  const badPct = Math.max(-95, expectedReturn - volatility)
  const crashPct = Math.max(-95, expectedReturn - 2 * volatility)

  const expectedAnnualGain = Math.round(totalAssets * (expectedReturn / 100))
  const goodYearChange = Math.round(totalAssets * (goodPct / 100))
  const badYearChange = Math.round(totalAssets * (badPct / 100))
  const crashChange = Math.round(totalAssets * (crashPct / 100))
  const crashRemainingAssets = Math.max(0, totalAssets + crashChange)

  return {
    totalAssets,
    expectedReturnPct,
    investmentOnlyReturnPct,
    volatilityPct,
    expectedAnnualGain,
    goodYearPct: Math.round(goodPct * 10) / 10,
    badYearPct: Math.round(badPct * 10) / 10,
    crashPct: Math.round(crashPct * 10) / 10,
    goodYearChange,
    badYearChange,
    crashChange,
    crashRemainingAssets,
  }
}

/**
 * 目標配分（5比較グループ %）とのギャップ分析・フルリバランス・ノーセルリバランスを計算する
 * @param {Array} holdings 保有明細一覧
 * @param {object} targetGroupRatios { safe, jp_stock, foreign_stock, foreign_bond, alt } (合計100)
 * @param {object} options { excludeFixed?: boolean, additionalAmount?: number }
 */
export function calculateGapAndRebalance(holdings = [], targetGroupRatios = {}, options = {}) {
  const excludeFixed = options.excludeFixed !== false
  const additionalAmount = Math.max(0, Math.round(Number(options.additionalAmount) || 0))

  const safeList = Array.isArray(holdings) ? holdings : []
  const targetHoldings = excludeFixed
    ? safeList.filter((h) => !h.excludeFromRebalance)
    : safeList
  const excludedHoldings = excludeFixed
    ? safeList.filter((h) => Boolean(h.excludeFromRebalance))
    : []

  const excludedTotal = excludedHoldings.reduce(
    (sum, h) => sum + Math.max(0, Math.round(Number(h?.amount) || 0)),
    0
  )

  const summary = summarizeHoldings(targetHoldings)
  const baseTotal = summary.totalAssets

  // 各グループの現在金額・現在比率・目標比率・フルリバランス差額
  const rows = ASSET_GROUPS.map((g) => {
    const currentAmount = summary.byGroup.find((bg) => bg.id === g.id)?.amount || 0
    const currentRatio = baseTotal > 0 ? Math.round((currentAmount / baseTotal) * 1000) / 10 : 0
    const targetRatio = Math.max(0, Number(targetGroupRatios[g.id]) || 0)
    const idealCurrentAmount = Math.round(baseTotal * (targetRatio / 100))
    const fullRebalanceDiff = idealCurrentAmount - currentAmount // +なら買増、-なら売却
    const ratioDiff = Math.round((currentRatio - targetRatio) * 10) / 10

    return {
      groupId: g.id,
      label: g.label,
      shortLabel: g.shortLabel,
      icon: g.icon,
      color: g.color,
      currentAmount,
      currentRatio,
      targetRatio,
      ratioDiff,
      fullRebalanceDiff,
      noSellBuyAmount: 0,
      afterNoSellAmount: currentAmount,
      afterNoSellRatio: currentRatio,
    }
  })

  // --- ノーセル・リバランス（売却せず追加投資額を不足グループへ配分） ---
  const newTotal = baseTotal + additionalAmount
  if (additionalAmount > 0 && newTotal > 0) {
    const deficits = rows.map((r) => {
      const idealAfter = newTotal * (r.targetRatio / 100)
      return Math.max(0, idealAfter - r.currentAmount)
    })
    const totalDeficit = deficits.reduce((s, d) => s + d, 0)

    let allocatedSum = 0
    if (totalDeficit > 0) {
      let maxDefIdx = 0
      for (let i = 0; i < rows.length; i += 1) {
        if (deficits[i] > deficits[maxDefIdx]) maxDefIdx = i
        const share = Math.floor((additionalAmount * deficits[i]) / totalDeficit)
        rows[i].noSellBuyAmount = share
        allocatedSum += share
      }
      // 端数（1〜数円）は最も不足が大きいグループへ加算して合計を厳密一致
      rows[maxDefIdx].noSellBuyAmount += additionalAmount - allocatedSum
    } else {
      // 全グループが目標比率ちょうど等の場合は目標比率どおりに配分
      const ratioSum = rows.reduce((s, r) => s + r.targetRatio, 0)
      if (ratioSum > 0) {
        let maxRatioIdx = 0
        for (let i = 0; i < rows.length; i += 1) {
          if (rows[i].targetRatio > rows[maxRatioIdx].targetRatio) maxRatioIdx = i
          const share = Math.floor((additionalAmount * rows[i].targetRatio) / ratioSum)
          rows[i].noSellBuyAmount = share
          allocatedSum += share
        }
        rows[maxRatioIdx].noSellBuyAmount += additionalAmount - allocatedSum
      }
    }

    for (const r of rows) {
      r.afterNoSellAmount = r.currentAmount + r.noSellBuyAmount
      r.afterNoSellRatio = Math.round((r.afterNoSellAmount / newTotal) * 1000) / 10
    }
  }

  // 最大乖離グループ（サマリーカード表示用）
  let maxGapRow = null
  for (const r of rows) {
    if (!maxGapRow || Math.abs(r.ratioDiff) > Math.abs(maxGapRow.ratioDiff)) {
      maxGapRow = r
    }
  }

  return {
    baseTotal,
    excludedTotal,
    excludedCount: excludedHoldings.length,
    additionalAmount,
    newTotal,
    rows,
    maxGapRow,
  }
}
