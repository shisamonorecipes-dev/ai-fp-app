// LifePlanPage.jsx
// ライフプランニング表の親ページ（/life-plan）。
// 保存データの有無で「初回アンケート（SurveyWizard）」と「結果画面」を切り替える。
// 段階2ではアンケート完了後にたたき台のサマリー・資産推移グラフ・自動生成イベントを表示する。

import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ReferenceLine,
} from 'recharts'
import { useLifePlan } from './hooks/useLifePlan'
import { calculateLifePlan } from './utils/lifePlanCalculator'
import { CATEGORY_MAP } from './utils/eventTemplates'
import SurveyWizard from './components/SurveyWizard'
import './lifeplan.css'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))
const formatMan = (num) => `${new Intl.NumberFormat('ja-JP').format(Math.round((num || 0) / 10000))}万円`

export default function LifePlanPage() {
  const { plan, hasPlan, savePlan, resetPlan } = useLifePlan()
  const [isRetakingSurvey, setIsRetakingSurvey] = useState(false)

  const simulation = useMemo(() => {
    if (!plan) return null
    return calculateLifePlan(plan)
  }, [plan])

  const handleSurveyComplete = (newPlan) => {
    savePlan(newPlan)
    setIsRetakingSurvey(false)
  }

  const handleReset = () => {
    if (window.confirm('ライフプランの入力データを初期化して、最初のアンケートからやり直しますか？')) {
      resetPlan()
      setIsRetakingSurvey(false)
    }
  }

  // プラス・マイナス境界のグラデーション位置（0円ラインで緑↔赤を切り替え）
  const gradientOffset = useMemo(() => {
    if (!simulation || simulation.rows.length === 0) return 1
    const values = simulation.rows.map((r) => r.endAssets)
    const maxVal = Math.max(...values)
    const minVal = Math.min(...values)
    if (maxVal <= 0) return 0
    if (minVal >= 0) return 1
    return maxVal / (maxVal - minVal)
  }, [simulation])

  const showSurvey = !hasPlan || isRetakingSurvey

  return (
    <div className="lp-page">
      <div className="lp-header">
        <h2>ライフプランニング表</h2>
        <p className="lp-subtitle">
          {showSurvey
            ? 'いくつかの質問に答えるだけで、100歳までの資産推移のたたき台を自動作成します'
            : '現在の条件から100歳までの資産推移をシミュレーションしています'}
        </p>
      </div>

      {showSurvey ? (
        <SurveyWizard
          onComplete={handleSurveyComplete}
          onCancel={hasPlan ? () => setIsRetakingSurvey(false) : null}
        />
      ) : (
        simulation && (
          <div className="lp-dashboard">
            {/* サマリーカード */}
            <div className="lp-summary-grid">
              <div className="lp-summary-card">
                <div className="lp-summary-label">現在の金融資産</div>
                <div className="lp-summary-value">{formatMan(simulation.summary.currentAssets)}</div>
                <div className="lp-summary-sub">{plan.base.currentAge}歳時点</div>
              </div>

              <div className="lp-summary-card">
                <div className="lp-summary-label">退職時点の予想資産</div>
                <div
                  className={`lp-summary-value ${
                    simulation.summary.assetsAtRetirement < 0 ? 'lp-text-danger' : ''
                  }`}
                >
                  {formatMan(simulation.summary.assetsAtRetirement)}
                </div>
                <div className="lp-summary-sub">{simulation.summary.retirementAge}歳時点</div>
              </div>

              <div className="lp-summary-card">
                <div className="lp-summary-label">100歳時点の予想資産</div>
                <div
                  className={`lp-summary-value ${
                    simulation.summary.assetsAtEnd < 0 ? 'lp-text-danger' : 'lp-text-primary'
                  }`}
                >
                  {formatMan(simulation.summary.assetsAtEnd)}
                </div>
                <div className="lp-summary-sub">現在価値ベース（物価・昇給 {plan.base.inflationRate}%）</div>
              </div>

              <div
                className={`lp-summary-card ${
                  simulation.summary.shortfallAge !== null ? 'lp-summary-alert' : 'lp-summary-safe'
                }`}
              >
                <div className="lp-summary-label">資金ショートの目安</div>
                {simulation.summary.shortfallAge !== null ? (
                  <>
                    <div className="lp-summary-value lp-text-danger">
                      {simulation.summary.shortfallAge}歳で不足
                    </div>
                    <div className="lp-summary-sub">
                      最小資産：{formatMan(simulation.summary.minAssets)}（{simulation.summary.minAssetsAge}歳）
                    </div>
                  </>
                ) : (
                  <>
                    <div className="lp-summary-value lp-text-primary">100歳まで安心</div>
                    <div className="lp-summary-sub">
                      最小資産：{formatMan(simulation.summary.minAssets)}（{simulation.summary.minAssetsAge}歳）
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 資産推移グラフ */}
            <div className="lp-card">
              <div className="lp-card-header">
                <h3>📈 100歳までの資産残高推移（たたき台）</h3>
                <span className="lp-badge lp-badge-ok">
                  運用利回り {plan.base.investmentReturnRate}%
                </span>
              </div>
              <div className="lp-chart-box">
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart
                    data={simulation.rows}
                    margin={{ top: 16, right: 16, left: 8, bottom: 8 }}
                  >
                    <defs>
                      <linearGradient id="lpAssetSplitColor" x1="0" y1="0" x2="0" y2="1">
                        <stop offset={gradientOffset} stopColor="#05D58B" stopOpacity={0.35} />
                        <stop offset={gradientOffset} stopColor="#FF5252" stopOpacity={0.35} />
                      </linearGradient>
                      <linearGradient id="lpAssetStrokeColor" x1="0" y1="0" x2="0" y2="1">
                        <stop offset={gradientOffset} stopColor="#05D58B" stopOpacity={1} />
                        <stop offset={gradientOffset} stopColor="#FF5252" stopOpacity={1} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis
                      dataKey="age"
                      stroke="var(--text-secondary)"
                      tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                      tickFormatter={(v) => `${v}歳`}
                    />
                    <YAxis
                      stroke="var(--text-secondary)"
                      tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                      tickFormatter={(v) => `${Math.round(v / 10000)}万`}
                    />
                    <ReferenceLine y={0} stroke="#FF5252" strokeDasharray="4 4" />
                    <RechartsTooltip
                      labelFormatter={(age) => {
                        const row = simulation.rows.find((r) => r.age === age)
                        return row ? `${row.year}年（${age}歳）` : `${age}歳`
                      }}
                      formatter={(value) => [`${formatYen(value)} 円`, '年末の資産残高']}
                      contentStyle={{
                        backgroundColor: '#1E232D',
                        border: '1px solid #2c323a',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="endAssets"
                      stroke="url(#lpAssetStrokeColor)"
                      strokeWidth={2.5}
                      fill="url(#lpAssetSplitColor)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="lp-note-text">
                ※年金・退職金は働き方に応じた目安額で試算しています。実際の受給額はねんきん定期便等でご確認ください。
              </p>
            </div>

            {/* 回答から自動作成された条件・イベント概要 */}
            <div className="lp-card">
              <div className="lp-card-header">
                <h3>📝 アンケートから自動作成された条件</h3>
              </div>
              <div className="lp-condition-grid">
                <div className="lp-condition-item">
                  <span>本人 手取り年収</span>
                  <strong>{formatYen(plan.base.annualNetIncome)} 円</strong>
                </div>
                {plan.base.hasSpouse && (
                  <div className="lp-condition-item">
                    <span>配偶者 手取り年収</span>
                    <strong>{formatYen(plan.base.spouseAnnualNetIncome)} 円</strong>
                  </div>
                )}
                <div className="lp-condition-item">
                  <span>毎月の生活費</span>
                  <strong>{formatYen(plan.base.monthlyLivingCost)} 円 / 月</strong>
                </div>
                <div className="lp-condition-item">
                  <span>公的年金（目安・65歳〜）</span>
                  <strong>
                    年 {formatYen(plan.base.annualPension + (plan.base.hasSpouse ? plan.base.spouseAnnualPension : 0))} 円
                  </strong>
                </div>
              </div>

              {plan.events.length > 0 && (
                <div className="lp-auto-events">
                  <div className="lp-sub-label">
                    自動生成されたイベント（{plan.events.length}件）
                  </div>
                  <div className="lp-event-preview-list">
                    {plan.events.map((ev) => {
                      const cat = CATEGORY_MAP[ev.categoryId] || CATEGORY_MAP.other
                      return (
                        <div key={ev.id} className="lp-event-preview-row">
                          <div className="lp-event-preview-left">
                            <span>{cat.icon}</span>
                            <span className="lp-event-preview-name">{ev.name}</span>
                            <span className="lp-event-preview-age">
                              {ev.frequency === 'once'
                                ? `${ev.startAge}歳`
                                : `${ev.startAge}〜${ev.endAge}歳`}
                            </span>
                          </div>
                          <span
                            className={
                              ev.type === 'income' ? 'lp-text-primary' : 'lp-text-expense'
                            }
                          >
                            {ev.type === 'income' ? '+' : '-'}
                            {formatYen(ev.amount)}円
                            {ev.frequency !== 'once' ? '/年' : ''}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* アクション */}
            <div className="lp-footer-actions">
              <button
                type="button"
                className="lp-btn-secondary"
                onClick={() => setIsRetakingSurvey(true)}
              >
                🔄 アンケートをやり直す
              </button>
              <button
                type="button"
                className="lp-btn-ghost"
                onClick={handleReset}
              >
                データを初期化する
              </button>
            </div>
          </div>
        )
      )}
    </div>
  )
}
