// PlanTable.jsx
// 1年ごとのキャッシュフロー・イベント・家族年齢・資産残高（現金＋投資内訳）を表示するライフプラン年表。

import { useMemo, useState } from 'react'
import { CATEGORY_MAP } from '../utils/eventTemplates'

const formatYen = (num) => `${new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))}円`
const formatMan = (num) => {
  const man = Math.round((num || 0) / 10000)
  return `${new Intl.NumberFormat('ja-JP').format(man)}万`
}

export default function PlanTable({ base, childrenList, rows }) {
  const [compactMode, setCompactMode] = useState(false)
  const [unit, setUnit] = useState('man') // 'man' | 'yen'

  const hasFamily = Boolean(base?.hasSpouse) || (Array.isArray(childrenList) && childrenList.length > 0)
  const hasInvestment = useMemo(
    () => (rows || []).some((r) => r.endInvestment > 0 || r.investmentReturn > 0),
    [rows]
  )
  const hasAnyReturn = useMemo(
    () => (rows || []).some((r) => r.investmentReturn > 0 || r.cashInterest > 0),
    [rows]
  )

  const fmt = unit === 'man' ? formatMan : formatYen

  const visibleRows = useMemo(() => {
    if (!rows) return []
    if (!compactMode) return rows
    return rows.filter(
      (r, idx) =>
        idx === 0 ||
        idx === rows.length - 1 ||
        r.age % 5 === 0 ||
        r.age === base?.retirementAge ||
        r.endAssets < 0 ||
        (r.events && r.events.length > 0)
    )
  }, [rows, compactMode, base?.retirementAge])

  if (!rows || rows.length === 0) return null

  return (
    <div className="lp-card">
      <div className="lp-card-header">
        <div>
          <h3>📅 年次キャッシュフロー表（ライフプラン表）</h3>
          <p className="lp-card-sub">
            横スクロールで収入・支出・年間収支・年末資産（現金／投資）を1年ごとに確認できます
          </p>
        </div>

        <div className="lp-table-controls">
          <div className="lp-period-pills">
            <button
              type="button"
              className={`lp-pill ${!compactMode ? 'active' : ''}`}
              onClick={() => setCompactMode(false)}
            >
              毎年（全{rows.length}年）
            </button>
            <button
              type="button"
              className={`lp-pill ${compactMode ? 'active' : ''}`}
              onClick={() => setCompactMode(true)}
            >
              節目・イベント年
            </button>
          </div>
          <div className="lp-period-pills">
            <button
              type="button"
              className={`lp-pill ${unit === 'man' ? 'active' : ''}`}
              onClick={() => setUnit('man')}
            >
              万円
            </button>
            <button
              type="button"
              className={`lp-pill ${unit === 'yen' ? 'active' : ''}`}
              onClick={() => setUnit('yen')}
            >
              円
            </button>
          </div>
        </div>
      </div>

      <div className="lp-table-scroll">
        <table className="lp-table">
          <thead>
            <tr>
              <th className="lp-sticky-col">年 / 年齢</th>
              {hasFamily && <th>家族の年齢</th>}
              <th>主なイベント</th>
              <th className="lp-num-col">年間収入</th>
              <th className="lp-num-col">年間支出</th>
              <th className="lp-num-col">年間収支</th>
              {hasAnyReturn && <th className="lp-num-col">運用益・利息</th>}
              {hasInvestment && <th className="lp-num-col">投資残高</th>}
              <th className="lp-num-col">年末総資産</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const isShortfall = row.endAssets < 0
              const isRetirementYear = row.age === base?.retirementAge
              const activeChildren = (row.childrenAges || []).filter((c) => c.age >= 0)

              return (
                <tr
                  key={row.age}
                  className={[
                    isShortfall ? 'lp-row-shortfall' : '',
                    isRetirementYear ? 'lp-row-retire' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <td className="lp-sticky-col lp-col-age">
                    <div className="lp-age-main">{row.age}歳</div>
                    <div className="lp-age-year">{row.year}年</div>
                  </td>

                  {hasFamily && (
                    <td className="lp-col-family">
                      {row.spouseAge !== null && (
                        <span className="lp-family-tag">配 {row.spouseAge}歳</span>
                      )}
                      {activeChildren.map((c) => (
                        <span key={c.id} className="lp-family-tag">
                          {c.name} {c.age}歳
                        </span>
                      ))}
                      {row.spouseAge === null && activeChildren.length === 0 && (
                        <span className="lp-muted">—</span>
                      )}
                    </td>
                  )}

                  <td className="lp-col-events">
                    <div className="lp-event-tags">
                      {isRetirementYear && (
                        <span className="lp-event-tag lp-event-tag-retire">🌅 退職</span>
                      )}
                      {(row.events || []).map((ev, idx) => {
                        const cat = CATEGORY_MAP[ev.categoryId] || CATEGORY_MAP.other
                        return (
                          <span
                            key={`${ev.id}_${idx}`}
                            className={`lp-event-tag ${
                              ev.type === 'transfer'
                                ? 'lp-event-tag-transfer'
                                : ev.type === 'income'
                                ? 'lp-event-tag-income'
                                : 'lp-event-tag-expense'
                            }`}
                          >
                            {cat.icon} {ev.name}
                          </span>
                        )
                      })}
                      {!isRetirementYear && (!row.events || row.events.length === 0) && (
                        <span className="lp-muted">—</span>
                      )}
                    </div>
                  </td>

                  <td className="lp-num-col">{fmt(row.totalIncome)}</td>
                  <td className="lp-num-col">{fmt(row.totalExpense)}</td>
                  <td
                    className={`lp-num-col ${
                      row.annualBalance < 0 ? 'lp-text-danger' : 'lp-text-primary'
                    }`}
                  >
                    {row.annualBalance >= 0 ? '+' : ''}
                    {fmt(row.annualBalance)}
                  </td>
                  {hasAnyReturn && (
                    <td className="lp-num-col lp-muted">
                      {(row.investmentReturn || 0) + (row.cashInterest || 0) > 0
                        ? `+${fmt((row.investmentReturn || 0) + (row.cashInterest || 0))}`
                        : '—'}
                    </td>
                  )}
                  {hasInvestment && (
                    <td className="lp-num-col lp-muted">{fmt(row.endInvestment)}</td>
                  )}
                  <td
                    className={`lp-num-col lp-col-assets ${
                      isShortfall ? 'lp-text-danger' : ''
                    }`}
                  >
                    {fmt(row.endAssets)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
