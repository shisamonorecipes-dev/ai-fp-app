// EventList.jsx
// 登録済みのライフイベントを9カテゴリ＋子ども別に絞り込み・時系列一覧・編集・削除できるコンポーネント。

import { useMemo, useState } from 'react'
import { EVENT_CATEGORIES, CATEGORY_MAP } from '../utils/eventTemplates'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))

function formatAgeLabel(ev) {
  if (ev.isIncomeOverride) return `${ev.startAge}歳〜（手取り変更）`
  if (ev.frequency === 'once') return `${ev.startAge}歳`
  if (ev.frequency === 'repeat') {
    return `${ev.startAge}〜${ev.endAge}歳（${ev.repeatInterval || 1}年ごと）`
  }
  return `${ev.startAge}〜${ev.endAge}歳（毎年）`
}

export default function EventList({
  events = [],
  childrenList = [],
  onOpenAdd,
  onOpenEdit,
  onDeleteEvent,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedChildId, setSelectedChildId] = useState('all')

  const childMap = useMemo(
    () => Object.fromEntries(childrenList.map((c) => [c.id, c])),
    [childrenList]
  )

  const categoryCounts = useMemo(() => {
    const counts = { all: events.length }
    for (const ev of events) {
      const cid = ev.categoryId || 'other'
      counts[cid] = (counts[cid] || 0) + 1
    }
    return counts
  }, [events])

  const filteredEvents = useMemo(() => {
    return events
      .filter((ev) => {
        if (selectedCategory !== 'all' && (ev.categoryId || 'other') !== selectedCategory) {
          return false
        }
        if (selectedChildId !== 'all' && ev.childId !== selectedChildId) {
          return false
        }
        return true
      })
      .sort((a, b) => (Number(a.startAge) || 0) - (Number(b.startAge) || 0))
  }, [events, selectedCategory, selectedChildId])

  const handleDelete = (ev) => {
    if (window.confirm(`イベント「${ev.name}」を削除しますか？`)) {
      onDeleteEvent(ev.id)
    }
  }

  return (
    <div className="lp-card">
      <div className="lp-card-header">
        <div>
          <h3>🗓️ ライフイベントの管理（{events.length}件）</h3>
          <p className="lp-card-sub">
            車・旅行・リフォーム・保険金・転職や一時的な収入減などを自由に足し引きできます
          </p>
        </div>
        <button type="button" className="lp-btn-primary" onClick={onOpenAdd}>
          ＋ イベントを追加
        </button>
      </div>

      {/* 9カテゴリ絞り込み */}
      <div className="lp-filter-bar">
        <button
          type="button"
          className={`lp-filter-chip ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          すべて <span className="lp-chip-count">{categoryCounts.all || 0}</span>
        </button>
        {EVENT_CATEGORIES.map((cat) => {
          const count = categoryCounts[cat.id] || 0
          return (
            <button
              key={cat.id}
              type="button"
              className={`lp-filter-chip ${selectedCategory === cat.id ? 'active' : ''} ${
                count === 0 ? 'lp-filter-empty' : ''
              }`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
              {count > 0 && <span className="lp-chip-count">{count}</span>}
            </button>
          )
        })}
      </div>

      {/* 子ども別絞り込み（子どもが1人以上いる場合） */}
      {childrenList.length > 0 && (
        <div className="lp-child-filter-row">
          <span className="lp-infl-cap-label">お子さま別：</span>
          <div className="lp-period-pills">
            <button
              type="button"
              className={`lp-pill ${selectedChildId === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedChildId('all')}
            >
              全員・全体
            </button>
            {childrenList.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`lp-pill ${selectedChildId === c.id ? 'active' : ''}`}
                onClick={() => setSelectedChildId(c.id)}
              >
                👶 {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* イベント一覧 */}
      {filteredEvents.length === 0 ? (
        <div className="lp-empty-box">
          <p>
            {events.length === 0
              ? 'まだライフイベントが登録されていません。「＋ イベントを追加」から車・旅行・保険金などを追加してみましょう。'
              : 'この条件に一致するイベントはありません。'}
          </p>
        </div>
      ) : (
        <div className="lp-event-manage-list">
          {filteredEvents.map((ev) => {
            const cat = CATEGORY_MAP[ev.categoryId] || CATEGORY_MAP.other
            const child = ev.childId ? childMap[ev.childId] : null

            return (
              <div key={ev.id} className="lp-event-manage-row">
                <div className="lp-event-manage-main">
                  <div className="lp-event-preview-left">
                    <span className="lp-event-cat-icon" title={cat.label}>
                      {cat.icon}
                    </span>
                    <span className="lp-event-preview-name">{ev.name}</span>
                    <span className="lp-event-preview-age">{formatAgeLabel(ev)}</span>
                    {child && <span className="lp-event-child-tag">👶 {child.name}</span>}
                    {ev.type === 'transfer' && (
                      <span className="lp-event-transfer-tag">
                        ⇄ {ev.transferDirection === 'cash_to_invest' ? '現金→投資' : '投資→現金'}
                      </span>
                    )}
                    {ev.inflationLinked && !ev.isIncomeOverride && ev.type !== 'transfer' && (
                      <span className="lp-event-preview-tag">物価連動</span>
                    )}
                  </div>
                  {ev.memo && <div className="lp-event-memo">{ev.memo}</div>}
                </div>

                <div className="lp-event-manage-right">
                  <div
                    className={`lp-event-amount ${
                      ev.isIncomeOverride
                        ? 'lp-text-override'
                        : ev.type === 'transfer'
                        ? 'lp-text-transfer'
                        : ev.type === 'income'
                        ? 'lp-text-primary'
                        : 'lp-text-expense'
                    }`}
                  >
                    {ev.isIncomeOverride
                      ? `年 ${formatYen(ev.amount)}円`
                      : ev.type === 'transfer'
                      ? `⇄ ${formatYen(ev.amount)}円${
                          ev.frequency === 'recurring' ? '/年' : ev.frequency === 'repeat' ? '/回' : ''
                        }`
                      : `${ev.type === 'income' ? '+' : '-'}${formatYen(ev.amount)}円${
                          ev.frequency === 'recurring' ? '/年' : ev.frequency === 'repeat' ? '/回' : ''
                        }`}
                  </div>
                  <div className="lp-event-row-actions">
                    <button
                      type="button"
                      className="lp-row-btn"
                      onClick={() => onOpenEdit(ev)}
                      title="編集"
                    >
                      ✏️ 編集
                    </button>
                    <button
                      type="button"
                      className="lp-row-btn lp-row-btn-danger"
                      onClick={() => handleDelete(ev)}
                      title="削除"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
