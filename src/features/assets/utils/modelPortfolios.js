// modelPortfolios.js
// GPIF（年金積立金管理運用独立行政法人）の基本ポートフォリオ（株式50%：債券50%）を中央の基準とし、
// リスク許容度スコア（0〜100点）に応じて5段階のモデル資産配分を定義する。

export const MODEL_PORTFOLIOS = [
  {
    id: 'conservative',
    label: '保守型',
    scoreRange: [0, 24],
    stockRatio: 20,
    summary: '元本の安定性を最優先し、安全資産を厚めに持つ守りの配分です。',
    referenceNote: '数年以内に使う資金が多い方や、大きな値動きを避けたい方向けの一般論モデル',
    ratios: {
      safe: 65,
      jp_stock: 5,
      foreign_stock: 15,
      foreign_bond: 15,
      alt: 0,
    },
  },
  {
    id: 'moderate_conservative',
    label: 'やや保守型',
    scoreRange: [25, 44],
    stockRatio: 35,
    summary: '安全資産を半分キープしつつ、緩やかなインフレ対策を目指す配分です。',
    referenceNote: 'リタイアが近い方や、暴落時の精神的負担を抑えたい方向けの一般論モデル',
    ratios: {
      safe: 50,
      jp_stock: 10,
      foreign_stock: 25,
      foreign_bond: 15,
      alt: 0,
    },
  },
  {
    id: 'balanced',
    label: 'バランス型（GPIF参考）',
    scoreRange: [45, 64],
    stockRatio: 50,
    summary: '株式50%・安全資産および債券等50%を軸とした王道の分散配分です。',
    referenceNote:
      'GPIF（日本の公的年金運用）の基本ポートフォリオ（株式50%：債券50%）を個人向けに調整した中央基準モデル',
    ratios: {
      safe: 30,
      jp_stock: 15,
      foreign_stock: 35,
      foreign_bond: 15,
      alt: 5,
    },
  },
  {
    id: 'moderate_aggressive',
    label: 'やや積極型',
    scoreRange: [65, 84],
    stockRatio: 70,
    summary: '長期の運用期間を活かし、世界株式を中心に成長を狙う配分です。',
    referenceNote: '運用期間が15年以上あり、一定の下落に耐えられる現役世代向けの一般論モデル',
    ratios: {
      safe: 20,
      jp_stock: 15,
      foreign_stock: 55,
      foreign_bond: 5,
      alt: 5,
    },
  },
  {
    id: 'aggressive',
    label: '積極型',
    scoreRange: [85, 100],
    stockRatio: 85,
    summary: '高いリターンを長期で追求するため、株式比率を高めた成長重視の配分です。',
    referenceNote: '20年以上の長期運用・十分な生活防衛資金・高い下落耐性を持つ方向けの一般論モデル',
    ratios: {
      safe: 10,
      jp_stock: 15,
      foreign_stock: 70,
      foreign_bond: 0,
      alt: 5,
    },
  },
]

export const MODEL_PORTFOLIO_MAP = Object.fromEntries(
  MODEL_PORTFOLIOS.map((m) => [m.id, m])
)

// 5問・各0〜20点（合計100点満点）のかんたんリスク許容度診断
export const RISK_QUESTIONS = [
  {
    id: 'horizon',
    title: '1. 資産を運用できる期間（本格的に取り崩すまで）はどのくらいですか？',
    hint: '期間が長いほど、一時的な暴落から回復する時間を確保できます。',
    options: [
      { value: 'under5', label: '5年未満（近々大きな出費の予定がある）', score: 2 },
      { value: '5to10', label: '5年〜10年未満', score: 8 },
      { value: '10to20', label: '10年〜20年未満', score: 14 },
      { value: 'over20', label: '20年以上（老後資金など長期運用）', score: 20 },
    ],
  },
  {
    id: 'stability',
    title: '2. 現在の収入の安定性と、生活防衛資金（現金）の余裕はいかがですか？',
    hint: '生活費の半年〜1年分の現金や安定した収入があると、リスク資産を持ちやすくなります。',
    options: [
      { value: 'low', label: '収入が不安定、または生活費3か月分未満の現金しかない', score: 4 },
      { value: 'mid_low', label: '生活費3〜6か月分の現金はあるが、余裕は少なめ', score: 10 },
      { value: 'mid_high', label: '生活費半年〜1年分の現金があり、収入も比較的安定', score: 15 },
      { value: 'high', label: '生活費1年分以上の現金があり、収入や家計に十分な余裕がある', score: 20 },
    ],
  },
  {
    id: 'drawdown',
    title: '3. もし保有している投資資産が1年で「−20%」値下がりしたらどうしますか？',
    hint: '実際の相場では数年〜十数年に一度、20〜30%の下落が起こり得ます。',
    options: [
      { value: 'sell_all', label: '耐えられないので、すぐすべて売却する', score: 2 },
      { value: 'sell_part', label: 'かなり不安になり、一部を売却して現金に戻す', score: 8 },
      { value: 'hold', label: '不安は感じるが、長期回復を信じてそのまま保有し続ける', score: 15 },
      { value: 'buy_more', label: '安く買えるチャンスと考え、予定どおり積立・買い増しする', score: 20 },
    ],
  },
  {
    id: 'experience',
    title: '4. これまでの投資・資産運用の経験を教えてください',
    hint: '値動きのある商品を実際に保有した経験の有無を確認します。',
    options: [
      { value: 'none', label: 'これから始める（ほとんど経験がない）', score: 4 },
      { value: 'beginner', label: 'NISAなどでつみたて投資を始めて1〜3年未満', score: 10 },
      { value: 'intermediate', label: '3年以上の経験があり、相場の上下を経験している', score: 15 },
      { value: 'advanced', label: '5年以上の経験があり、大幅な下落相場も乗り越えたことがある', score: 20 },
    ],
  },
  {
    id: 'goal',
    title: '5. 今回の資産運用で最も重視することはどれですか？',
    hint: '守りと攻めのバランスを決める大切な軸です。',
    options: [
      { value: 'preserve', label: '元本割れを極力避け、安全に守りたい', score: 2 },
      { value: 'inflation', label: 'リスクを抑えつつ、インフレに負けない程度に増やしたい', score: 9 },
      { value: 'balance', label: 'リスクとリターンのバランスを取りながら着実に増やしたい', score: 15 },
      { value: 'growth', label: '一時的な値動きを受け入れて、長期の資産成長を最大化したい', score: 20 },
    ],
  },
]

/**
 * ライフプランの年齢・退職年齢から質問1（運用期間）の初期選択肢を推測する
 */
export function inferHorizonAnswer(currentAge, retirementAge = 65) {
  if (!Number.isFinite(currentAge)) return '10to20'
  const years = Math.max(0, (retirementAge || 65) - currentAge)
  if (years >= 20) return 'over20'
  if (years >= 10) return '10to20'
  if (years >= 5) return '5to10'
  return 'under5'
}

/**
 * 5問の回答から合計スコア（0〜100点）・項目別内訳・推奨モデル配分を算出する
 * @param {object} answers { horizon, stability, drawdown, experience, goal }
 */
export function evaluateRiskDiagnosis(answers = {}) {
  const breakdown = RISK_QUESTIONS.map((q) => {
    const selected = q.options.find((opt) => opt.value === answers[q.id]) || q.options[1]
    return {
      questionId: q.id,
      title: q.title,
      selectedLabel: selected.label,
      score: selected.score,
      maxScore: 20,
    }
  })

  const totalScore = breakdown.reduce((sum, item) => sum + item.score, 0)
  const matchedModel =
    MODEL_PORTFOLIOS.find(
      (m) => totalScore >= m.scoreRange[0] && totalScore <= m.scoreRange[1]
    ) || MODEL_PORTFOLIOS[2]

  return {
    totalScore,
    maxScore: 100,
    modelId: matchedModel.id,
    model: matchedModel,
    breakdown,
    diagnosedAt: new Date().toISOString(),
  }
}
