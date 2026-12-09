// SummaryCards.jsx
// ダッシュボード上部に表示する4枚の概要カード（現在資産・退職時資産・100歳時資産・資金ショート判定）。

const formatMan = (num) =>
  `${new Intl.NumberFormat('ja-JP').format(Math.round((num || 0) / 10000))}万円`

export default function SummaryCards({ base, summary }) {
  if (!base || !summary) return null

  const hasShortfall = summary.shortfallAge !== null

  return (
    <div className="lp-summary-section">
      <div className="lp-summary-grid">
        <div className="lp-summary-card">
          <div className="lp-summary-label">現在の金融資産</div>
          <div className="lp-summary-value">{formatMan(summary.currentAssets)}</div>
          <div className="lp-summary-sub">{base.currentAge}歳時点</div>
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
            運用 {base.investmentReturnRate}% / 物価 {base.inflationRate}% / 昇給 {base.salaryGrowthRate}%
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
          💡 <strong>{summary.shortfallAge}歳ごろ</strong>に資金がマイナスになる見込みです。下の「基本条件の調整」パネルで、毎月の生活費・退職年齢・運用利回りなどを動かして改善シミュレーションを試してみてください。
        </div>
      )}
    </div>
  )
}
