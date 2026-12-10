// ChildrenManager.jsx
// ダッシュボード上で子どもの追加・削除を管理するコンポーネント。
// 子どもを追加すると、生年と進路設定から子どもごと・段階ごとの教育費＆児童手当イベントを自動作成する。

import { useState } from 'react'
import LpNumberInput from './LpNumberInput'
import { EDUCATION_COURSES, EDUCATION_STAGES } from '../utils/educationGenerator'

const DEFAULT_CUSTOM_STAGES = {
  kindergarten: 'public',
  elementary: 'public',
  junior_high: 'public',
  high_school: 'public',
  university: 'public',
}

export default function ChildrenManager({
  base,
  childrenList = [],
  events = [],
  onAddChild,
  onDeleteChild,
}) {
  const baseYear = base?.baseYear || new Date().getFullYear()
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [ageOffset, setAgeOffset] = useState(0)
  const [course, setCourse] = useState('public')
  const [customStageTypes, setCustomStageTypes] = useState(DEFAULT_CUSTOM_STAGES)
  const [includeAllowance, setIncludeAllowance] = useState(true)

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = name.trim() || `第${childrenList.length + 1}子`
    const birthYear = baseYear - (Number(ageOffset) || 0)

    onAddChild(
      {
        name: trimmed,
        birthYear,
        course: course === 'custom' ? 'custom' : course,
        customStageTypes: course === 'custom' ? { ...customStageTypes } : null,
      },
      includeAllowance
    )

    setName('')
    setAgeOffset(0)
    setCourse('public')
    setCustomStageTypes(DEFAULT_CUSTOM_STAGES)
    setIncludeAllowance(true)
    setIsFormOpen(false)
  }

  const handleRemove = (child) => {
    const relatedCount = events.filter((ev) => ev.childId === child.id).length
    const msg =
      relatedCount > 0
        ? `「${child.name}」と、紐づく教育費・児童手当イベント（${relatedCount}件）をまとめて削除します。よろしいですか？`
        : `「${child.name}」を削除しますか？`
    if (window.confirm(msg)) {
      onDeleteChild(child.id)
    }
  }

  return (
    <div className="lp-card">
      <div className="lp-card-header">
        <div>
          <h3>👶 お子さま・教育費の管理（{childrenList.length}人）</h3>
          <p className="lp-card-sub">
            お子さまを登録すると、年齢差に合わせた教育費と児童手当が個別のイベントとして自動作成されます
          </p>
        </div>
        <button
          type="button"
          className="lp-btn-secondary"
          onClick={() => setIsFormOpen((v) => !v)}
        >
          {isFormOpen ? '閉じる' : '＋ お子さまを追加'}
        </button>
      </div>

      {childrenList.length === 0 && !isFormOpen && (
        <p className="lp-empty-hint">
          まだお子さまは登録されていません。出産予定がある場合も「＋ お子さまを追加」から登録できます。
        </p>
      )}

      {childrenList.length > 0 && (
        <div className="lp-child-list" style={{ marginBottom: isFormOpen ? '14px' : 0 }}>
          {childrenList.map((child) => {
            const age = baseYear - child.birthYear
            const courseLabel =
              child.course === 'custom'
                ? '段階別に個別指定'
                : EDUCATION_COURSES.find((c) => c.id === child.course)?.label || '公立中心'
            const relatedCount = events.filter((ev) => ev.childId === child.id).length

            return (
              <div key={child.id} className="lp-child-item">
                <div>
                  <div className="lp-child-title-row">
                    <strong>{child.name}</strong>
                    <span className="lp-event-preview-age">
                      {age >= 0 ? `現在 ${age}歳` : `${Math.abs(age)}年後に誕生予定`}（{child.birthYear}年生）
                    </span>
                  </div>
                  <span className="lp-child-meta">
                    進路：{courseLabel} ／ 紐づくイベント：{relatedCount}件（下のイベント一覧から1件ずつ編集可）
                  </span>
                </div>
                <button
                  type="button"
                  className="lp-icon-danger"
                  onClick={() => handleRemove(child)}
                >
                  削除
                </button>
              </div>
            )
          })}
        </div>
      )}

      {isFormOpen && (
        <form className="lp-sub-panel" onSubmit={handleSubmit}>
          <div className="lp-sub-label">➕ 新しくお子さまを追加</div>
          <div className="lp-child-form-grid">
            <div className="lp-field">
              <label htmlFor="lp-cm-name">呼び名</label>
              <input
                id="lp-cm-name"
                type="text"
                className="lp-text-input"
                placeholder={`例：第${childrenList.length + 1}子・長男・長女`}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="lp-field">
              <label htmlFor="lp-cm-age">現在の年齢（マイナス＝数年後に誕生予定）</label>
              <div className="lp-inline-input">
                <LpNumberInput
                  id="lp-cm-age"
                  min={-15}
                  max={22}
                  value={ageOffset}
                  fallback={0}
                  onChange={(v) => setAgeOffset(v)}
                />
                <span>歳（{baseYear - (Number(ageOffset) || 0)}年生）</span>
              </div>
            </div>
          </div>

          <div className="lp-field">
            <label htmlFor="lp-cm-course">進路のパターン</label>
            <select
              id="lp-cm-course"
              className="lp-select-input"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
            >
              {EDUCATION_COURSES.map((ec) => (
                <option key={ec.id} value={ec.id}>
                  {ec.label}
                </option>
              ))}
              <option value="custom">段階ごとに公立・私立を個別に選ぶ</option>
            </select>
          </div>

          {course === 'custom' && (
            <div className="lp-custom-stages-grid">
              {EDUCATION_STAGES.map((st) => (
                <div key={st.key} className="lp-field" style={{ marginBottom: 0 }}>
                  <label>{st.label}</label>
                  <select
                    className="lp-select-input"
                    value={customStageTypes[st.key]}
                    onChange={(e) =>
                      setCustomStageTypes((prev) => ({
                        ...prev,
                        [st.key]: e.target.value,
                      }))
                    }
                  >
                    <option value="public">
                      {st.key === 'university' ? '国公立' : '公立'}
                    </option>
                    <option value="private">
                      {st.key === 'university' ? '私立文系' : '私立'}
                    </option>
                    {st.key === 'university' && <option value="private_sci">私立理系</option>}
                    <option value="none">進学しない・計上しない</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          <div className="lp-field" style={{ marginTop: '12px' }}>
            <label className="lp-checkbox-row">
              <input
                type="checkbox"
                checked={includeAllowance}
                onChange={(e) => setIncludeAllowance(e.target.checked)}
              />
              <span>児童手当（0〜2歳 年18万／3〜18歳 年12万）も自動で追加する</span>
            </label>
          </div>

          <div className="lp-inline-actions">
            <button
              type="button"
              className="lp-btn-ghost"
              onClick={() => setIsFormOpen(false)}
            >
              キャンセル
            </button>
            <button type="submit" className="lp-btn-primary">
              教育費イベントを自動作成して追加
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
