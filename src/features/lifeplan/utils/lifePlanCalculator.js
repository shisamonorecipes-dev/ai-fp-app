// lifePlanCalculator.js
// ライフプランの年次キャッシュフロー・資産推移を算出する純粋関数モジュール。
// - 2口座モデル：現金・預貯金（利回り0%）と投資資産（設定利回り%）を分離し、
//   毎月の積立投資と、現金不足時の投資資産からの自動取り崩しを計算する。
// - 物価上昇率：マイナス（デフレ）〜プラスに対応し、反映期間（10年/20年/全期間）で上限設定可。
// - 収入ストレス倍率：options.incomeMultiplier（1.0 / 0.85 / 0.70）で現役手取りの下振れ試算に対応。

export const INCOME_SCENARIOS = [
  { id: 'standard', label: '標準（100%）', multiplier: 1.0 },
  { id: 'p90', label: '90%（-10%）', multiplier: 0.9 },
  { id: 'p80', label: '80%（-20%）', multiplier: 0.8 },
  { id: 'p70', label: '70%（-30%）', multiplier: 0.7 },
  { id: 'p50', label: '50%（-50%）', multiplier: 0.5 },
]

/**
 * 特定イベントが指定年齢（age）に発生するかを判定する
 */
function isEventActiveAtAge(ev, age) {
  if (!ev || !Number.isFinite(ev.startAge)) return false
  if (ev.frequency === 'once') {
    return age === ev.startAge
  }
  const endAge = Number.isFinite(ev.endAge) ? ev.endAge : ev.startAge
  if (age < ev.startAge || age > endAge) return false

  if (ev.frequency === 'repeat') {
    const interval = Math.max(1, Number(ev.repeatInterval) || 1)
    return (age - ev.startAge) % interval === 0
  }
  // 'recurring'
  return true
}

/**
 * 既存保存データ（currentAssetsのみ）との後方互換を保ちつつ初期資産を解決する
 */
export function resolveInitialAssets(base = {}) {
  const hasSplit =
    base.cashAssets !== undefined || base.investmentAssets !== undefined
  const cashAssets = hasSplit
    ? Number(base.cashAssets) || 0
    : Number(base.currentAssets) || 0
  const investmentAssets = hasSplit
    ? Math.max(0, Number(base.investmentAssets) || 0)
    : 0
  const monthlyInvestment = Math.max(0, Number(base.monthlyInvestment) || 0)
  return {
    cashAssets,
    investmentAssets,
    monthlyInvestment,
    totalAssets: cashAssets + investmentAssets,
  }
}

/**
 * ライフプラン全体のシミュレーションを実行する
 * @param {object} plan { base, children, events }
 * @param {object} options { incomeMultiplier?: number }
 */
export function calculateLifePlan(plan, options = {}) {
  const base = plan?.base || {}
  const children = Array.isArray(plan?.children) ? plan.children : []
  const events = Array.isArray(plan?.events) ? plan.events : []

  const incomeMultiplier =
    Number.isFinite(Number(options.incomeMultiplier)) && Number(options.incomeMultiplier) > 0
      ? Number(options.incomeMultiplier)
      : 1

  const currentAge = Math.max(18, Math.min(99, Number(base.currentAge) || 35))
  const endAge = Math.max(currentAge, Math.min(120, Number(base.endAge) || 100))
  const baseYear = Number(base.baseYear) || new Date().getFullYear()

  const retirementAge = Math.max(currentAge, Number(base.retirementAge) || 65)
  const pensionStartAge = Number(base.pensionStartAge) || 65
  const annualNetIncome = Math.max(0, Number(base.annualNetIncome) || 0)
  const annualPension = Math.max(0, Number(base.annualPension) || 0)
  const retirementBonus = Math.max(0, Number(base.retirementBonus) || 0)

  // 配偶者設定
  const hasSpouse = Boolean(base.hasSpouse)
  const spouseAgeDiff = hasSpouse ? (Number(base.spouseAge) || currentAge) - currentAge : 0
  const spouseMarriageAge =
    hasSpouse && Number.isFinite(Number(base.spouseMarriageAge))
      ? Number(base.spouseMarriageAge)
      : currentAge
  const spouseAnnualNetIncome = hasSpouse ? Math.max(0, Number(base.spouseAnnualNetIncome) || 0) : 0
  const spouseRetirementAge = Number(base.spouseRetirementAge) || 65
  const spousePensionStartAge = Number(base.spousePensionStartAge) || 65
  const spouseAnnualPension = hasSpouse ? Math.max(0, Number(base.spouseAnnualPension) || 0) : 0
  const spouseRetirementBonus = hasSpouse ? Math.max(0, Number(base.spouseRetirementBonus) || 0) : 0

  // 生活費・2口座資産・前提率
  const monthlyLivingCost = Math.max(0, Number(base.monthlyLivingCost) || 0)
  const retirementLivingCostRatio = Number.isFinite(Number(base.retirementLivingCostRatio))
    ? Math.max(0, Number(base.retirementLivingCostRatio))
    : 70

  const {
    cashAssets: initialCash,
    investmentAssets: initialInvestment,
    monthlyInvestment,
    totalAssets: initialAssets,
  } = resolveInitialAssets(base)

  const investmentReturnRate = Number(base.investmentReturnRate) || 0
  const cashInterestRate = Math.max(0, Number(base.cashInterestRate) || 0)
  const minCashBuffer = Math.max(0, Number(base.minCashBuffer) || 0)
  const salaryGrowthRate = Number(base.salaryGrowthRate) || 0
  const inflationRate = Number(base.inflationRate) || 0
  // 物価反映期間（初期値20年、0なら全期間）
  const inflationCapYears =
    base.inflationCapYears === undefined ? 20 : Math.max(0, Number(base.inflationCapYears) || 0)

  // 「転職・独立（基本手取りの上書き）」イベントを年齢昇順で抽出
  const incomeOverrideEvents = events
    .filter((ev) => ev && ev.isIncomeOverride && Number.isFinite(Number(ev.startAge)))
    .sort((a, b) => Number(a.startAge) - Number(b.startAge))

  const rows = []
  let prevCash = initialCash
  let prevInvestment = initialInvestment
  let shortfallAge = null
  let minAssets = initialAssets
  let minAssetsAge = currentAge
  let maxAssets = initialAssets
  let maxAssetsAge = currentAge
  let assetsAtRetirement = initialAssets
  let totalLifetimeIncome = 0
  let totalLifetimeExpense = 0

  for (let age = currentAge; age <= endAge; age += 1) {
    const yearIndex = age - currentAge
    const year = baseYear + yearIndex

    // 物価上昇係数（初年度 1.0、設定期間を超えたら横ばい、マイナス率にも対応）
    const effectiveInflationYears =
      inflationCapYears > 0 ? Math.min(yearIndex, inflationCapYears) : yearIndex
    const inflationFactor = Math.pow(1 + inflationRate / 100, effectiveInflationYears)

    // --- 1. 本人の現役手取り収入（昇給率・収入ストレス倍率を反映） ---
    let selfWorkIncome = 0
    if (age < retirementAge) {
      let activeBaseIncome = annualNetIncome
      let growthBaseAge = currentAge
      for (const ov of incomeOverrideEvents) {
        if (age >= Number(ov.startAge)) {
          activeBaseIncome = Math.max(0, Number(ov.amount) || 0)
          growthBaseAge = Number(ov.startAge)
        }
      }
      const selfGrowthYears = Math.max(0, age - growthBaseAge)
      selfWorkIncome = Math.round(
        activeBaseIncome *
          Math.pow(1 + salaryGrowthRate / 100, selfGrowthYears) *
          incomeMultiplier
      )
    }

    // --- 2. 配偶者の現役手取り収入・年金・退職金 ---
    const isMarriedThisYear = hasSpouse && age >= spouseMarriageAge
    const spouseAge = isMarriedThisYear ? age + spouseAgeDiff : null

    let spouseWorkIncome = 0
    if (isMarriedThisYear && spouseAge < spouseRetirementAge) {
      const spouseGrowthYears = Math.max(0, age - Math.max(currentAge, spouseMarriageAge))
      spouseWorkIncome = Math.round(
        spouseAnnualNetIncome *
          Math.pow(1 + salaryGrowthRate / 100, spouseGrowthYears) *
          incomeMultiplier
      )
    }

    // --- 3. 公的年金（固定） ---
    const selfPension = age >= pensionStartAge ? annualPension : 0
    const spousePension =
      isMarriedThisYear && spouseAge >= spousePensionStartAge ? spouseAnnualPension : 0
    const pensionIncome = Math.round(selfPension + spousePension)

    // --- 4. 退職金（固定） ---
    let retirementIncome = 0
    const yearEvents = []
    if (age === retirementAge && retirementBonus > 0) {
      retirementIncome += retirementBonus
      yearEvents.push({
        id: `sys_retire_self_${age}`,
        name: '退職金（本人）',
        type: 'income',
        categoryId: 'retirement',
        amount: retirementBonus,
        isSystem: true,
      })
    }
    if (isMarriedThisYear && spouseAge === spouseRetirementAge && spouseRetirementBonus > 0) {
      retirementIncome += spouseRetirementBonus
      yearEvents.push({
        id: `sys_retire_spouse_${age}`,
        name: '退職金（配偶者）',
        type: 'income',
        categoryId: 'retirement',
        amount: spouseRetirementBonus,
        isSystem: true,
      })
    }

    // --- 5. 個別イベントの集計（収支イベントと口座振替イベントを分離） ---
    let eventIncome = retirementIncome
    let eventExpense = 0
    const yearTransfers = []

    for (const ev of events) {
      if (ev.isIncomeOverride) {
        if (age === Number(ev.startAge)) {
          yearEvents.push({
            id: ev.id,
            name: `${ev.name}（手取り変更）`,
            type: 'income',
            categoryId: ev.categoryId || 'career',
            amount: Number(ev.amount) || 0,
            isOverrideMarker: true,
          })
        }
        continue
      }

      if (!isEventActiveAtAge(ev, age)) continue

      const rawAmount = Math.max(0, Number(ev.amount) || 0)

      // 口座振替（投資 ⇄ 現金）：収入・支出には加算せず、口座残高の移動として処理
      if (ev.type === 'transfer') {
        const direction =
          ev.transferDirection === 'cash_to_invest' ? 'cash_to_invest' : 'invest_to_cash'
        const transferAmount = Math.round(rawAmount)
        yearTransfers.push({
          id: ev.id,
          name: ev.name,
          categoryId: ev.categoryId || 'other',
          direction,
          amount: transferAmount,
        })
        continue
      }

      const adjustedAmount = ev.inflationLinked
        ? Math.round(rawAmount * inflationFactor)
        : Math.round(rawAmount)

      if (ev.type === 'income') {
        eventIncome += adjustedAmount
      } else {
        eventExpense += adjustedAmount
      }

      yearEvents.push({
        id: ev.id,
        name: ev.name,
        type: ev.type,
        categoryId: ev.categoryId || 'other',
        amount: adjustedAmount,
      })
    }

    // --- 6. 基本生活費（物価上昇率を反映、退職後は設定割合を適用） ---
    const isRetired = age >= retirementAge
    const baseLivingAnnual = monthlyLivingCost * 12
    const baseExpense = Math.round(
      baseLivingAnnual * (isRetired ? retirementLivingCostRatio / 100 : 1) * inflationFactor
    )

    // --- 7. 年間収支 & 2口座（現金＋投資）の資産更新 ---
    const baseIncome = selfWorkIncome + spouseWorkIncome
    const totalIncome = baseIncome + pensionIncome + eventIncome
    const totalExpense = baseExpense + eventExpense
    const annualBalance = totalIncome - totalExpense

    // 投資資産に投資利回り、現金に預金金利（初期値0%）を複利適用
    const investmentReturn =
      prevInvestment > 0 ? Math.round(prevInvestment * (investmentReturnRate / 100)) : 0
    const cashInterest =
      prevCash > 0 ? Math.round(prevCash * (cashInterestRate / 100)) : 0
    let endInvestment = prevInvestment + investmentReturn
    let endCash = prevCash + cashInterest + annualBalance

    // 現役期間中の毎月の積立投資（最低キープ額を上回る現金余裕分の範囲で移管）
    let investmentContribution = 0
    const cashAvailableForContrib = Math.max(0, endCash - minCashBuffer)
    if (age < retirementAge && monthlyInvestment > 0 && cashAvailableForContrib > 0) {
      const plannedContrib = monthlyInvestment * 12
      investmentContribution = Math.min(plannedContrib, cashAvailableForContrib)
      endCash -= investmentContribution
      endInvestment += investmentContribution
    }

    // 個別の口座振替イベント（投資 ⇄ 現金）を適用
    let transferInvestToCash = 0
    let transferCashToInvest = 0
    for (const tr of yearTransfers) {
      let actualAmount = 0
      if (tr.direction === 'invest_to_cash') {
        actualAmount = Math.min(tr.amount, Math.max(0, endInvestment))
        endInvestment -= actualAmount
        endCash += actualAmount
        transferInvestToCash += actualAmount
      } else {
        // 現金 → 投資（手元現金のプラス分を上限に移管）
        actualAmount = Math.min(tr.amount, Math.max(0, endCash))
        endCash -= actualAmount
        endInvestment += actualAmount
        transferCashToInvest += actualAmount
      }
      yearEvents.push({
        id: tr.id,
        name: tr.name,
        type: 'transfer',
        transferDirection: tr.direction,
        categoryId: tr.categoryId,
        amount: actualAmount,
        requestedAmount: tr.amount,
      })
    }

    // 現金が最低キープ額（初期値0円）を下回った場合、投資資産から必要分を自動取り崩し
    let investmentWithdrawal = 0
    if (endCash < minCashBuffer && endInvestment > 0) {
      investmentWithdrawal = Math.min(minCashBuffer - endCash, endInvestment)
      endInvestment -= investmentWithdrawal
      endCash += investmentWithdrawal
    }

    const endAssets = endCash + endInvestment

    const childrenAges = children.map((c) => ({
      id: c.id,
      name: c.name,
      age: year - c.birthYear,
    }))

    rows.push({
      year,
      age,
      spouseAge,
      childrenAges,
      events: yearEvents,
      baseIncome,
      selfWorkIncome,
      spouseWorkIncome,
      pensionIncome,
      eventIncome,
      totalIncome,
      baseExpense,
      eventExpense,
      totalExpense,
      annualBalance,
      investmentReturn,
      cashInterest,
      investmentContribution,
      investmentWithdrawal,
      transferInvestToCash,
      transferCashToInvest,
      endCash,
      endInvestment,
      endAssets,
    })

    totalLifetimeIncome += totalIncome
    totalLifetimeExpense += totalExpense

    if (shortfallAge === null && endAssets < 0) {
      shortfallAge = age
    }
    if (age === retirementAge) {
      assetsAtRetirement = endAssets
    }
    if (endAssets < minAssets) {
      minAssets = endAssets
      minAssetsAge = age
    }
    if (endAssets > maxAssets) {
      maxAssets = endAssets
      maxAssetsAge = age
    }

    prevCash = endCash
    prevInvestment = endInvestment
  }

  const assetsAtEnd = rows.length > 0 ? rows[rows.length - 1].endAssets : initialAssets

  return {
    rows,
    summary: {
      currentAssets: initialAssets,
      initialCash,
      initialInvestment,
      monthlyInvestment,
      assetsAtRetirement,
      assetsAtEnd,
      shortfallAge,
      minAssets,
      minAssetsAge,
      maxAssets,
      maxAssetsAge,
      totalLifetimeIncome,
      totalLifetimeExpense,
      retirementAge,
      endAge,
      incomeMultiplier,
    },
  }
}
