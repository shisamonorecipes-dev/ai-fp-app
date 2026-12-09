// SummaryCards.jsx
// ダッシュボード上部に表示する4枚の概要カード（現在資産・退職時資産・100歳時資産・資金ショート判定）。

const formatMan = (num) =>
  `${new Intl.NumberFormat('ja-JP').format(Math.round((num || 0) / 10000))}万円`

export default function SummaryCards({ base, summary, incomeScenarioLabel }) {
  if (!base || !summary) return null

  const hasShortfall = summary.shortfallAge !== null
  const isStressTest = summary.incomeMultiplier && summary.incomeMultiplier < 1
  const spouseWorking =
    base.hasSpouse && base.spouseEmploymentType !== 'none' && (base.spouseAnnualNetIncome || 0) > 0
  const baseWorkAnnual =
    (Number(base.annualNetIncome) || 0) +
    (spouseWorking ? Number(base.spouseAnnualNetIncome) || 0 : 0)
  const stressedAnnual = Math.round(baseWorkAnnual * (summary.incomeMultiplier || 1))
  const diffAnnual = baseWorkAnnual - stressedAnnual
  const endWorkAge = Math.max(base.currentAge, (base.retirementAge || 65) - 1)
  const capYears = base.inflationCapYears === undefined ? 20 : base.inflationCapYears
  const inflPeriodText =
    base.inflationRate === 0
      ? ''
      : capYears > 0
      ? `（${capYears}年）`
      : '（全期間）'

  return (
    <div className="lp-summary-section">
      {isStressTest && (
        <div className="lp-stress-banner">
          🧪 収入シナリオ <strong>「{incomeScenarioLabel}」</strong> で試算中：
          {base.currentAge}歳〜{endWorkAge}歳（退職まで）の{spouseWorking ? '世帯の現役手取り' : '現役手取り'}が
          <strong> 年 {formatMan(baseWorkAnnual)} → 年 {formatMan(stressedAnnual)}（毎年 -{formatMan(diffAnnual)}）</strong>
          になっています（元データは変更されません）。
        </div>
      )}

      <div className="lp-summary-grid">
        <div className="lp-summary-card">
          <div className="lp-summary-label">現在の金融資産（{base.currentAge}歳）</div>
          <div className="lp-summary-value">{formatMan(summary.currentAssets)}</div>
          <div className="lp-summary-sub">
            現金 {formatMan(summary.initialCash)} ／ 投資 {formatMan(summary.initialInvestment)}
          </div>
        </div>

        <div className="lp-summary-card">
          <div className="lp-summary-label">退職時点の予想資産</div>
          <div
            className={`lp-summary-value ${
              summary.assetsAtRetirement < 0 ? 'lp-text-danger' : ''
            }`}
          >
            {formatMan(summary.assetsAtRetirement)}
          </div>
          <div className="lp-summary-sub">
            {summary.retirementAge}歳時点（最高 {formatMan(summary.maxAssets)}）
          </div>
        </div>

        <div className="lp-summary-card">
          <div className="lp-summary-label">{summary.endAge}歳時点の予想資産</div>
          <div
            className={`lp-summary-value ${
              summary.assetsAtEnd < 0 ? 'lp-text-danger' : 'lp-text-primary'
            }`}
          >
            {formatMan(summary.assetsAtEnd)}
          </div>
          <div className="lp-summary-sub">
            運用 {base.investmentReturnRate}% / 物価 {base.inflationRate > 0 ? '+' : ''}
            {base.inflationRate}%{inflPeriodText}
          </div>
        </div>

        <div
          className={`lp-summary-card ${
            hasShortfall ? 'lp-summary-alert' : 'lp-summary-safe'
          }`}
        >
          <div className="lp-summary-label">資金ショートの目安</div>
          {hasShortfall ? (
            <>
              <div className="lp-summary-value lp-text-danger">
                ⚠️ {summary.shortfallAge}歳で不足
              </div>
              <div className="lp-summary-sub">
                最小資産：{formatMan(summary.minAssets)}（{summary.minAssetsAge}歳）
              </div>
            </>
          ) : (
            <>
              <div className="lp-summary-value lp-text-primary">✅ 100歳まで安心</div>
              <div className="lp-summary-sub">
                最小資産：{formatMan(summary.minAssets)}（{summary.minAssetsAge}歳）
              </div>
            </>
          )}
        </div>
      </div>

      {hasShortfall && (
        <div className="lp-alert-banner">
          💡 <strong>{summary.shortfallAge}歳ごろ</strong>に資金がマイナスになる見込みです。下の「基本条件の調整」パネルで、毎月の生活費・退職年齢・積立投資額や利回りなどを動かして改善シミュレーションを試してみてください。
        </div>
      )}
    </div>
  )
}
