// surveyToPlan.js
// 初回アンケートの回答から、ライフプランの「60点のたたき台（base / children / events）」を自動生成する。

import { generateChildEvents } from './educationGenerator.js'

export const DEFAULT_PENSION_BY_TYPE = {
  employee: 1800000, // 会社員・役員：年180万円目安
  freelance: 800000, // 個人事業主：年80万円目安
  none: 800000, // 第3号被保険者（国民年金）：年80万円目安
}

export const DEFAULT_RETIREMENT_BONUS_BY_TYPE = {
  employee: 15000000, // 会社員・役員：1,500万円目安
  freelance: 0,
  none: 0,
}

/**
 * 初期のデフォルトプラン（空状態・デモ/テスト用にも使用可能）
 */
export function createEmptySurveyAnswers(bridgeData) {
  const sim = bridgeData?.simulator || {}
  const hh = bridgeData?.household || {}

  return {
    currentAge: 35,
    employmentType: sim.mode || 'employee',
    annualNetIncome: sim.estimatedAnnualTakeHome ?? 4500000,
    monthlyLivingCost: hh.monthlyExpenseAvg ?? 220000,
    currentAssets: 3000000,
    // 家族・配偶者
    marriageStatus: sim.hasSpouse ? 'married' : 'none', // 'married' | 'planned' | 'none'
    marriageAge: 38,
    spouseAge: 35,
    spouseEmploymentType: 'employee', // 'none' | 'employee' | 'freelance'
    spouseAnnualNetIncome: 3000000,
    spouseRetirementAge: 65,
    // 子ども
    children: [], // [{ id, name, birthYear, course }]
    // 住まい
    housingStatus: 'rent', // 'rent' | 'plan_buy' | 'owned_loan' | 'owned_paid'
    houseBuyAge: 40,
    houseDownPayment: 5000000,
    mortgageAnnual: 1200000,
    mortgageYears: 35,
    // 退職・運用
    retirementAge: 65,
    investmentReturnRate: 0, // 0 / 1 / 3 / 5
  }
}

/**
 * アンケート回答からライフプランデータ（base, children, events）を構築する
 */
export function buildPlanFromSurvey(answers) {
  const baseYear = new Date().getFullYear()
  const currentAge = Math.max(18, Math.min(90, Number(answers.currentAge) || 35))
  const employmentType = answers.employmentType === 'freelance' ? 'freelance' : 'employee'
  const retirementAge = Math.max(currentAge + 1, Number(answers.retirementAge) || 65)

  const hasSpouse = answers.marriageStatus === 'married' || answers.marriageStatus === 'planned'
  const spouseMarriageAge =
    answers.marriageStatus === 'planned'
      ? Math.max(currentAge, Number(answers.marriageAge) || currentAge + 3)
      : currentAge
  const spouseEmploymentType = hasSpouse ? answers.spouseEmploymentType || 'none' : 'none'
  const spouseAnnualNetIncome =
    hasSpouse && spouseEmploymentType !== 'none'
      ? Math.max(0, Number(answers.spouseAnnualNetIncome) || 0)
      : 0

  const base = {
    currentAge,
    baseYear,
    endAge: 100,
    employmentType,
    annualNetIncome: Math.max(0, Number(answers.annualNetIncome) || 0),
    retirementAge,
    pensionStartAge: 65,
    annualPension: DEFAULT_PENSION_BY_TYPE[employmentType],
    retirementBonus: DEFAULT_RETIREMENT_BONUS_BY_TYPE[employmentType],
    // 配偶者
    hasSpouse,
    spouseAge: hasSpouse ? Number(answers.spouseAge) || currentAge : currentAge,
    spouseMarriageAge: hasSpouse ? spouseMarriageAge : null,
    spouseEmploymentType,
    spouseAnnualNetIncome,
    spouseRetirementAge: hasSpouse ? Number(answers.spouseRetirementAge) || 65 : 65,
    spousePensionStartAge: 65,
    spouseAnnualPension: hasSpouse ? DEFAULT_PENSION_BY_TYPE[spouseEmploymentType] : 0,
    spouseRetirementBonus: hasSpouse ? DEFAULT_RETIREMENT_BONUS_BY_TYPE[spouseEmploymentType] : 0,
    // 生活費・資産・前提率（物価・昇給は現在価値ベースで初期値 0%）
    monthlyLivingCost: Math.max(0, Number(answers.monthlyLivingCost) || 0),
    retirementLivingCostRatio: 70,
    currentAssets: Number(answers.currentAssets) || 0,
    investmentReturnRate: Number(answers.investmentReturnRate) || 0,
    salaryGrowthRate: 0,
    inflationRate: 0,
  }

  const events = []

  // 1. 結婚予定イベント
  if (answers.marriageStatus === 'planned') {
    events.push({
      id: `init_marriage_${Date.now()}`,
      categoryId: 'family',
      name: '結婚（挙式・新生活）',
      type: 'expense',
      frequency: 'once',
      startAge: spouseMarriageAge,
      endAge: spouseMarriageAge,
      amount: 3000000,
      inflationLinked: true,
      memo: 'アンケート回答から自動作成',
    })
  }

  // 2. 子どもの教育費・児童手当イベント
  const children = Array.isArray(answers.children)
    ? answers.children.map((c, idx) => ({
        id: c.id || `child_${Date.now()}_${idx}`,
        name: c.name || `第${idx + 1}子`,
        birthYear: Number(c.birthYear) || baseYear,
        course: c.course || 'public',
      }))
    : []

  for (const child of children) {
    const childEvents = generateChildEvents(child, currentAge, baseYear, true)
    events.push(...childEvents)
  }

  // 3. 住まいイベント
  if (answers.housingStatus === 'plan_buy') {
    const buyAge = Math.max(currentAge, Number(answers.houseBuyAge) || currentAge + 5)
    const downPayment = Math.max(0, Number(answers.houseDownPayment) || 5000000)
    const mortgageAnnual = Math.max(0, Number(answers.mortgageAnnual) || 1200000)
    const mortgageYears = Math.max(1, Number(answers.mortgageYears) || 35)

    if (downPayment > 0) {
      events.push({
        id: `init_house_down_${Date.now()}`,
        categoryId: 'housing',
        name: '住宅購入（頭金・諸費用）',
        type: 'expense',
        frequency: 'once',
        startAge: buyAge,
        endAge: buyAge,
        amount: downPayment,
        inflationLinked: true,
        memo: 'アンケート回答から自動作成',
      })
    }
    if (mortgageAnnual > 0) {
      events.push({
        id: `init_mortgage_${Date.now() + 1}`,
        categoryId: 'housing',
        name: '住宅ローン返済',
        type: 'expense',
        frequency: 'recurring',
        startAge: buyAge,
        endAge: Math.min(100, buyAge + mortgageYears - 1),
        amount: mortgageAnnual,
        inflationLinked: false,
        memo: 'アンケート回答から自動作成（契約額固定）',
      })
    }
  } else if (answers.housingStatus === 'owned_loan') {
    const mortgageAnnual = Math.max(0, Number(answers.mortgageAnnual) || 1200000)
    const mortgageYears = Math.max(1, Number(answers.mortgageYears) || 25)
    if (mortgageAnnual > 0) {
      events.push({
        id: `init_mortgage_existing_${Date.now()}`,
        categoryId: 'housing',
        name: '住宅ローン返済',
        type: 'expense',
        frequency: 'recurring',
        startAge: currentAge,
        endAge: Math.min(100, currentAge + mortgageYears - 1),
        amount: mortgageAnnual,
        inflationLinked: false,
        memo: 'アンケート回答から自動作成（契約額固定）',
      })
    }
  }

  return {
    version: 1,
    hasCompletedSurvey: true,
    updatedAt: new Date().toISOString(),
    base,
    children,
    events,
  }
}
