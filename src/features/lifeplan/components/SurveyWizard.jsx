// SurveyWizard.jsx
// 1画面に1問ずつ答える初回アンケート（ウィザード形式）。
// 家計簿・手取り計算のデータを読み取り専用で初期値提案し、回答後に60点のたたき台を自動生成する。

import { useState, useMemo } from 'react'
import LpMoneyInput from './LpMoneyInput'
import { getInitialBridgeData } from '../utils/dataBridge'
import { createEmptySurveyAnswers, buildPlanFromSurvey } from '../utils/surveyToPlan'
import { EDUCATION_COURSES } from '../utils/educationGenerator'

const formatYen = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0))

export default function SurveyWizard({ onComplete, onCancel }) {
  const [expenseMonths, setExpenseMonths] = useState(3)
  const [livingCostTouched, setLivingCostTouched] = useState(false)

  const bridgeData = useMemo(
    () => getInitialBridgeData(expenseMonths),
    [expenseMonths]
  )

  const [answers, setAnswers] = useState(() => createEmptySurveyAnswers(bridgeData))
  const [stepIndex, setStepIndex] = useState(0)

  // 子ども追加用の一時入力
  const baseYear = new Date().getFullYear()
  const [newChildName, setNewChildName] = useState('')
  const [newChildAgeOffset, setNewChildAgeOffset] = useState(0) // 0=今年生まれ/0歳, 負=数年後に出産予定, 正=現在の年齢
  const [newChildCourse, setNewChildCourse] = useState('public')

  const updateAnswer = (patch) => {
    setAnswers((prev) => ({ ...prev, ...patch }))
  }

  // 家計簿の集計期間を切り替えたとき、ユーザーがまだ手修正していなければ自動追従
  const handleChangeExpenseMonths = (m) => {
    setExpenseMonths(m)
    const nextBridge = getInitialBridgeData(m)
    if (!livingCostTouched && nextBridge.household.monthlyExpenseAvg !== null) {
      updateAnswer({ monthlyLivingCost: nextBridge.household.monthlyExpenseAvg })
    }
  }

  // 表示するステップIDの動的リスト（既婚・予定ありのときだけ 6-2 配偶者収入を挟む）
  const steps = useMemo(() => {
    const list = [
      'age',
      'employment',
      'income',
      'living_cost',
      'assets',
      'marriage',
    ]
    if (answers.marriageStatus === 'married' || answers.marriageStatus === 'planned') {
      list.push('spouse_income')
    }
    list.push('children', 'housing', 'retirement', 'investment')
    return list
  }, [answers.marriageStatus])

  const currentStepId = steps[Math.min(stepIndex, steps.length - 1)]
  const totalSteps = steps.length
  const progressPercent = Math.round(((stepIndex + 1) / totalSteps) * 100)

  const handleNext = () => {
    if (stepIndex < totalSteps - 1) {
      setStepIndex((i) => i + 1)
    } else {
      const plan = buildPlanFromSurvey(answers)
      onComplete(plan)
    }
  }

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1)
    }
  }

  // 子どもをアンケート内で追加
  const handleAddChild = () => {
    const idx = answers.children.length + 1
    const name = newChildName.trim() || `第${idx}子`
    const birthYear = baseYear - Number(newChildAgeOffset)
    const child = {
      id: `child_${Date.now()}_${idx}`,
      name,
      birthYear,
      course: newChildCourse,
    }
    updateAnswer({ children: [...answers.children, child] })
    setNewChildName('')
    setNewChildAgeOffset(0)
  }

  const handleRemoveChild = (id) => {
    updateAnswer({
      children: answers.children.filter((c) => c.id !== id),
    })
  }

  const { household, simulator } = bridgeData

  // 各質問のFPメッセージと入力UI
  const renderStepContent = () => {
    switch (currentStepId) {
      case 'age':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 1：現在の年齢を教えてください</div>
                <p className="lp-fp-text">
                  今の年齢から100歳までのキャッシュフローを自動で作ります。あとからいつでも変更できますよ！
                </p>
              </div>
            </div>
            <div className="lp-field">
              <label htmlFor="lp-age">現在の年齢</label>
              <div className="lp-inline-input">
                <input
                  id="lp-age"
                  type="number"
                  min={18}
                  max={85}
                  value={answers.currentAge}
                  onChange={(e) => {
                    const age = Math.max(18, Math.min(85, Number(e.target.value) || 18))
                    updateAnswer({
                      currentAge: age,
                      spouseAge: answers.marriageStatus === 'none' ? age : answers.spouseAge,
                      marriageAge: Math.max(age, answers.marriageAge),
                      houseBuyAge: Math.max(age, answers.houseBuyAge),
                      retirementAge: Math.max(age + 1, answers.retirementAge),
                    })
                  }}
                />
                <span>歳</span>
              </div>
              <div className="lp-quick-chips">
                {[25, 30, 35, 40, 45, 50].map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={`lp-chip-btn ${answers.currentAge === a ? 'active' : ''}`}
                    onClick={() =>
                      updateAnswer({
                        currentAge: a,
                        marriageAge: Math.max(a + 2, answers.marriageAge),
                        houseBuyAge: Math.max(a + 3, answers.houseBuyAge),
                        retirementAge: Math.max(a + 1, answers.retirementAge),
                      })
                    }
                  >
                    {a}歳
                  </button>
                ))}
              </div>
            </div>
          </>
        )

      case 'employment':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 2：現在の働き方を教えてください</div>
                <p className="lp-fp-text">
                  働き方によって、老後の公的年金や退職金の初期目安（会社員：年金年180万・退職金1,500万／個人事業主：年金年80万）を自動でセットします。
                </p>
              </div>
            </div>
            {simulator.available && (
              <div className="lp-bridge-callout">
                🔗 {simulator.sourceNote}
              </div>
            )}
            <div className="lp-choice-grid">
              <button
                type="button"
                className={`lp-choice-card ${answers.employmentType === 'employee' ? 'active' : ''}`}
                onClick={() => updateAnswer({ employmentType: 'employee' })}
              >
                <span className="lp-choice-icon">🏢</span>
                <strong>会社員・役員</strong>
                <span className="lp-choice-sub">厚生年金・退職金の目安を自動設定</span>
              </button>
              <button
                type="button"
                className={`lp-choice-card ${answers.employmentType === 'freelance' ? 'active' : ''}`}
                onClick={() => updateAnswer({ employmentType: 'freelance' })}
              >
                <span className="lp-choice-icon">💻</span>
                <strong>個人事業主・フリーランス</strong>
                <span className="lp-choice-sub">国民年金目安（退職金・共済は後から調整可）</span>
              </button>
            </div>
          </>
        )

      case 'income':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 3：年間の「手取り」収入はいくらですか？</div>
                <p className="lp-fp-text">
                  税金や社会保険料を引いたあとの年間手取り額を入力してください。ボーナスも含めた目安でOKです。
                </p>
              </div>
            </div>
            <div className="lp-bridge-callout">
              {simulator.available && simulator.estimatedAnnualTakeHome !== null ? (
                <>
                  🔗 {simulator.sourceNote}（初期値：年 {formatYen(simulator.estimatedAnnualTakeHome)} 円）
                </>
              ) : (
                <>ℹ️ {simulator.sourceNote}</>
              )}
            </div>

            <div className="lp-field">
              <label htmlFor="lp-annual-income">年間の手取り収入（本人）</label>
              <LpMoneyInput
                id="lp-annual-income"
                value={answers.annualNetIncome}
                onChange={(val) => updateAnswer({ annualNetIncome: val })}
                placeholder="4,500,000"
              />
              <div className="lp-field-hint">
                月換算：約 {formatYen(Math.round((answers.annualNetIncome || 0) / 12))} 円 / 月
              </div>
            </div>

            {simulator.snapshots.length > 0 && (
              <div className="lp-snapshot-picker">
                <div className="lp-sub-label">⭐ 手取り計算で保存した比較シナリオから選ぶ</div>
                <div className="lp-snapshot-list">
                  {simulator.snapshots.map((snap) => (
                    <button
                      key={snap.id}
                      type="button"
                      className={`lp-chip-btn ${answers.annualNetIncome === snap.takeHome ? 'active' : ''}`}
                      onClick={() =>
                        updateAnswer({
                          annualNetIncome: snap.takeHome,
                          employmentType: snap.mode,
                        })
                      }
                    >
                      {snap.name}（手取り {formatYen(snap.takeHome)}円）
                    </button>
                  ))}
                </div>
              </div>
            )}

            {household.monthlyIncomeAvg !== null && (
              <div className="lp-helper-row">
                <span>
                  参考：家計簿の収入平均は 年換算 約 {formatYen(household.monthlyIncomeAvg * 12)} 円
                </span>
                <button
                  type="button"
                  className="lp-link-btn"
                  onClick={() =>
                    updateAnswer({ annualNetIncome: household.monthlyIncomeAvg * 12 })
                  }
                >
                  この金額を使う
                </button>
              </div>
            )}
          </>
        )

      case 'living_cost':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 4：毎月の生活費はどのくらいですか？</div>
                <p className="lp-fp-text">
                  食費・家賃・光熱費・通信費など、ふだんの生活にかかる月額の合計です（旅行や車購入などの特別費は後で個別に追加します）。
                </p>
              </div>
            </div>

            <div className="lp-bridge-callout">
              <div className="lp-bridge-callout-top">
                <span>
                  {household.available ? '🔗' : 'ℹ️'} {household.sourceNote}
                </span>
                {household.available && (
                  <div className="lp-period-pills">
                    {[3, 6, 12].map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`lp-pill ${expenseMonths === m ? 'active' : ''}`}
                        onClick={() => handleChangeExpenseMonths(m)}
                      >
                        直近{m}か月
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {household.available && household.monthlyExpenseAvg !== null && livingCostTouched && (
                <button
                  type="button"
                  className="lp-link-btn"
                  style={{ marginTop: '6px' }}
                  onClick={() => {
                    setLivingCostTouched(false)
                    updateAnswer({ monthlyLivingCost: household.monthlyExpenseAvg })
                  }}
                >
                  家計簿の平均（{formatYen(household.monthlyExpenseAvg)}円）に戻す
                </button>
              )}
            </div>

            <div className="lp-field">
              <label htmlFor="lp-living-cost">毎月の基本生活費</label>
              <LpMoneyInput
                id="lp-living-cost"
                value={answers.monthlyLivingCost}
                onChange={(val) => {
                  setLivingCostTouched(true)
                  updateAnswer({ monthlyLivingCost: val })
                }}
                placeholder="220,000"
                unit="円 / 月"
              />
              <div className="lp-field-hint">
                年額：{formatYen((answers.monthlyLivingCost || 0) * 12)} 円 / 年
              </div>
            </div>
          </>
        )

      case 'assets':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 5：現在の資産と、毎月の積立投資額を教えてください</div>
                <p className="lp-fp-text">
                  現金・預貯金（利回り0%）と、投資資産（NISA・株など）に分けて入力すると、より現実的な運用シミュレーションになります。
                </p>
              </div>
            </div>
            <div className="lp-field">
              <label htmlFor="lp-cash-assets">現在の現金・預貯金（生活防衛資金など）</label>
              <LpMoneyInput
                id="lp-cash-assets"
                value={answers.cashAssets}
                onChange={(val) => updateAnswer({ cashAssets: val })}
                placeholder="2,000,000"
              />
            </div>
            <div className="lp-field">
              <label htmlFor="lp-invest-assets">現在の投資資産（NISA・投資信託・株など）</label>
              <LpMoneyInput
                id="lp-invest-assets"
                value={answers.investmentAssets}
                onChange={(val) => updateAnswer({ investmentAssets: val })}
                placeholder="1,000,000"
              />
            </div>
            <div className="lp-field">
              <label htmlFor="lp-monthly-invest">毎月の積立投資額（退職まで・任意）</label>
              <LpMoneyInput
                id="lp-monthly-invest"
                value={answers.monthlyInvestment}
                onChange={(val) => updateAnswer({ monthlyInvestment: val })}
                placeholder="30,000"
                unit="円 / 月"
              />
              <div className="lp-quick-chips">
                {[0, 10000, 30000, 50000, 100000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className={`lp-chip-btn ${answers.monthlyInvestment === amt ? 'active' : ''}`}
                    onClick={() => updateAnswer({ monthlyInvestment: amt })}
                  >
                    {amt === 0 ? '積立なし' : `月${amt / 10000}万円`}
                  </button>
                ))}
              </div>
              <div className="lp-field-hint">
                現在の金融資産合計：<strong>{formatYen((answers.cashAssets || 0) + (answers.investmentAssets || 0))} 円</strong>（積立 年間 {formatYen((answers.monthlyInvestment || 0) * 12)} 円）
              </div>
            </div>
          </>
        )

      case 'marriage':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 6：結婚・配偶者について教えてください</div>
                <p className="lp-fp-text">
                  既婚・結婚予定がある場合は、次の質問で配偶者の方の働き方や収入もあわせて伺います。
                </p>
              </div>
            </div>
            <div className="lp-choice-grid lp-choice-grid-3">
              <button
                type="button"
                className={`lp-choice-card ${answers.marriageStatus === 'married' ? 'active' : ''}`}
                onClick={() => updateAnswer({ marriageStatus: 'married' })}
              >
                <span className="lp-choice-icon">💍</span>
                <strong>既婚</strong>
                <span className="lp-choice-sub">すでにパートナーがいる</span>
              </button>
              <button
                type="button"
                className={`lp-choice-card ${answers.marriageStatus === 'planned' ? 'active' : ''}`}
                onClick={() =>
                  updateAnswer({
                    marriageStatus: 'planned',
                    marriageAge: Math.max(answers.currentAge + 1, answers.marriageAge),
                  })
                }
              >
                <span className="lp-choice-icon">💐</span>
                <strong>結婚予定あり</strong>
                <span className="lp-choice-sub">結婚費用300万円を自動計上</span>
              </button>
              <button
                type="button"
                className={`lp-choice-card ${answers.marriageStatus === 'none' ? 'active' : ''}`}
                onClick={() => updateAnswer({ marriageStatus: 'none' })}
              >
                <span className="lp-choice-icon">🧑</span>
                <strong>予定なし</strong>
                <span className="lp-choice-sub">お一人でのプランを作成</span>
              </button>
            </div>

            {answers.marriageStatus === 'planned' && (
              <div className="lp-sub-panel">
                <div className="lp-field">
                  <label htmlFor="lp-marriage-age">何歳で結婚予定ですか？（本人の年齢）</label>
                  <div className="lp-inline-input">
                    <input
                      id="lp-marriage-age"
                      type="number"
                      min={answers.currentAge}
                      max={85}
                      value={answers.marriageAge}
                      onChange={(e) =>
                        updateAnswer({
                          marriageAge: Math.max(
                            answers.currentAge,
                            Number(e.target.value) || answers.currentAge
                          ),
                        })
                      }
                    />
                    <span>歳</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )

      case 'spouse_income':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 6-2：配偶者の年齢・働き方・収入を教えてください</div>
                <p className="lp-fp-text">
                  共働きの場合は配偶者の手取り収入と年金目安も世帯収入に自動加算されます。
                </p>
              </div>
            </div>

            <div className="lp-field">
              <label htmlFor="lp-spouse-age">配偶者の現在の年齢</label>
              <div className="lp-inline-input">
                <input
                  id="lp-spouse-age"
                  type="number"
                  min={18}
                  max={85}
                  value={answers.spouseAge}
                  onChange={(e) =>
                    updateAnswer({ spouseAge: Math.max(18, Math.min(85, Number(e.target.value) || 18)) })
                  }
                />
                <span>歳</span>
              </div>
            </div>

            <div className="lp-field">
              <label>配偶者の働き方</label>
              <div className="lp-choice-grid lp-choice-grid-3">
                {[
                  { id: 'employee', label: '会社員・役員', sub: '年金目安 年180万' },
                  { id: 'freelance', label: '個人事業主', sub: '年金目安 年80万' },
                  { id: 'none', label: '働いていない・扶養内', sub: '年金目安 年80万' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`lp-choice-card lp-choice-compact ${answers.spouseEmploymentType === opt.id ? 'active' : ''}`}
                    onClick={() => updateAnswer({ spouseEmploymentType: opt.id })}
                  >
                    <strong>{opt.label}</strong>
                    <span className="lp-choice-sub">{opt.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {answers.spouseEmploymentType !== 'none' && (
              <div className="lp-sub-panel">
                <div className="lp-field">
                  <label htmlFor="lp-spouse-income">配偶者の年間手取り収入</label>
                  <LpMoneyInput
                    id="lp-spouse-income"
                    value={answers.spouseAnnualNetIncome}
                    onChange={(val) => updateAnswer({ spouseAnnualNetIncome: val })}
                    placeholder="3,000,000"
                  />
                </div>
                <div className="lp-field" style={{ marginBottom: 0 }}>
                  <label htmlFor="lp-spouse-retire">配偶者の退職予定年齢</label>
                  <div className="lp-inline-input">
                    <input
                      id="lp-spouse-retire"
                      type="number"
                      min={30}
                      max={85}
                      value={answers.spouseRetirementAge}
                      onChange={(e) =>
                        updateAnswer({
                          spouseRetirementAge: Math.max(30, Math.min(85, Number(e.target.value) || 65)),
                        })
                      }
                    />
                    <span>歳</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )

      case 'children':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 7：お子さまはいらっしゃいますか？（予定も含む）</div>
                <p className="lp-fp-text">
                  お子さまを登録すると、年齢差に合わせて<strong>子どもごと・進学段階ごとの教育費と児童手当</strong>を自動で作成します。いない場合はそのまま「次へ」を押してください。
                </p>
              </div>
            </div>

            {/* 登録済み子ども一覧 */}
            {answers.children.length > 0 && (
              <div className="lp-child-list">
                {answers.children.map((c) => {
                  const age = baseYear - c.birthYear
                  const courseLabel =
                    EDUCATION_COURSES.find((ec) => ec.id === c.course)?.label || '公立中心'
                  return (
                    <div key={c.id} className="lp-child-item">
                      <div>
                        <strong>{c.name}</strong>
                        <span className="lp-child-meta">
                          {age >= 0 ? `現在 ${age}歳` : `${Math.abs(age)}年後に誕生予定`}（{c.birthYear}年生） / {courseLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="lp-icon-danger"
                        onClick={() => handleRemoveChild(c.id)}
                      >
                        削除
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {/* 子ども追加フォーム */}
            <div className="lp-sub-panel">
              <div className="lp-sub-label">➕ お子さまを追加する（任意）</div>
              <div className="lp-child-form-grid">
                <div className="lp-field">
                  <label htmlFor="lp-child-name">呼び名</label>
                  <input
                    id="lp-child-name"
                    type="text"
                    className="lp-text-input"
                    placeholder={`例: 第${answers.children.length + 1}子・長男`}
                    value={newChildName}
                    onChange={(e) => setNewChildName(e.target.value)}
                  />
                </div>
                <div className="lp-field">
                  <label htmlFor="lp-child-age">現在の年齢（マイナス＝数年後に予定）</label>
                  <div className="lp-inline-input">
                    <input
                      id="lp-child-age"
                      type="number"
                      min={-15}
                      max={22}
                      value={newChildAgeOffset}
                      onChange={(e) => setNewChildAgeOffset(Number(e.target.value) || 0)}
                    />
                    <span>
                      歳（{baseYear - Number(newChildAgeOffset)}年生）
                    </span>
                  </div>
                </div>
              </div>
              <div className="lp-field">
                <label htmlFor="lp-child-course">想定する進路</label>
                <select
                  id="lp-child-course"
                  className="lp-select-input"
                  value={newChildCourse}
                  onChange={(e) => setNewChildCourse(e.target.value)}
                >
                  {EDUCATION_COURSES.map((ec) => (
                    <option key={ec.id} value={ec.id}>
                      {ec.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="lp-btn-secondary"
                onClick={handleAddChild}
              >
                ＋ このお子さまを追加
              </button>
            </div>
          </>
        )

      case 'housing':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 8：住まいのご予定を教えてください</div>
                <p className="lp-fp-text">
                  購入予定やローン返済中の場合は、頭金・住宅ローン返済イベントを自動で作成します。
                </p>
              </div>
            </div>
            <div className="lp-choice-grid">
              {[
                { id: 'rent', icon: '🏢', label: '賃貸のまま', sub: '生活費に家賃を含む前提' },
                { id: 'plan_buy', icon: '🏡', label: '今後マイホーム購入予定', sub: '頭金・ローン返済を自動追加' },
                { id: 'owned_loan', icon: '🔑', label: '持ち家（ローン返済中）', sub: '残期間のローン返済を自動追加' },
                { id: 'owned_paid', icon: '✨', label: '持ち家（完済済み）', sub: 'ローン返済なし' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`lp-choice-card ${answers.housingStatus === opt.id ? 'active' : ''}`}
                  onClick={() => updateAnswer({ housingStatus: opt.id })}
                >
                  <span className="lp-choice-icon">{opt.icon}</span>
                  <strong>{opt.label}</strong>
                  <span className="lp-choice-sub">{opt.sub}</span>
                </button>
              ))}
            </div>

            {answers.housingStatus === 'plan_buy' && (
              <div className="lp-sub-panel">
                <div className="lp-field">
                  <label>購入予定の年齢（本人）</label>
                  <div className="lp-inline-input">
                    <input
                      type="number"
                      min={answers.currentAge}
                      max={80}
                      value={answers.houseBuyAge}
                      onChange={(e) =>
                        updateAnswer({
                          houseBuyAge: Math.max(
                            answers.currentAge,
                            Number(e.target.value) || answers.currentAge
                          ),
                        })
                      }
                    />
                    <span>歳</span>
                  </div>
                </div>
                <div className="lp-field">
                  <label>頭金・諸費用</label>
                  <LpMoneyInput
                    value={answers.houseDownPayment}
                    onChange={(val) => updateAnswer({ houseDownPayment: val })}
                  />
                </div>
                <div className="lp-child-form-grid">
                  <div className="lp-field">
                    <label>住宅ローン年間返済額</label>
                    <LpMoneyInput
                      value={answers.mortgageAnnual}
                      onChange={(val) => updateAnswer({ mortgageAnnual: val })}
                      unit="円 / 年"
                    />
                  </div>
                  <div className="lp-field">
                    <label>返済年数</label>
                    <div className="lp-inline-input">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={answers.mortgageYears}
                        onChange={(e) =>
                          updateAnswer({ mortgageYears: Math.max(1, Number(e.target.value) || 35) })
                        }
                      />
                      <span>年</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {answers.housingStatus === 'owned_loan' && (
              <div className="lp-sub-panel">
                <p className="lp-field-hint" style={{ marginBottom: '12px' }}>
                  ※すでに基本生活費にローン返済額を含めている場合は、年間返済額を0円にして二重計上を防いでください。
                </p>
                <div className="lp-child-form-grid">
                  <div className="lp-field">
                    <label>住宅ローン年間返済額</label>
                    <LpMoneyInput
                      value={answers.mortgageAnnual}
                      onChange={(val) => updateAnswer({ mortgageAnnual: val })}
                      unit="円 / 年"
                    />
                  </div>
                  <div className="lp-field">
                    <label>残り返済年数</label>
                    <div className="lp-inline-input">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={answers.mortgageYears}
                        onChange={(e) =>
                          updateAnswer({ mortgageYears: Math.max(1, Number(e.target.value) || 25) })
                        }
                      />
                      <span>年</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )

      case 'retirement':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">質問 9：何歳で退職（リタイア）したいですか？</div>
                <p className="lp-fp-text">
                  退職年齢までは現役の手取り収入が入り、退職後は生活費が現役時の70%目安、65歳から公的年金を受け取る形で試算します。
                </p>
              </div>
            </div>
            <div className="lp-field">
              <label htmlFor="lp-retire-age">退職予定年齢</label>
              <div className="lp-inline-input">
                <input
                  id="lp-retire-age"
                  type="number"
                  min={answers.currentAge + 1}
                  max={85}
                  value={answers.retirementAge}
                  onChange={(e) =>
                    updateAnswer({
                      retirementAge: Math.max(
                        answers.currentAge + 1,
                        Math.min(85, Number(e.target.value) || 65)
                      ),
                    })
                  }
                />
                <span>歳</span>
              </div>
              <div className="lp-quick-chips">
                {[55, 60, 65, 70, 75].map((a) => (
                  <button
                    key={a}
                    type="button"
                    disabled={a <= answers.currentAge}
                    className={`lp-chip-btn ${answers.retirementAge === a ? 'active' : ''}`}
                    onClick={() => updateAnswer({ retirementAge: a })}
                  >
                    {a}歳
                  </button>
                ))}
              </div>
            </div>
          </>
        )

      case 'investment':
        return (
          <>
            <div className="lp-fp-bubble">
              <span className="lp-fp-avatar">🧑‍💼</span>
              <div>
                <div className="lp-fp-title">最後の質問：資産運用の想定利回りを選んでください</div>
                <p className="lp-fp-text">
                  プラスの金融資産全体に対する年間の期待リターンです。物価上昇率と昇給率はまず「現在価値（0%）」で作成し、あとからスライダーで自由に試せます！
                </p>
              </div>
            </div>
            <div className="lp-choice-grid">
              {[
                { rate: 0, icon: '🏦', label: '運用しない（年 0%）', sub: '預貯金のみで堅実に試算' },
                { rate: 1, icon: '🌱', label: '控えめ（年 1%）', sub: '債券・定期預金中心の保守運用' },
                { rate: 3, icon: '📈', label: '標準（年 3%）', sub: 'つみたてNISA・分散投資の目安' },
                { rate: 5, icon: '🚀', label: '積極的（年 5%）', sub: '株式比率を高めた長期運用' },
              ].map((opt) => (
                <button
                  key={opt.rate}
                  type="button"
                  className={`lp-choice-card ${answers.investmentReturnRate === opt.rate ? 'active' : ''}`}
                  onClick={() => updateAnswer({ investmentReturnRate: opt.rate })}
                >
                  <span className="lp-choice-icon">{opt.icon}</span>
                  <strong>{opt.label}</strong>
                  <span className="lp-choice-sub">{opt.sub}</span>
                </button>
              ))}
            </div>
          </>
        )

      default:
        return null
    }
  }

  return (
    <div className="lp-wizard">
      {/* 進捗バー */}
      <div className="lp-progress-wrap">
        <div className="lp-progress-meta">
          <span>
            ステップ {stepIndex + 1} / {totalSteps}
          </span>
          <span>{progressPercent}%</span>
        </div>
        <div className="lp-progress-track">
          <div className="lp-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      {/* 質問カード */}
      <div className="lp-card lp-wizard-card">
        {renderStepContent()}

        <div className="lp-wizard-actions">
          <div className="lp-wizard-left-actions">
            {stepIndex > 0 && (
              <button type="button" className="lp-btn-ghost" onClick={handleBack}>
                ← 戻る
              </button>
            )}
            {onCancel && (
              <button type="button" className="lp-btn-ghost" onClick={onCancel}>
                キャンセル
              </button>
            )}
          </div>
          <button type="button" className="lp-btn-primary" onClick={handleNext}>
            {stepIndex === totalSteps - 1 ? '✨ ライフプランを作成する' : '次へ →'}
          </button>
        </div>
      </div>
    </div>
  )
}
