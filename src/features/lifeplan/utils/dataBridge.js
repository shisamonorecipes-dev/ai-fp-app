// dataBridge.js
// 家計簿（aifp_transactions）および手取りシミュレーター（fp_simulator_data）の
// LocalStorage データを「読み取り専用」で参照する窓口モジュール。
// 他機能のソースコードには一切依存せず、データ破損や形式変更時も安全にフォールバックする。

const HOUSEHOLD_STORAGE_KEY = 'aifp_transactions'
const SIMULATOR_STORAGE_KEY = 'fp_simulator_data'

/**
 * 額面年収から手取り年収を概算する（手取り計算モジュールの未インポート用・簡易フォールバック）
 * 会社員は日本の一般的な実効手取り率レンジ、個人事業主は経費差引後の課税所得ベースで概算する。
 */
function estimateEmployeeTakeHome(gross) {
  if (!gross || gross <= 0) return 0
  // 概算実効手取り率（令和6年度標準目安）
  let ratio = 0.80
  if (gross <= 3000000) ratio = 0.81
  else if (gross <= 5000000) ratio = 0.79
  else if (gross <= 7000000) ratio = 0.77
  else if (gross <= 10000000) ratio = 0.74
  else if (gross <= 15000000) ratio = 0.69
  else ratio = 0.63
  return Math.round((gross * ratio) / 10000) * 10000
}

function estimateFreelanceTakeHome(revenue, expenses, blueReturn = 650000) {
  const profit = Math.max(0, (revenue || 0) - (expenses || 0))
  if (profit <= 0) return 0
  const taxableApprox = Math.max(0, profit - blueReturn)
  let ratio = 0.78
  if (taxableApprox <= 3000000) ratio = 0.80
  else if (taxableApprox <= 6000000) ratio = 0.74
  else if (taxableApprox <= 10000000) ratio = 0.68
  else ratio = 0.60
  return Math.round((profit * ratio) / 10000) * 10000
}

/**
 * 年月文字列（"YYYY-MM"）を読みやすい表記に変換する
 */
function formatYearMonth(ym) {
  const [y, m] = ym.split('-')
  return `${y}年${parseInt(m, 10)}月`
}

/**
 * 家計簿データから直近 N か月の支出・収入平均を読み取る
 * @param {number} months 対象月数（3 / 6 / 12）
 */
export function getHouseholdSummary(months = 3) {
  const fallback = {
    available: false,
    hasEnoughData: false,
    recordedMonths: 0,
    usedMonths: 0,
    monthlyExpenseAvg: null,
    monthlyIncomeAvg: null,
    monthlyBalanceAvg: null,
    periodLabel: '',
    sourceNote: '家計簿に記録がないため、手入力してください。',
  }

  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback
    const raw = window.localStorage.getItem(HOUSEHOLD_STORAGE_KEY)
    if (!raw) return fallback

    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback

    // 月別（YYYY-MM）に支出・収入を集計
    const monthMap = new Map()
    for (const tx of parsed) {
      if (!tx || typeof tx.date !== 'string' || tx.date.length < 7) continue
      const ym = tx.date.slice(0, 7)
      if (!/^\d{4}-\d{2}$/.test(ym)) continue
      const amount = Number(tx.amount)
      if (!Number.isFinite(amount) || amount < 0) continue

      if (!monthMap.has(ym)) {
        monthMap.set(ym, { expense: 0, income: 0, count: 0 })
      }
      const bucket = monthMap.get(ym)
      if (tx.type === 'expense') bucket.expense += amount
      else if (tx.type === 'income') bucket.income += amount
      bucket.count += 1
    }

    const sortedMonths = Array.from(monthMap.keys()).sort() // 昇順
    const recordedMonths = sortedMonths.length
    if (recordedMonths === 0) return fallback

    // 支出が1件以上ある直近 N か月を対象にする
    const expenseMonths = sortedMonths.filter((ym) => monthMap.get(ym).expense > 0)
    if (expenseMonths.length === 0) {
      return {
        ...fallback,
        available: true,
        recordedMonths,
        sourceNote: '家計簿に支出の記録がないため、手入力してください。',
      }
    }

    const targetMonths = expenseMonths.slice(-months)
    const usedMonths = targetMonths.length
    const totalExpense = targetMonths.reduce((sum, ym) => sum + monthMap.get(ym).expense, 0)
    const totalIncome = targetMonths.reduce((sum, ym) => sum + monthMap.get(ym).income, 0)

    const monthlyExpenseAvg = Math.round(totalExpense / usedMonths)
    const monthlyIncomeAvg = totalIncome > 0 ? Math.round(totalIncome / usedMonths) : null
    const monthlyBalanceAvg =
      monthlyIncomeAvg !== null ? monthlyIncomeAvg - monthlyExpenseAvg : null

    const firstYm = targetMonths[0]
    const lastYm = targetMonths[targetMonths.length - 1]
    const periodLabel =
      usedMonths === 1
        ? formatYearMonth(firstYm)
        : `${formatYearMonth(firstYm)}〜${formatYearMonth(lastYm)}`

    // 記録が1か月分しかない場合は「参考値」として扱う
    const hasEnoughData = usedMonths >= 1
    const sourceNote =
      usedMonths < months
        ? `家計簿の記録（${periodLabel}・${usedMonths}か月分の平均）から算出`
        : `家計簿の直近${usedMonths}か月平均（${periodLabel}）から算出`

    return {
      available: true,
      hasEnoughData,
      recordedMonths: expenseMonths.length,
      usedMonths,
      monthlyExpenseAvg,
      monthlyIncomeAvg,
      monthlyBalanceAvg,
      periodLabel,
      sourceNote,
    }
  } catch {
    return {
      ...fallback,
      sourceNote: '家計簿データを読み込めませんでした。手入力してください。',
    }
  }
}

/**
 * 手取りシミュレーターのデータから働き方・手取り目安・保存済みスナップショットを読み取る
 */
export function getSimulatorSummary() {
  const fallback = {
    available: false,
    mode: null,
    estimatedAnnualTakeHome: null,
    grossIncome: null,
    hasSpouse: null,
    dependents: null,
    snapshots: [],
    sourceNote: '手取り計算の保存データがないため、手入力してください。',
  }

  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback
    const raw = window.localStorage.getItem(SIMULATOR_STORAGE_KEY)
    if (!raw) return fallback

    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return fallback

    const mode = parsed.mode === 'freelance' ? 'freelance' : 'employee'
    const snapshots = Array.isArray(parsed.snapshots)
      ? parsed.snapshots
          .filter((s) => s && typeof s.name === 'string' && Number.isFinite(Number(s.takeHome)))
          .map((s) => ({
            id: s.id,
            name: s.name,
            takeHome: Math.max(0, Math.round(Number(s.takeHome))),
            gross: Math.max(0, Math.round(Number(s.gross) || 0)),
            mode: s.mode === 'freelance' ? 'freelance' : 'employee',
          }))
      : []

    let grossIncome = 0
    let estimatedAnnualTakeHome = null

    if (mode === 'employee') {
      const salary = parseInt(String(parsed.salaryStr || '').replace(/[^0-9]/g, ''), 10) || 0
      if (salary > 0) {
        grossIncome = salary
        // 同じ額面・モードのスナップショットがあればその正確な手取りを優先採用
        const exactSnap = [...snapshots]
          .reverse()
          .find((s) => s.mode === 'employee' && s.gross === salary)
        estimatedAnnualTakeHome = exactSnap
          ? exactSnap.takeHome
          : estimateEmployeeTakeHome(salary)
      }
    } else {
      const revenue = parseInt(String(parsed.revenueStr || '').replace(/[^0-9]/g, ''), 10) || 0
      const expenses = parseInt(String(parsed.expensesStr || '').replace(/[^0-9]/g, ''), 10) || 0
      const blueReturn = Number(parsed.blueReturn) || 0
      if (revenue > 0) {
        grossIncome = Math.max(0, revenue - expenses)
        const exactSnap = [...snapshots]
          .reverse()
          .find((s) => s.mode === 'freelance' && s.gross === grossIncome)
        estimatedAnnualTakeHome = exactSnap
          ? exactSnap.takeHome
          : estimateFreelanceTakeHome(revenue, expenses, blueReturn)
      }
    }

    const modeLabel = mode === 'employee' ? '会社員・役員' : '個人事業主'
    const sourceNote =
      estimatedAnnualTakeHome !== null
        ? `手取り計算の入力内容（${modeLabel}）から連携`
        : '手取り計算の金額が未入力のため、手入力してください。'

    return {
      available: estimatedAnnualTakeHome !== null || snapshots.length > 0,
      mode,
      estimatedAnnualTakeHome,
      grossIncome,
      hasSpouse: typeof parsed.hasSpouse === 'boolean' ? parsed.hasSpouse : null,
      dependents:
        parsed.dependents !== undefined && Number.isFinite(Number(parsed.dependents))
          ? Number(parsed.dependents)
          : null,
      snapshots,
      sourceNote,
    }
  } catch {
    return {
      ...fallback,
      sourceNote: '手取り計算データを読み込めませんでした。手入力してください。',
    }
  }
}

/**
 * 連携データをまとめて取得する
 */
export function getInitialBridgeData(expenseMonths = 3) {
  return {
    household: getHouseholdSummary(expenseMonths),
    simulator: getSimulatorSummary(),
  }
}
