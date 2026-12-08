// LifePlanPage.jsx
// ライフプランニング表の親ページ（/life-plan）。
// 段階1では、連携データの読み取りステータス・テンプレート準備状況を確認できる土台を構築。
// 段階2以降でアンケート画面（SurveyWizard）およびダッシュボードを接続する。

import { useMemo, useState } from 'react'
import { getInitialBridgeData } from './utils/dataBridge'
import { EVENT_CATEGORIES, EVENT_TEMPLATES } from './utils/eventTemplates'
import { useLifePlan } from './hooks/useLifePlan'
import './lifeplan.css'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))

export default function LifePlanPage() {
  const { hasPlan } = useLifePlan()
  const [expenseMonths, setExpenseMonths] = useState(3)

  const bridgeData = useMemo(
    () => getInitialBridgeData(expenseMonths),
    [expenseMonths]
  )

  const { household, simulator } = bridgeData

  return (
    <div className="lp-page">
      <div className="lp-header">
        <h2>ライフプランニング表</h2>
        <p className="lp-subtitle">
          現在の年齢・収支・将来のイベントから、100歳までの資産推移を見える化します
        </p>
      </div>

      {/* 段階1 確認用：データ連携（読み取り専用）ステータス */}
      <div className="lp-card">
        <div className="lp-card-header">
          <h3>🔗 他機能からのデータ連携（読み取り専用）</h3>
          <span className="lp-badge lp-badge-ok">独立設計・準備完了</span>
        </div>
        <p className="lp-desc">
          家計簿や手取り計算のデータは読み取りのみで参照します。元のデータは一切変更されません。
        </p>

        <div className="lp-bridge-grid">
          <div className="lp-bridge-item">
            <div className="lp-bridge-label">🧮 手取り計算からの連携</div>
            {simulator.available && simulator.estimatedAnnualTakeHome !== null ? (
              <>
                <div className="lp-bridge-value">
                  年額 約 {formatYen(simulator.estimatedAnnualTakeHome)} 円
                </div>
                <div className="lp-bridge-note">{simulator.sourceNote}</div>
                {simulator.snapshots.length > 0 && (
                  <div className="lp-bridge-sub">
                    保存済みの比較シナリオ：{simulator.snapshots.length}件（選択可能）
                  </div>
                )}
              </>
            ) : (
              <div className="lp-bridge-empty">{simulator.sourceNote}</div>
            )}
          </div>

          <div className="lp-bridge-item">
            <div className="lp-bridge-label-row">
              <span className="lp-bridge-label">🏠 家計簿からの連携（生活費）</span>
              <div className="lp-period-pills">
                {[3, 6, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`lp-pill ${expenseMonths === m ? 'active' : ''}`}
                    onClick={() => setExpenseMonths(m)}
                  >
                    直近{m}か月
                  </button>
                ))}
              </div>
            </div>
            {household.available && household.monthlyExpenseAvg !== null ? (
              <>
                <div className="lp-bridge-value">
                  月額 約 {formatYen(household.monthlyExpenseAvg)} 円
                </div>
                <div className="lp-bridge-note">{household.sourceNote}</div>
              </>
            ) : (
              <div className="lp-bridge-empty">{household.sourceNote}</div>
            )}
          </div>
        </div>
      </div>

      {/* 段階1 確認用：準備済みの基盤情報 */}
      <div className="lp-card">
        <div className="lp-card-header">
          <h3>📦 準備済みのイベントカテゴリ（{EVENT_CATEGORIES.length}カテゴリ・{EVENT_TEMPLATES.length}項目）</h3>
        </div>
        <div className="lp-category-chips">
          {EVENT_CATEGORIES.map((cat) => {
            const count = EVENT_TEMPLATES.filter((t) => t.categoryId === cat.id).length
            return (
              <span key={cat.id} className="lp-category-chip">
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
                <span className="lp-chip-count">{count}</span>
              </span>
            )
          })}
        </div>
      </div>

      {/* 次の段階の案内 */}
      <div className="lp-card lp-next-card">
        <h3>🚧 段階1（土台・計算エンジン）構築完了</h3>
        <p className="lp-desc">
          {hasPlan
            ? '保存済みのライフプランデータがあります。'
            : '次の段階2では、約10問のアンケート画面と「60点のたたき台」自動作成機能をここへ組み込みます。'}
        </p>
      </div>
    </div>
  )
}
