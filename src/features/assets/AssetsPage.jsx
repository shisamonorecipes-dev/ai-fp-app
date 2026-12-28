// AssetsPage.jsx
// 資産管理（アセットアロケーション）機能の親ページ（/assets）。
// 段階1では、独立土台・ライフプラン連携ステータス・10資産クラスおよびGPIF基準5モデルの準備状況を確認できる画面を構築。
// 段階2〜4で明細管理・ドーナツグラフ・リスク診断・リバランス・暴落試算・推移記録・ヘルプを組み込む。

import { useMemo } from 'react'
import { ASSET_CLASSES, ACCOUNT_TYPES } from './utils/assetClasses'
import { MODEL_PORTFOLIOS } from './utils/modelPortfolios'
import { readLifePlanSnapshot } from './utils/assetsBridge'
import { useAssets } from './hooks/useAssets'
import './assets.css'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))

export default function AssetsPage() {
  const { data } = useAssets()
  const lpSnapshot = useMemo(() => readLifePlanSnapshot(), [])

  return (
    <div className="as-page">
      <div className="as-header">
        <h2>資産管理（アセットアロケーション）</h2>
        <p className="as-subtitle">
          保有資産の配分を可視化し、リスク許容度に応じた目標バランス・リバランスを試算します
        </p>
      </div>

      {/* 段階1 確認用：ライフプラン相互連携（読み取りステータス） */}
      <div className="as-card">
        <div className="as-card-header">
          <h3>🔗 ライフプランとの連携ステータス</h3>
          <span className="as-badge as-badge-ok">独立設計・準備完了</span>
        </div>
        <p className="as-desc">
          ライフプランのデータとは専用ブリッジ経由で安全に相互連携します（自動上書きはせず、ボタン操作＋確認後にのみ反映）。
        </p>

        {lpSnapshot.available ? (
          <div className="as-bridge-grid">
            <div className="as-bridge-box">
              <span className="as-bridge-label">現在の年齢 / 退職予定</span>
              <strong className="as-bridge-val">
                {lpSnapshot.currentAge ?? '—'}歳 / {lpSnapshot.retirementAge ?? '—'}歳
              </strong>
            </div>
            <div className="as-bridge-box">
              <span className="as-bridge-label">現金・預貯金（ライフプラン設定）</span>
              <strong className="as-bridge-val">{formatYen(lpSnapshot.cashAssets)} 円</strong>
            </div>
            <div className="as-bridge-box">
              <span className="as-bridge-label">投資資産（ライフプラン設定）</span>
              <strong className="as-bridge-val">{formatYen(lpSnapshot.investmentAssets)} 円</strong>
            </div>
            <div className="as-bridge-box">
              <span className="as-bridge-label">投資の想定利回り</span>
              <strong className="as-bridge-val">年 {lpSnapshot.investmentReturnRate}%</strong>
            </div>
          </div>
        ) : (
          <div className="as-empty-box">{lpSnapshot.note}</div>
        )}
      </div>

      {/* 段階1 確認用：準備済みの10資産クラス・5口座区分・5モデル */}
      <div className="as-card">
        <div className="as-card-header">
          <h3>📦 準備済みの資産クラス（{ASSET_CLASSES.length}分類）＆ 口座区分（{ACCOUNT_TYPES.length}分類）</h3>
        </div>
        <div className="as-chip-list">
          {ASSET_CLASSES.map((cls) => (
            <span key={cls.id} className="as-chip">
              <span>{cls.icon}</span>
              <span>{cls.label}</span>
            </span>
          ))}
        </div>
        <div className="as-divider" />
        <div className="as-chip-list">
          {ACCOUNT_TYPES.map((acc) => (
            <span key={acc.id} className="as-chip as-chip-sub">
              <span>{acc.icon}</span>
              <span>{acc.label}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="as-card">
        <div className="as-card-header">
          <h3>🎯 準備済みのGPIF基準モデル配分（{MODEL_PORTFOLIOS.length}タイプ）</h3>
        </div>
        <div className="as-model-preview-grid">
          {MODEL_PORTFOLIOS.map((m) => (
            <div key={m.id} className="as-model-preview-box">
              <div className="as-model-preview-title">
                <strong>{m.label}</strong>
                <span className="as-badge as-badge-muted">株式 {m.stockRatio}%</span>
              </div>
              <p className="as-model-preview-desc">{m.summary}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="as-card as-next-card">
        <h3>🚧 段階1（独立土台・計算エンジン）構築完了</h3>
        <p className="as-desc" style={{ marginBottom: 0 }}>
          登録済み明細：{data.holdings.length}件。次の段階2では、保有資産の明細管理（固定保有フラグ対応）・ドーナツグラフ切替・ライフプラン相互連携ボタンを組み込みます。
        </p>
      </div>
    </div>
  )
}
