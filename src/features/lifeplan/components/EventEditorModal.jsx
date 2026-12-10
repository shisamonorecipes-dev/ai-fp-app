// EventEditorModal.jsx
// ライフイベントの追加・編集モーダル。
// - 9つの固定大カテゴリ配下からテンプレート（44項目）またはユーザー保存済みカスタム項目を選択可能
// - 自由入力項目を「次回以降も使う候補」として大カテゴリ配下に保存可能
// - 転職・独立イベント時は手取り計算の比較シナリオからワンタップ引用可
// - 特定期間の収入減・繰り返しイベント・物価連動ON/OFFに対応

import { useState, useMemo, useEffect } from 'react'
import LpMoneyInput from './LpMoneyInput'
import LpNumberInput from './LpNumberInput'
import { EVENT_CATEGORIES, EVENT_TEMPLATES } from '../utils/eventTemplates'
import { getSimulatorSummary } from '../utils/dataBridge'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))

export default function EventEditorModal({
  isOpen,
  onClose,
  onSave,
  editEvent,
  currentAge = 35,
  customItems = [],
  onAddCustomItem,
  onDeleteCustomItem,
}) {
  const isEditMode = Boolean(editEvent)
  const simSummary = useMemo(() => (isOpen ? getSimulatorSummary() : { snapshots: [] }), [isOpen])

  const [categoryId, setCategoryId] = useState('family')
  const [name, setName] = useState('')
  const [type, setType] = useState('expense') // 'expense' | 'income' | 'transfer'
  const [transferDirection, setTransferDirection] = useState('invest_to_cash') // 'invest_to_cash' | 'cash_to_invest'
  const [frequency, setFrequency] = useState('once') // 'once' | 'recurring' | 'repeat'
  const [startAge, setStartAge] = useState(currentAge)
  const [endAge, setEndAge] = useState(currentAge)
  const [repeatInterval, setRepeatInterval] = useState(7)
  const [amount, setAmount] = useState(500000)
  const [inflationLinked, setInflationLinked] = useState(true)
  const [isIncomeOverride, setIsIncomeOverride] = useState(false)
  const [memo, setMemo] = useState('')
  const [saveAsCustom, setSaveAsCustom] = useState(false)
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setErrorMsg('')
    setSaveAsCustom(false)

    if (editEvent) {
      setCategoryId(editEvent.categoryId || 'other')
      setName(editEvent.name || '')
      setType(
        editEvent.type === 'income' || editEvent.type === 'transfer'
          ? editEvent.type
          : 'expense'
      )
      setTransferDirection(
        editEvent.transferDirection === 'cash_to_invest' ? 'cash_to_invest' : 'invest_to_cash'
      )
      setFrequency(editEvent.frequency || 'once')
      setStartAge(Number(editEvent.startAge) || currentAge)
      setEndAge(Number(editEvent.endAge) || Number(editEvent.startAge) || currentAge)
      setRepeatInterval(Number(editEvent.repeatInterval) || 5)
      setAmount(Number(editEvent.amount) || 0)
      setInflationLinked(Boolean(editEvent.inflationLinked))
      setIsIncomeOverride(Boolean(editEvent.isIncomeOverride))
      setMemo(editEvent.memo || '')
      setSelectedTemplateId('')
    } else {
      // 新規モードの初期化（選択中カテゴリの先頭テンプレートは選択待ち状態にする）
      setCategoryId('family')
      setName('')
      setType('expense')
      setTransferDirection('invest_to_cash')
      setFrequency('once')
      setStartAge(Math.min(100, currentAge + 1))
      setEndAge(Math.min(100, currentAge + 1))
      setRepeatInterval(7)
      setAmount(500000)
      setInflationLinked(true)
      setIsIncomeOverride(false)
      setMemo('')
      setSelectedTemplateId('')
    }
  }, [isOpen, editEvent, currentAge])

  const categoryTemplates = useMemo(
    () => EVENT_TEMPLATES.filter((t) => t.categoryId === categoryId),
    [categoryId]
  )

  const categoryCustomItems = useMemo(
    () => customItems.filter((c) => c.categoryId === categoryId),
    [customItems, categoryId]
  )

  if (!isOpen) return null

  const applyTemplate = (tpl) => {
    setSelectedTemplateId(tpl.id)
    setName(tpl.name)
    setType(tpl.type === 'income' || tpl.type === 'transfer' ? tpl.type : 'expense')
    if (tpl.type === 'transfer') {
      setTransferDirection(
        tpl.transferDirection === 'cash_to_invest' ? 'cash_to_invest' : 'invest_to_cash'
      )
    }
    setFrequency(tpl.frequency || 'once')
    const baseStart = Math.max(currentAge, Math.min(99, startAge))
    setStartAge(baseStart)
    if (tpl.frequency === 'once') {
      setEndAge(baseStart)
    } else {
      const dur = Math.max(1, Number(tpl.defaultDurationYears) || 5)
      setEndAge(Math.min(100, baseStart + dur - 1))
    }
    if (tpl.repeatIntervalYears) {
      setRepeatInterval(tpl.repeatIntervalYears)
    }
    setAmount(Number(tpl.defaultAmount) || 0)
    setInflationLinked(Boolean(tpl.inflationLinked))
    setIsIncomeOverride(Boolean(tpl.isIncomeOverride))
    setMemo(tpl.note || '')
    setSaveAsCustom(false)
    setErrorMsg('')
  }

  const handleSelectCategory = (nextCatId) => {
    setCategoryId(nextCatId)
    setSelectedTemplateId('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setErrorMsg('項目名を入力してください。')
      return
    }
    const safeStart = Math.max(18, Math.min(100, Number(startAge) || currentAge))
    const safeEnd =
      frequency === 'once'
        ? safeStart
        : Math.max(safeStart, Math.min(100, Number(endAge) || safeStart))

    const finalType = isIncomeOverride ? 'income' : type
    const payload = {
      ...(editEvent ? { id: editEvent.id, childId: editEvent.childId, stageKey: editEvent.stageKey } : {}),
      categoryId,
      name: trimmedName,
      type: finalType,
      transferDirection: finalType === 'transfer' ? transferDirection : undefined,
      frequency: isIncomeOverride ? 'recurring' : frequency,
      startAge: safeStart,
      endAge: isIncomeOverride ? 100 : safeEnd,
      repeatInterval: frequency === 'repeat' ? Math.max(1, Number(repeatInterval) || 1) : undefined,
      amount: Math.max(0, Number(amount) || 0),
      inflationLinked: isIncomeOverride || finalType === 'transfer' ? false : Boolean(inflationLinked),
      isIncomeOverride: Boolean(isIncomeOverride),
      memo: memo.trim(),
    }

    // ユーザー独自項目として次回候補に保存
    if (!isEditMode && saveAsCustom && onAddCustomItem) {
      onAddCustomItem({
        categoryId,
        name: trimmedName,
        type: payload.type,
        transferDirection: payload.transferDirection,
        frequency: payload.frequency,
        defaultAmount: payload.amount,
        defaultDurationYears: Math.max(1, safeEnd - safeStart + 1),
        repeatIntervalYears: payload.repeatInterval || 5,
        inflationLinked: payload.inflationLinked,
      })
    }

    onSave(payload)
    onClose()
  }

  return (
    <div className="lp-modal-backdrop" onClick={onClose}>
      <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lp-modal-header">
          <h3>{isEditMode ? '✏️ イベントを編集' : '➕ ライフイベントを追加'}</h3>
          <button type="button" className="lp-modal-close" onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>

        <form className="lp-modal-body" onSubmit={handleSubmit}>
          {/* 1. 大カテゴリ選択（9固定カテゴリ） */}
          <div className="lp-field">
            <label>1. カテゴリを選ぶ</label>
            <div className="lp-cat-grid">
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`lp-cat-btn ${categoryId === cat.id ? 'active' : ''}`}
                  onClick={() => handleSelectCategory(cat.id)}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 2. テンプレート＆自分の保存項目（新規追加時に表示） */}
          {!isEditMode && (
            <div className="lp-field">
              <label>2. 候補から選ぶ（選ばずに下で自由入力もできます）</label>
              <div className="lp-template-chips">
                {categoryTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`lp-tpl-chip ${selectedTemplateId === tpl.id ? 'active' : ''}`}
                    onClick={() => applyTemplate(tpl)}
                  >
                    <span
                      className={
                        tpl.type === 'income'
                          ? 'lp-dot-inc'
                          : tpl.type === 'transfer'
                          ? 'lp-dot-trf'
                          : 'lp-dot-exp'
                      }
                    >
                      ●
                    </span>
                    <span>{tpl.name}</span>
                  </button>
                ))}
              </div>

              {categoryCustomItems.length > 0 && (
                <div className="lp-custom-tpl-wrap">
                  <div className="lp-custom-tpl-label">⭐ 保存した自分の項目</div>
                  <div className="lp-template-chips">
                    {categoryCustomItems.map((ci) => (
                      <div key={ci.id} className="lp-custom-chip-group">
                        <button
                          type="button"
                          className={`lp-tpl-chip lp-tpl-chip-custom ${
                            selectedTemplateId === ci.id ? 'active' : ''
                          }`}
                          onClick={() => applyTemplate(ci)}
                        >
                          <span
                            className={
                              ci.type === 'income'
                                ? 'lp-dot-inc'
                                : ci.type === 'transfer'
                                ? 'lp-dot-trf'
                                : 'lp-dot-exp'
                            }
                          >
                            ●
                          </span>
                          <span>{ci.name}</span>
                        </button>
                        {onDeleteCustomItem && (
                          <button
                            type="button"
                            className="lp-custom-chip-del"
                            title="候補から削除"
                            onClick={() => {
                              if (window.confirm(`保存候補「${ci.name}」を削除しますか？`)) {
                                onDeleteCustomItem(ci.id)
                              }
                            }}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. 詳細フォーム */}
          <div className="lp-modal-section">
            <div className="lp-field">
              <label htmlFor="lp-ev-name">項目名</label>
              <input
                id="lp-ev-name"
                type="text"
                className="lp-text-input"
                placeholder="例：車の買い替え、家族旅行、一時的な売上減少など"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {/* 仕事・キャリアカテゴリの場合、手取り年収上書きモードも切替可能 */}
            {categoryId === 'career' && (
              <div className="lp-field">
                <label className="lp-checkbox-row">
                  <input
                    type="checkbox"
                    checked={isIncomeOverride}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setIsIncomeOverride(checked)
                      if (checked) {
                        setType('income')
                        setFrequency('recurring')
                        setInflationLinked(false)
                      }
                    }}
                  />
                  <span>この年齢から「本人の基本手取り年収」自体を書き換える（転職・独立用）</span>
                </label>
                {isIncomeOverride && simSummary.snapshots.length > 0 && (
                  <div className="lp-snapshot-picker" style={{ marginTop: '8px' }}>
                    <div className="lp-sub-label">⭐ 手取り計算の比較シナリオから金額を引用</div>
                    <div className="lp-snapshot-list">
                      {simSummary.snapshots.map((snap) => (
                        <button
                          key={snap.id}
                          type="button"
                          className={`lp-chip-btn ${amount === snap.takeHome ? 'active' : ''}`}
                          onClick={() => {
                            setAmount(snap.takeHome)
                            if (!name.trim()) setName(`転職・独立（${snap.name}）`)
                          }}
                        >
                          {snap.name}（{formatYen(snap.takeHome)}円）
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 収入 / 支出 / 口座振替 と 発生頻度 */}
            {!isIncomeOverride && (
              <>
                <div className="lp-child-form-grid">
                  <div className="lp-field">
                    <label>種類</label>
                    <div className="lp-segmented">
                      <button
                        type="button"
                        className={`lp-seg-btn ${type === 'expense' ? 'active-exp' : ''}`}
                        onClick={() => setType('expense')}
                      >
                        支出（−）
                      </button>
                      <button
                        type="button"
                        className={`lp-seg-btn ${type === 'income' ? 'active-inc' : ''}`}
                        onClick={() => setType('income')}
                      >
                        収入（＋）
                      </button>
                      <button
                        type="button"
                        className={`lp-seg-btn ${type === 'transfer' ? 'active-trf' : ''}`}
                        onClick={() => {
                          setType('transfer')
                          setInflationLinked(false)
                        }}
                      >
                        口座振替（⇄）
                      </button>
                    </div>
                  </div>

                  <div className="lp-field">
                    <label>発生の仕方</label>
                    <div className="lp-segmented">
                      <button
                        type="button"
                        className={`lp-seg-btn ${frequency === 'once' ? 'active' : ''}`}
                        onClick={() => setFrequency('once')}
                      >
                        一時
                      </button>
                      <button
                        type="button"
                        className={`lp-seg-btn ${frequency === 'recurring' ? 'active' : ''}`}
                        onClick={() => {
                          setFrequency('recurring')
                          if (endAge <= startAge) setEndAge(Math.min(100, startAge + 4))
                        }}
                      >
                        毎年
                      </button>
                      <button
                        type="button"
                        className={`lp-seg-btn ${frequency === 'repeat' ? 'active' : ''}`}
                        onClick={() => {
                          setFrequency('repeat')
                          if (endAge <= startAge) setEndAge(Math.min(100, startAge + 20))
                        }}
                      >
                        数年ごと
                      </button>
                    </div>
                  </div>
                </div>

                {type === 'transfer' && (
                  <div className="lp-field">
                    <label>資金移動の方向（総資産は変えず、現金と投資の内訳だけを移動します）</label>
                    <div className="lp-segmented">
                      <button
                        type="button"
                        className={`lp-seg-btn ${
                          transferDirection === 'invest_to_cash' ? 'active-trf' : ''
                        }`}
                        onClick={() => setTransferDirection('invest_to_cash')}
                      >
                        📉 投資 → 現金（売却・現金化）
                      </button>
                      <button
                        type="button"
                        className={`lp-seg-btn ${
                          transferDirection === 'cash_to_invest' ? 'active-trf' : ''
                        }`}
                        onClick={() => setTransferDirection('cash_to_invest')}
                      >
                        📈 現金 → 投資（スポット投資）
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* 時期（本人の年齢ベース） */}
            <div className="lp-age-range-row">
              <div className="lp-field">
                <label htmlFor="lp-ev-start">
                  {isIncomeOverride
                    ? '切り替え年齢（本人）'
                    : frequency === 'once'
                    ? '発生する年齢（本人）'
                    : '開始年齢（本人）'}
                </label>
                <div className="lp-inline-input">
                  <LpNumberInput
                    id="lp-ev-start"
                    min={18}
                    max={100}
                    value={startAge}
                    fallback={currentAge}
                    onChange={(v) => {
                      setStartAge(v)
                      if (endAge < v) setEndAge(v)
                    }}
                  />
                  <span>歳</span>
                </div>
              </div>

              {!isIncomeOverride && frequency !== 'once' && (
                <div className="lp-field">
                  <label htmlFor="lp-ev-end">終了年齢（本人）</label>
                  <div className="lp-inline-input">
                    <LpNumberInput
                      id="lp-ev-end"
                      min={startAge}
                      max={100}
                      value={endAge}
                      fallback={startAge}
                      onChange={(v) => setEndAge(v)}
                    />
                    <span>歳まで</span>
                  </div>
                </div>
              )}

              {!isIncomeOverride && frequency === 'repeat' && (
                <div className="lp-field">
                  <label htmlFor="lp-ev-interval">間隔</label>
                  <div className="lp-inline-input">
                    <LpNumberInput
                      id="lp-ev-interval"
                      min={1}
                      max={30}
                      value={repeatInterval}
                      fallback={1}
                      onChange={(v) => setRepeatInterval(v)}
                    />
                    <span>年ごと</span>
                  </div>
                </div>
              )}
            </div>

            {/* 金額 */}
            <div className="lp-field">
              <label htmlFor="lp-ev-amount">
                {isIncomeOverride
                  ? '切り替え後の年間手取り収入'
                  : frequency === 'recurring'
                  ? '年間の金額'
                  : '1回あたりの金額'}
              </label>
              <LpMoneyInput
                id="lp-ev-amount"
                value={amount}
                onChange={setAmount}
                unit={isIncomeOverride || frequency === 'recurring' ? '円 / 年' : '円'}
              />
            </div>

            {/* 物価連動ON/OFF */}
            {!isIncomeOverride && type !== 'transfer' && (
              <div className="lp-field">
                <label className="lp-checkbox-row">
                  <input
                    type="checkbox"
                    checked={inflationLinked}
                    onChange={(e) => setInflationLinked(e.target.checked)}
                  />
                  <span>物価上昇率に連動させる</span>
                </label>
                <p className="lp-field-hint">
                  ※住宅ローン返済・保険料・公的給付など契約や制度で額が固定の項目はOFF、旅行・教育費・車の購入などはONがおすすめです。
                </p>
              </div>
            )}

            {/* メモ */}
            <div className="lp-field">
              <label htmlFor="lp-ev-memo">メモ（任意）</label>
              <input
                id="lp-ev-memo"
                type="text"
                className="lp-text-input"
                placeholder="例：7年ごとに買い替え、ボーナス併用など"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
              />
            </div>

            {/* カスタム候補として保存 */}
            {!isEditMode && (
              <div className="lp-field lp-save-custom-box">
                <label className="lp-checkbox-row">
                  <input
                    type="checkbox"
                    checked={saveAsCustom}
                    onChange={(e) => setSaveAsCustom(e.target.checked)}
                  />
                  <span>⭐ この項目を保存して次回も候補から選べるようにする</span>
                </label>
              </div>
            )}

            {errorMsg && <p className="lp-error-text">{errorMsg}</p>}
          </div>

          <div className="lp-modal-footer">
            <button type="button" className="lp-btn-ghost" onClick={onClose}>
              キャンセル
            </button>
            <button type="submit" className="lp-btn-primary">
              {isEditMode ? '変更を保存' : 'イベントを追加'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
