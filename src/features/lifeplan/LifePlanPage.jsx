// LifePlanPage.jsx
// ライフプランニング表の親ページ（/life-plan）。
// 保存データの有無で「初回アンケート（SurveyWizard）」と「ダッシュボード」を切り替える。

import { useMemo, useState } from 'react'
import { useLifePlan } from './hooks/useLifePlan'
import { calculateLifePlan, INCOME_SCENARIOS } from './utils/lifePlanCalculator'
import { CATEGORY_MAP } from './utils/eventTemplates'
import SurveyWizard from './components/SurveyWizard'
import SummaryCards from './components/SummaryCards'
import AssetChart from './components/AssetChart'
import BaseSettingsPanel from './components/BaseSettingsPanel'
import PlanTable from './components/PlanTable'
import './lifeplan.css'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))

export default function LifePlanPage() {
  const { plan, hasPlan, savePlan, updateBase, resetPlan } = useLifePlan()
  const [isRetakingSurvey, setIsRetakingSurvey] = useState(false)
  const [incomeScenarioId, setIncomeScenarioId] = useState('standard')

  const activeScenario =
    INCOME_SCENARIOS.find((s) => s.id === incomeScenarioId) || INCOME_SCENARIOS[0]

  const simulation = useMemo(() => {
    if (!plan) return null
    return calculateLifePlan(plan, { incomeMultiplier: activeScenario.multiplier })
  }, [plan, activeScenario.multiplier])

  const handleSurveyComplete = (newPlan) => {
    savePlan(newPlan)
    setIncomeScenarioId('standard')
    setIsRetakingSurvey(false)
  }

  const handleReset = () => {
    if (window.confirm('ライフプランの入力データを初期化して、最初のアンケートからやり直しますか？')) {
      resetPlan()
      setIncomeScenarioId('standard')
      setIsRetakingSurvey(false)
    }
  }

  const showSurvey = !hasPlan || isRetakingSurvey

  return (
    <div className="lp-page">
      <div className="lp-header">
        <h2>ライフプランニング表</h2>
        <p className="lp-subtitle">
          {showSurvey
            ? 'いくつかの質問に答えるだけで、100歳までの資産推移のたたき台を自動作成します'
            : '基本条件やライフイベントを調整しながら、100歳までの家計をリアルタイムに試算できます'}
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
            {/* 1. 概要カード */}
            <SummaryCards
              base={plan.base}
              summary={simulation.summary}
              incomeScenarioLabel={activeScenario.label}
            />

            {/* 2. 複合資産推移＆収支グラフ（収入シナリオ切替付き） */}
            <AssetChart
              base={plan.base}
              rows={simulation.rows}
              incomeScenarioId={incomeScenarioId}
              onChangeIncomeScenario={setIncomeScenarioId}
            />

            {/* 3. 基本条件のリアルタイム調整パネル */}
            <BaseSettingsPanel base={plan.base} onUpdateBase={updateBase} />

            {/* 4. 登録済みイベント一覧（段階4で追加・編集・子ども管理UIへ拡張） */}
            {plan.events.length > 0 && (
              <div className="lp-card">
                <div className="lp-card-header">
                  <div>
                    <h3>🗓️ 登録済みのライフイベント（{plan.events.length}件）</h3>
                    <p className="lp-card-sub">
                      次の段階4で、ここからの自由なイベント追加・個別編集・子ども追加に対応します
                    </p>
                  </div>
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
                          {ev.inflationLinked && (
                            <span className="lp-event-preview-tag">物価連動</span>
                          )}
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

            {/* 5. 年次キャッシュフロー表（ライフプラン表） */}
            <PlanTable
              base={plan.base}
              childrenList={plan.children}
              rows={simulation.rows}
            />

            {/* フッター操作 */}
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
