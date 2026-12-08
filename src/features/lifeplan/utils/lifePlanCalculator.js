// lifePlanCalculator.js
// ライフプランの年次キャッシュフロー・資産推移を算出する純粋関数モジュール。
// UIに依存せず、入力データから100歳までの年次配列とサマリー指標を返す。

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
 * ライフプラン全体のシミュレーションを実行する
 * @param {object} plan { base, children, events }
 */
export function calculateLifePlan(plan) {
  const base = plan?.base || {}
  const children = Array.isArray(plan?.children) ? plan.children : []
  const events = Array.isArray(plan?.events) ? plan.events : []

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

  // 生活費・前提率
  const monthlyLivingCost = Math.max(0, Number(base.monthlyLivingCost) || 0)
  const retirementLivingCostRatio =
    Number.isFinite(Number(base.retirementLivingCostRatio))
      ? Math.max(0, Number(base.retirementLivingCostRatio))
      : 70
  const initialAssets = Number(base.currentAssets) || 0
  const investmentReturnRate = Number(base.investmentReturnRate) || 0
  const salaryGrowthRate = Number(base.salaryGrowthRate) || 0
  const inflationRate = Number(base.inflationRate) || 0

  // 「転職・独立（基本手取りの上書き）」イベントを年齢昇順で抽出
  const incomeOverrideEvents = events
    .filter((ev) => ev && ev.isIncomeOverride && Number.isFinite(Number(ev.startAge)))
    .sort((a, b) => Number(a.startAge) - Number(b.startAge))

  const rows = []
  let prevAssets = initialAssets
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

    // 物価上昇係数（初年度は 1.0）
    const inflationFactor = Math.pow(1 + inflationRate / 100, yearIndex)

    // --- 1. 本人の現役手取り収入（昇給率のみ反映） ---
    let selfWorkIncome = 0
    if (age < retirementAge) {
      // その年齢以前に開始された最新の上書きイベントを探す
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
        activeBaseIncome * Math.pow(1 + salaryGrowthRate / 100, selfGrowthYears)
      )
    }

    // --- 2. 配偶者の現役手取り収入・年金・退職金 ---
    const isMarriedThisYear = hasSpouse && age >= spouseMarriageAge
    const spouseAge = isMarriedThisYear ? age + spouseAgeDiff : null

    let spouseWorkIncome = 0
    if (isMarriedThisYear && spouseAge < spouseRetirementAge) {
      const spouseGrowthYears = Math.max(0, age - Math.max(currentAge, spouseMarriageAge))
      spouseWorkIncome = Math.round(
        spouseAnnualNetIncome * Math.pow(1 + salaryGrowthRate / 100, spouseGrowthYears)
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

    // --- 5. 個別イベントの集計 ---
    let eventIncome = retirementIncome
    let eventExpense = 0

    for (const ev of events) {
      // 転職・独立の基本年収上書きイベントは、開始年にラベルだけ表示（金額は selfWorkIncome に反映済み）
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

    // --- 7. 年間収支・運用益・年末資産 ---
    const baseIncome = selfWorkIncome + spouseWorkIncome
    const totalIncome = baseIncome + pensionIncome + eventIncome
    const totalExpense = baseExpense + eventExpense
    const annualBalance = totalIncome - totalExpense

    // 前年末の資産がプラスのときのみ運用利回りを適用
    const investmentReturn =
      prevAssets > 0 ? Math.round(prevAssets * (investmentReturnRate / 100)) : 0
    const endAssets = prevAssets + investmentReturn + annualBalance

    // 子どもの年齢一覧（誕生年以降のみ）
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
      endAssets,
    })

    // サマリー集計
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

    prevAssets = endAssets
  }

  const assetsAtEnd = rows.length > 0 ? rows[rows.length - 1].endAssets : initialAssets

  return {
    rows,
    summary: {
      currentAssets: initialAssets,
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
    },
  }
}
