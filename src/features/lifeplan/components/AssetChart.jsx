// AssetChart.jsx
// 100歳までの資産残高推移（面グラフ・マイナス時は赤）と年次収支（棒グラフ）を重ねて表示する複合グラフ。
// - ツールチップは z-index 最前面＋凡例を上部に配置して、イベントが多い年でも文字が重ならない設計。
// - 収入シナリオ（標準 100% / やや慎重 -15% / 厳しめ -30%）のワンクリック切替を搭載。

import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ReferenceLine,
  Legend,
} from 'recharts'
import { CATEGORY_MAP } from '../utils/eventTemplates'
import { INCOME_SCENARIOS } from '../utils/lifePlanCalculator'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))
const formatMan = (num) => `${new Intl.NumberFormat('ja-JP').format(Math.round((num || 0) / 10000))}万`

function CustomChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload
  if (!row) return null

  const activeChildren = (row.childrenAges || []).filter((c) => c.age >= 0)
  const hasInvestmentSplit = row.endInvestment > 0 || row.investmentContribution > 0

  return (
    <div className="lp-chart-tooltip">
      <div className="lp-tooltip-header">
        <strong>
          {row.year}年（{row.age}歳）
        </strong>
        {row.spouseAge !== null && (
          <span className="lp-tooltip-family">配偶者 {row.spouseAge}歳</span>
        )}
        {activeChildren.map((c) => (
          <span key={c.id} className="lp-tooltip-family">
            {c.name} {c.age}歳
          </span>
        ))}
      </div>

      <div className="lp-tooltip-row lp-tooltip-assets">
        <span>年末の総資産</span>
        <strong className={row.endAssets < 0 ? 'lp-text-danger' : 'lp-text-primary'}>
          {formatYen(row.endAssets)} 円
        </strong>
      </div>

      {hasInvestmentSplit && (
        <div className="lp-tooltip-sub-split">
          <span>現金 {formatMan(row.endCash)}</span>
          <span>／</span>
          <span>投資 {formatMan(row.endInvestment)}</span>
        </div>
      )}

      <div className="lp-tooltip-divider" />

      <div className="lp-tooltip-row">
        <span style={{ color: '#4FC3F7' }}>年間収入</span>
        <span>+{formatYen(row.totalIncome)} 円</span>
      </div>
      <div className="lp-tooltip-row">
        <span style={{ color: '#FF8A65' }}>年間支出</span>
        <span>-{formatYen(row.totalExpense)} 円</span>
      </div>
      <div className="lp-tooltip-row">
        <span>年間収支</span>
        <span className={row.annualBalance < 0 ? 'lp-text-danger' : 'lp-text-primary'}>
          {row.annualBalance >= 0 ? '+' : ''}
          {formatYen(row.annualBalance)} 円
        </span>
      </div>
      {row.investmentReturn > 0 && (
        <div className="lp-tooltip-row">
          <span style={{ color: '#AED581' }}>運用益（投資分）</span>
          <span>+{formatYen(row.investmentReturn)} 円</span>
        </div>
      )}
      {row.cashInterest > 0 && (
        <div className="lp-tooltip-row">
          <span style={{ color: '#80DEEA' }}>預金利息（現金分）</span>
          <span>+{formatYen(row.cashInterest)} 円</span>
        </div>
      )}

      {row.events && row.events.length > 0 && (
        <>
          <div className="lp-tooltip-divider" />
          <div className="lp-tooltip-events">
            <div className="lp-tooltip-events-title">この年のイベント</div>
            {row.events.slice(0, 5).map((ev, idx) => {
              const cat = CATEGORY_MAP[ev.categoryId] || CATEGORY_MAP.other
              return (
                <div key={`${ev.id}_${idx}`} className="lp-tooltip-event-item">
                  <span>
                    {cat.icon} {ev.name}
                  </span>
                  <span
                    className={
                      ev.type === 'transfer'
                        ? 'lp-text-transfer'
                        : ev.type === 'income'
                        ? 'lp-text-primary'
                        : 'lp-text-expense'
                    }
                  >
                    {ev.isOverrideMarker
                      ? `${formatMan(ev.amount)}/年`
                      : ev.type === 'transfer'
                      ? `⇄ ${formatMan(ev.amount)}`
                      : `${ev.type === 'income' ? '+' : '-'}${formatMan(ev.amount)}`}
                  </span>
                </div>
              )
            })}
            {row.events.length > 5 && (
              <div className="lp-tooltip-more">ほか {row.events.length - 5} 件...</div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default function AssetChart({
  base,
  rows,
  incomeScenarioId = 'standard',
  onChangeIncomeScenario,
}) {
  const [showCashflowBars, setShowCashflowBars] = useState(true)

  const gradientOffset = useMemo(() => {
    if (!rows || rows.length === 0) return 1
    const values = rows.map((r) => r.endAssets)
    const maxVal = Math.max(...values)
    const minVal = Math.min(...values)
    if (maxVal <= 0) return 0
    if (minVal >= 0) return 1
    return maxVal / (maxVal - minVal)
  }, [rows])

  if (!rows || rows.length === 0) return null

  return (
    <div className="lp-card lp-chart-card">
      <div className="lp-card-header">
        <div>
          <h3>📈 100歳までの資産推移＆年間収支グラフ</h3>
          <p className="lp-card-sub">
            カーソルを合わせる（タップする）と、その年の収支・現金/投資内訳・イベントが見られます
          </p>
        </div>
        <div className="lp-period-pills">
          <button
            type="button"
            className={`lp-pill ${showCashflowBars ? 'active' : ''}`}
            onClick={() => setShowCashflowBars(true)}
          >
            資産＋収支
          </button>
          <button
            type="button"
            className={`lp-pill ${!showCashflowBars ? 'active' : ''}`}
            onClick={() => setShowCashflowBars(false)}
          >
            資産のみ
          </button>
        </div>
      </div>

      {/* 収入ストレスチェック（ボラティリティ耐性確認） */}
      {onChangeIncomeScenario && (() => {
        const activeScenario =
          INCOME_SCENARIOS.find((s) => s.id === incomeScenarioId) || INCOME_SCENARIOS[0]
        const spouseWorking =
          base?.hasSpouse && base?.spouseEmploymentType !== 'none' && (base?.spouseAnnualNetIncome || 0) > 0
        const baseWorkAnnual =
          (Number(base?.annualNetIncome) || 0) +
          (spouseWorking ? Number(base?.spouseAnnualNetIncome) || 0 : 0)
        const adjustedAnnual = Math.round(baseWorkAnnual * activeScenario.multiplier)
        const diffAnnual = baseWorkAnnual - adjustedAnnual
        const endWorkAge = Math.max(base?.currentAge || 0, (base?.retirementAge || 65) - 1)

        return (
          <div className="lp-scenario-wrap">
            <div className="lp-scenario-bar">
              <span className="lp-scenario-label">
                🧪 収入シナリオ（ざっくり下振れテスト）：
              </span>
              <div className="lp-period-pills">
                {INCOME_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    className={`lp-pill ${
                      incomeScenarioId === sc.id
                        ? sc.id === 'standard'
                          ? 'active'
                          : 'lp-pill-warn'
                        : ''
                    }`}
                    onClick={() => onChangeIncomeScenario(sc.id)}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>
            {activeScenario.multiplier < 1 && (
              <div className="lp-scenario-detail">
                適用内容：<strong>{base?.currentAge}歳〜{endWorkAge}歳（退職まで）</strong>の
                {spouseWorking ? '世帯の現役手取り' : '現役手取り'}を
                <strong> 年 {formatMan(baseWorkAnnual)}円 → 年 {formatMan(adjustedAnnual)}円</strong>
                （<span className="lp-text-danger">毎年 -{formatMan(diffAnnual)}円</span>）で試算中
              </div>
            )}
          </div>
        )
      })()}

      <div className="lp-chart-box lp-chart-box-lg">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 8, right: showCashflowBars ? 12 : 16, left: 6, bottom: 8 }}
          >
            <defs>
              <linearGradient id="lpAssetFillGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset={gradientOffset} stopColor="#05D58B" stopOpacity={0.34} />
                <stop offset={gradientOffset} stopColor="#FF5252" stopOpacity={0.36} />
              </linearGradient>
              <linearGradient id="lpAssetStrokeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset={gradientOffset} stopColor="#05D58B" stopOpacity={1} />
                <stop offset={gradientOffset} stopColor="#FF5252" stopOpacity={1} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />

            <XAxis
              dataKey="age"
              stroke="var(--text-secondary)"
              tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
              tickFormatter={(v) => `${v}歳`}
            />

            <YAxis
              yAxisId="assets"
              stroke="var(--text-secondary)"
              tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
              tickFormatter={formatMan}
              width={56}
            />

            {showCashflowBars && (
              <YAxis
                yAxisId="cashflow"
                orientation="right"
                stroke="var(--text-secondary)"
                tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                tickFormatter={formatMan}
                width={52}
              />
            )}

            <Legend
              verticalAlign="top"
              align="right"
              wrapperStyle={{ fontSize: '12px', paddingBottom: '12px', zIndex: 1 }}
            />

            <RechartsTooltip
              content={<CustomChartTooltip />}
              wrapperStyle={{ zIndex: 100, pointerEvents: 'none' }}
              cursor={{ fill: 'rgba(255, 255, 255, 0.06)', stroke: 'rgba(255, 255, 255, 0.25)' }}
            />

            <ReferenceLine yAxisId="assets" y={0} stroke="#FF5252" strokeDasharray="4 4" />

            {base?.retirementAge && (
              <ReferenceLine
                yAxisId="assets"
                x={base.retirementAge}
                stroke="#FFB74D"
                strokeDasharray="3 3"
                label={{
                  value: `退職 ${base.retirementAge}歳`,
                  position: 'insideTopRight',
                  fill: '#FFB74D',
                  fontSize: 11,
                }}
              />
            )}

            {showCashflowBars && (
              <Bar
                yAxisId="cashflow"
                dataKey="totalIncome"
                name="年間収入"
                fill="rgba(79, 195, 247, 0.45)"
                radius={[2, 2, 0, 0]}
                maxBarSize={12}
              />
            )}

            {showCashflowBars && (
              <Bar
                yAxisId="cashflow"
                dataKey="totalExpense"
                name="年間支出"
                fill="rgba(255, 138, 101, 0.45)"
                radius={[2, 2, 0, 0]}
                maxBarSize={12}
              />
            )}

            <Area
              yAxisId="assets"
              type="monotone"
              dataKey="endAssets"
              name="年末総資産"
              stroke="url(#lpAssetStrokeGrad)"
              strokeWidth={2.5}
              fill="url(#lpAssetFillGrad)"
              dot={false}
              activeDot={{ r: 5, strokeWidth: 0, fill: '#05D58B' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <p className="lp-note-text">
        ※投資資産には投資利回り、現金には詳細条件の預金金利（初期値0%）が適用されます。現金が不足する年は投資資産から自動取り崩しされます。
      </p>
    </div>
  )
}
