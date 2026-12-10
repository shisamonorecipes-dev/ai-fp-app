// LpNumberInput.jsx
// 年齢・年数・割合など整数入力用の共通コンポーネント。
// 入力中（フォーカス中）は全消しや途中入力（例: "45"を打つ途中の"4"）を邪魔せず許可し、
// フォーカスが外れたタイミング（onBlur）で min〜max の範囲へ安全に補正する。
// 上下スピンボタンやキーボードの上下キーによる増減もそのまま利用可能。

import { useState } from 'react'

export default function LpNumberInput({
  id,
  value,
  onChange,
  min,
  max,
  step = 1,
  fallback,
  placeholder,
}) {
  const [isFocused, setIsFocused] = useState(false)
  const [draft, setDraft] = useState('')

  const displayValue = isFocused ? draft : value === '' || value === null || value === undefined ? '' : String(value)

  const clampValue = (num) => {
    let next = num
    if (typeof min === 'number') next = Math.max(min, next)
    if (typeof max === 'number') next = Math.min(max, next)
    return next
  }

  const handleFocus = () => {
    setDraft(value === '' || value === null || value === undefined ? '' : String(value))
    setIsFocused(true)
  }

  const handleChange = (e) => {
    const raw = e.target.value
    setDraft(raw)

    if (raw === '' || raw === '-') return
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return

    // 範囲内に入った有効値はその場で親へ反映（上下ボタンやリアルタイム更新に対応）
    const withinMin = typeof min !== 'number' || parsed >= min
    const withinMax = typeof max !== 'number' || parsed <= max
    if (withinMin && withinMax) {
      onChange(Math.round(parsed))
    }
  }

  const handleBlur = () => {
    setIsFocused(false)
    const parsed = Number(draft)
    const defaultVal =
      fallback !== undefined
        ? fallback
        : typeof value === 'number' && Number.isFinite(value)
        ? value
        : typeof min === 'number'
        ? min
        : 0

    const resolved =
      draft.trim() === '' || !Number.isFinite(parsed)
        ? clampValue(defaultVal)
        : clampValue(Math.round(parsed))

    onChange(resolved)
  }

  return (
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      placeholder={placeholder}
      value={displayValue}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  )
}
