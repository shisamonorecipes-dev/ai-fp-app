// LifePlanPage.jsx
// ライフプランニング表の親ページ（/life-plan）。
// 保存データの有無で「初回アンケート（SurveyWizard）」と「ダッシュボード」を切り替える。

import { useMemo, useState } from 'react'
import { useLifePlan } from './hooks/useLifePlan'
import { useCustomItems } from './hooks/useCustomItems'
import { calculateLifePlan, INCOME_SCENARIOS } from './utils/lifePlanCalculator'
import SurveyWizard from './components/SurveyWizard'
import SummaryCards from './components/SummaryCards'
import AssetChart from './components/AssetChart'
import BaseSettingsPanel from './components/BaseSettingsPanel'
import ChildrenManager from './components/ChildrenManager'
import EventList from './components/EventList'
import EventEditorModal from './components/EventEditorModal'
import PlanTable from './components/PlanTable'
import LifePlanHelpModal from './components/LifePlanHelpModal'
import './lifeplan.css'

export default function LifePlanPage() {
  const {
    plan,
    hasPlan,
    savePlan,
    updateBase,
    addEvent,
    updateEvent,
    deleteEvent,
    addChild,
    deleteChild,
    resetPlan,
  } = useLifePlan()

  const { customItems, addCustomItem, deleteCustomItem } = useCustomItems()

  const [isRetakingSurvey, setIsRetakingSurvey] = useState(false)
  const [incomeScenarioId, setIncomeScenarioId] = useState('standard')
  const [isEventModalOpen, setIsEventModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [isHelpOpen, setIsHelpOpen] = useState(false)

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

  const handleOpenAddEvent = () => {
    setEditingEvent(null)
    setIsEventModalOpen(true)
  }

  const handleOpenEditEvent = (ev) => {
    setEditingEvent(ev)
    setIsEventModalOpen(true)
  }

  const handleSaveEvent = (payload) => {
    if (editingEvent) {
      updateEvent(editingEvent.id, payload)
    } else {
      addEvent(payload)
    }
  }

  const showSurvey = !hasPlan || isRetakingSurvey

  return (
    <div className="lp-page">
      <div className="lp-header">
        <button
          type="button"
          className="lp-help-link"
          onClick={() => setIsHelpOpen(true)}
        >
          ※このライフプランの使い方・計算の前提※
        </button>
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

            {/* 4. お子さま・教育費の管理 */}
            <ChildrenManager
              base={plan.base}
              childrenList={plan.children}
              events={plan.events}
              onAddChild={addChild}
              onDeleteChild={deleteChild}
            />

            {/* 5. ライフイベント一覧（9カテゴリ絞込・追加・編集・削除） */}
            <EventList
              events={plan.events}
              childrenList={plan.children}
              onOpenAdd={handleOpenAddEvent}
              onOpenEdit={handleOpenEditEvent}
              onDeleteEvent={deleteEvent}
            />

            {/* 6. 年次キャッシュフロー表（ライフプラン表） */}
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

            {/* イベント追加・編集モーダル */}
            <EventEditorModal
              isOpen={isEventModalOpen}
              onClose={() => {
                setIsEventModalOpen(false)
                setEditingEvent(null)
              }}
              onSave={handleSaveEvent}
              editEvent={editingEvent}
              currentAge={plan.base.currentAge}
              customItems={customItems}
              onAddCustomItem={addCustomItem}
              onDeleteCustomItem={deleteCustomItem}
            />
          </div>
        )
      )}

      {/* 使い方ガイドモーダル */}
      <LifePlanHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  )
}
