// BaseSettingsPanel.jsx
// ダッシュボード上で基本条件（収入・生活費・現金＆投資の2口座・毎月積立・退職・運用・昇給・物価・年金・配偶者）を
// リアルタイムに調整できるパネル。

import LpMoneyInput from './LpMoneyInput'
import LpNumberInput from './LpNumberInput'
import { resolveInitialAssets } from '../utils/lifePlanCalculator'
import { DEFAULT_PENSION_BY_TYPE, DEFAULT_RETIREMENT_BONUS_BY_TYPE } from '../utils/surveyToPlan'

function LpRuler({ min, max, ticks, formatLabel }) {
  const range = max - min
  return (
    <div className="lp-ruler">
      {ticks.map((val) => {
        const percent = range > 0 ? ((val - min) / range) * 100 : 0
        let transform = 'translateX(-50%)'
        if (percent <= 0) transform = 'translateX(0)'
        if (percent >= 100) transform = 'translateX(-100%)'
        return (
          <span
            key={val}
            className="lp-ruler-label"
            style={{ left: `${percent}%`, transform }}
          >
            {formatLabel(val)}
          </span>
        )
      })}
    </div>
  )
}

export default function BaseSettingsPanel({ base, onUpdateBase }) {
  if (!base) return null

  const clampSlider = (val, min, max) => Math.max(min, Math.min(max, Number(val) || 0))
  const { cashAssets, investmentAssets, monthlyInvestment } = resolveInitialAssets(base)
  const cashInterestRate = Math.max(0, Number(base.cashInterestRate) || 0)
  const isFreelance = base.employmentType === 'freelance'
  const inflationCapYears = base.inflationCapYears === undefined ? 20 : Number(base.inflationCapYears)

  const handleUpdateCash = (val) => {
    onUpdateBase({
      cashAssets: val,
      investmentAssets,
      currentAssets: val + investmentAssets,
    })
  }

  const handleUpdateInvestment = (val) => {
    onUpdateBase({
      cashAssets,
      investmentAssets: val,
      currentAssets: cashAssets + val,
    })
  }

  const handleToggleSpouse = (checked) => {
    if (checked) {
      onUpdateBase({
        hasSpouse: true,
        spouseAge: base.spouseAge || base.currentAge,
        spouseMarriageAge: base.spouseMarriageAge ?? base.currentAge,
        spouseEmploymentType: base.spouseEmploymentType || 'employee',
        spouseAnnualPension:
          base.spouseAnnualPension || DEFAULT_PENSION_BY_TYPE[base.spouseEmploymentType || 'employee'],
      })
    } else {
      onUpdateBase({ hasSpouse: false })
    }
  }

  return (
    <div className="lp-card">
      <div className="lp-card-header">
        <div>
          <h3>🎛️ 基本条件のリアルタイム調整</h3>
          <p className="lp-card-sub">
            スライダーや金額を動かすと、上の資産推移グラフと年表がすぐに変化します
          </p>
          <p className="lp-slider-manual-note">
            ※スライダーの範囲を超える金額や細かい数値を指定したい場合は、各入力欄から直接手入力してください。
          </p>
        </div>
      </div>

      {/* 1. 基本の収支・退職 */}
      <div className="lp-settings-grid">
        {/* 本人手取り年収 */}
        <div className="lp-setting-box">
          <div className="lp-setting-top">
            <label htmlFor="lp-set-income">本人の手取り年収</label>
            <div className="lp-setting-input-sm">
              <LpMoneyInput
                id="lp-set-income"
                value={base.annualNetIncome}
                onChange={(v) => onUpdateBase({ annualNetIncome: v })}
                unit="円/年"
              />
            </div>
          </div>
          <input
            type="range"
            className="lp-range"
            min={0}
            max={20000000}
            step={100000}
            value={clampSlider(base.annualNetIncome, 0, 20000000)}
            onChange={(e) => onUpdateBase({ annualNetIncome: Number(e.target.value) })}
          />
          <LpRuler
            min={0}
            max={20000000}
            ticks={[0, 5000000, 10000000, 15000000, 20000000]}
            formatLabel={(v) => (v === 0 ? '0' : `${v / 10000}万`)}
          />
        </div>

        {/* 毎月の基本生活費 */}
        <div className="lp-setting-box">
          <div className="lp-setting-top">
            <label htmlFor="lp-set-living">毎月の基本生活費</label>
            <div className="lp-setting-input-sm">
              <LpMoneyInput
                id="lp-set-living"
                value={base.monthlyLivingCost}
                onChange={(v) => onUpdateBase({ monthlyLivingCost: v })}
                unit="円/月"
              />
            </div>
          </div>
          <input
            type="range"
            className="lp-range"
            min={50000}
            max={600000}
            step={10000}
            value={clampSlider(base.monthlyLivingCost, 50000, 600000)}
            onChange={(e) => onUpdateBase({ monthlyLivingCost: Number(e.target.value) })}
          />
          <LpRuler
            min={50000}
            max={600000}
            ticks={[50000, 200000, 400000, 600000]}
            formatLabel={(v) => `${v / 10000}万`}
          />
        </div>

        {/* 現在の現金・預貯金 */}
        <div className="lp-setting-box">
          <div className="lp-setting-top">
            <label htmlFor="lp-set-cash">
              現在の現金・預貯金（金利 {cashInterestRate.toFixed(1)}%）
            </label>
            <div className="lp-setting-input-sm">
              <LpMoneyInput
                id="lp-set-cash"
                value={cashAssets}
                onChange={handleUpdateCash}
                unit="円"
              />
            </div>
          </div>
          <input
            type="range"
            className="lp-range"
            min={0}
            max={20000000}
            step={500000}
            value={clampSlider(cashAssets, 0, 20000000)}
            onChange={(e) => handleUpdateCash(Number(e.target.value))}
          />
          <LpRuler
            min={0}
            max={20000000}
            ticks={[0, 5000000, 10000000, 15000000, 20000000]}
            formatLabel={(v) => (v === 0 ? '0' : `${v / 10000}万`)}
          />
        </div>

        {/* 現在の投資・運用資産（利回り適用対象） */}
        <div className="lp-setting-box">
          <div className="lp-setting-top">
            <label htmlFor="lp-set-invest">現在の投資資産（NISA・株など）</label>
            <div className="lp-setting-input-sm">
              <LpMoneyInput
                id="lp-set-invest"
                value={investmentAssets}
                onChange={handleUpdateInvestment}
                unit="円"
              />
            </div>
          </div>
          <input
            type="range"
            className="lp-range"
            min={0}
            max={20000000}
            step={500000}
            value={clampSlider(investmentAssets, 0, 20000000)}
            onChange={(e) => handleUpdateInvestment(Number(e.target.value))}
          />
          <LpRuler
            min={0}
            max={20000000}
            ticks={[0, 5000000, 10000000, 15000000, 20000000]}
            formatLabel={(v) => (v === 0 ? '0' : `${v / 10000}万`)}
          />
        </div>

        {/* 毎月の積立投資額 */}
        <div className="lp-setting-box">
          <div className="lp-setting-top">
            <label htmlFor="lp-set-contrib">毎月の積立投資額（退職まで）</label>
            <div className="lp-setting-input-sm">
              <LpMoneyInput
                id="lp-set-contrib"
                value={monthlyInvestment}
                onChange={(v) => onUpdateBase({ monthlyInvestment: v })}
                unit="円/月"
              />
            </div>
          </div>
          <input
            type="range"
            className="lp-range"
            min={0}
            max={300000}
            step={5000}
            value={clampSlider(monthlyInvestment, 0, 300000)}
            onChange={(e) => onUpdateBase({ monthlyInvestment: Number(e.target.value) })}
          />
          <LpRuler
            min={0}
            max={300000}
            ticks={[0, 50000, 100000, 200000, 300000]}
            formatLabel={(v) => (v === 0 ? '0' : `${v / 10000}万`)}
          />
        </div>

        {/* 退職予定年齢 */}
        <div className="lp-setting-box">
          <div className="lp-setting-top">
            <label htmlFor="lp-set-retire">退職予定年齢（本人）</label>
            <span className="lp-rate-value">{base.retirementAge} 歳</span>
          </div>
          <input
            id="lp-set-retire"
            type="range"
            className="lp-range"
            min={Math.max(40, base.currentAge + 1)}
            max={75}
            step={1}
            value={clampSlider(base.retirementAge, Math.max(40, base.currentAge + 1), 75)}
            onChange={(e) => onUpdateBase({ retirementAge: Number(e.target.value) })}
          />
          <LpRuler
            min={Math.max(40, base.currentAge + 1)}
            max={75}
            ticks={[Math.max(40, base.currentAge + 1), 60, 65, 70, 75].filter(
              (v, i, arr) => arr.indexOf(v) === i && v >= Math.max(40, base.currentAge + 1)
            )}
            formatLabel={(v) => `${v}歳`}
          />
        </div>
      </div>

      {/* 2. 前提率（運用利回り・昇給率・物価上昇率） */}
      <div className="lp-rates-section">
        <div className="lp-sub-label">📊 運用・昇給・物価の前提（物価・昇給は0%＝現在価値ベース）</div>
        <div className="lp-rates-grid">
          <div className="lp-setting-box">
            <div className="lp-setting-top">
              <label htmlFor="lp-rate-return">投資の想定利回り</label>
              <span className="lp-rate-value">年 {base.investmentReturnRate.toFixed(1)}%</span>
            </div>
            <input
              id="lp-rate-return"
              type="range"
              className="lp-range"
              min={0}
              max={7}
              step={0.5}
              value={clampSlider(base.investmentReturnRate, 0, 7)}
              onChange={(e) => onUpdateBase({ investmentReturnRate: Number(e.target.value) })}
            />
            <LpRuler
              min={0}
              max={7}
              ticks={[0, 1, 3, 5, 7]}
              formatLabel={(v) => `${v}%`}
            />
            <p className="lp-setting-note">
              投資資産残高にのみ毎年複利で適用（現金不足時は自動で取り崩し）
            </p>
          </div>

          <div className="lp-setting-box">
            <div className="lp-setting-top">
              <label htmlFor="lp-rate-salary">
                {isFreelance ? '事業収入の伸び率' : '昇給率'}
              </label>
              <span className="lp-rate-value">年 {base.salaryGrowthRate.toFixed(1)}%</span>
            </div>
            <input
              id="lp-rate-salary"
              type="range"
              className="lp-range"
              min={0}
              max={3}
              step={0.5}
              value={clampSlider(base.salaryGrowthRate, 0, 3)}
              onChange={(e) => onUpdateBase({ salaryGrowthRate: Number(e.target.value) })}
            />
            <LpRuler
              min={0}
              max={3}
              ticks={[0, 1, 2, 3]}
              formatLabel={(v) => `${v}%`}
            />
            <p className="lp-setting-note">
              {isFreelance
                ? '個人事業主は通常0%推奨。売上の下振れ確認は上の「収入シナリオ」をご活用ください'
                : '本人・配偶者の現役手取りのみに反映（年金・退職金等は固定）'}
            </p>
          </div>

          <div className="lp-setting-box">
            <div className="lp-setting-top">
              <label htmlFor="lp-rate-inflation">物価上昇率</label>
              <span className="lp-rate-value">
                年 {base.inflationRate > 0 ? '+' : ''}
                {base.inflationRate.toFixed(1)}%
              </span>
            </div>
            <input
              id="lp-rate-inflation"
              type="range"
              className="lp-range"
              min={-1}
              max={3}
              step={0.5}
              value={clampSlider(base.inflationRate, -1, 3)}
              onChange={(e) => onUpdateBase({ inflationRate: Number(e.target.value) })}
            />
            <LpRuler
              min={-1}
              max={3}
              ticks={[-1, 0, 1, 2, 3]}
              formatLabel={(v) => `${v > 0 ? '+' : ''}${v}%`}
            />
            <div className="lp-infl-cap-row">
              <span className="lp-infl-cap-label">反映期間：</span>
              <div className="lp-period-pills">
                {[
                  { years: 10, label: '今後10年' },
                  { years: 20, label: '今後20年' },
                  { years: 0, label: '全期間' },
                ].map((opt) => (
                  <button
                    key={opt.years}
                    type="button"
                    className={`lp-pill ${inflationCapYears === opt.years ? 'active' : ''}`}
                    onClick={() => onUpdateBase({ inflationCapYears: opt.years })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="lp-setting-note">
              マイナス（デフレ）も設定可。反映期間経過後はその水準で横ばいになります
            </p>
          </div>
        </div>
      </div>

      {/* 3. 詳細設定（折りたたみ：老後・年金・退職金・配偶者） */}
      <details className="lp-details">
        <summary>⚙️ 詳細条件を調整する（老後の生活費・年金・退職金・配偶者）</summary>
        <div className="lp-details-body">
          <div className="lp-details-group">
            <div className="lp-sub-label">本人・老後の設定</div>
            <div className="lp-details-grid">
              <div className="lp-field">
                <label>現在の年齢（本人）</label>
                <div className="lp-inline-input">
                  <LpNumberInput
                    min={18}
                    max={85}
                    value={base.currentAge}
                    fallback={35}
                    onChange={(nextAge) => {
                      onUpdateBase({
                        currentAge: nextAge,
                        retirementAge: Math.max(nextAge + 1, base.retirementAge),
                      })
                    }}
                  />
                  <span>歳</span>
                </div>
              </div>

              <div className="lp-field">
                <label>働き方（本人）</label>
                <select
                  className="lp-select-input"
                  value={base.employmentType || 'employee'}
                  onChange={(e) => onUpdateBase({ employmentType: e.target.value })}
                >
                  <option value="employee">会社員・役員</option>
                  <option value="freelance">個人事業主・フリーランス</option>
                </select>
              </div>

              <div className="lp-field">
                <label>退職後の生活費割合（現役比）</label>
                <div className="lp-inline-input">
                  <LpNumberInput
                    min={30}
                    max={120}
                    step={5}
                    value={base.retirementLivingCostRatio}
                    fallback={70}
                    onChange={(v) => onUpdateBase({ retirementLivingCostRatio: v })}
                  />
                  <span>%</span>
                </div>
              </div>

              <div className="lp-field">
                <label>本人の公的年金（年額）</label>
                <LpMoneyInput
                  value={base.annualPension}
                  onChange={(v) => onUpdateBase({ annualPension: v })}
                  unit="円/年"
                />
              </div>

              <div className="lp-field">
                <label>年金受給開始年齢（本人）</label>
                <div className="lp-inline-input">
                  <LpNumberInput
                    min={60}
                    max={75}
                    value={base.pensionStartAge}
                    fallback={65}
                    onChange={(v) => onUpdateBase({ pensionStartAge: v })}
                  />
                  <span>歳〜</span>
                </div>
              </div>

              <div className="lp-field">
                <label>本人の退職金（退職時に受取）</label>
                <LpMoneyInput
                  value={base.retirementBonus}
                  onChange={(v) => onUpdateBase({ retirementBonus: v })}
                  unit="円"
                />
              </div>
            </div>
          </div>

          <div className="lp-details-group">
            <div className="lp-sub-label">現金・預貯金の設定</div>
            <div className="lp-details-grid">
              <div className="lp-field" style={{ marginBottom: 0 }}>
                <div className="lp-setting-top" style={{ marginBottom: '4px' }}>
                  <label htmlFor="lp-cash-rate" style={{ marginBottom: 0 }}>
                    現金・預貯金の想定金利（税引後目安）
                  </label>
                  <span className="lp-rate-value" style={{ fontSize: '0.9rem' }}>
                    年 {cashInterestRate.toFixed(1)}%
                  </span>
                </div>
                <input
                  id="lp-cash-rate"
                  type="range"
                  className="lp-range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={clampSlider(cashInterestRate, 0, 2)}
                  onChange={(e) => onUpdateBase({ cashInterestRate: Number(e.target.value) })}
                />
                <LpRuler
                  min={0}
                  max={2}
                  ticks={[0, 0.5, 1, 1.5, 2]}
                  formatLabel={(v) => `${v}%`}
                />
                <p className="lp-setting-note">
                  初期値は安全側の0.0%。ネット銀行・定期預金・国債等を織り込む場合に設定できます
                </p>
              </div>

              <div className="lp-field" style={{ marginBottom: 0 }}>
                <label htmlFor="lp-min-cash-buffer">現金の最低キープ額（生活防衛資金）</label>
                <LpMoneyInput
                  id="lp-min-cash-buffer"
                  value={base.minCashBuffer || 0}
                  onChange={(v) => onUpdateBase({ minCashBuffer: v })}
                  unit="円"
                />
                <p className="lp-setting-note">
                  初期値は0円。例：200万円と設定すると、現金が200万円を下回りそうな年に投資資産から自動で取り崩して補填します
                </p>
              </div>
            </div>
          </div>

          <div className="lp-details-group">
            <div className="lp-sub-label">配偶者の設定</div>
            <label className="lp-checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(base.hasSpouse)}
                onChange={(e) => handleToggleSpouse(e.target.checked)}
              />
              <span>配偶者の収入・年金を世帯に含める</span>
            </label>

            {base.hasSpouse && (
              <div className="lp-details-grid" style={{ marginTop: '12px' }}>
                <div className="lp-field">
                  <label>配偶者の現在の年齢</label>
                  <div className="lp-inline-input">
                    <LpNumberInput
                      min={18}
                      max={85}
                      value={base.spouseAge}
                      fallback={base.currentAge}
                      onChange={(v) => onUpdateBase({ spouseAge: v })}
                    />
                    <span>歳</span>
                  </div>
                </div>

                <div className="lp-field">
                  <label>配偶者の働き方</label>
                  <select
                    className="lp-select-input"
                    value={base.spouseEmploymentType || 'employee'}
                    onChange={(e) => {
                      const emp = e.target.value
                      onUpdateBase({
                        spouseEmploymentType: emp,
                        spouseAnnualNetIncome: emp === 'none' ? 0 : base.spouseAnnualNetIncome,
                        spouseAnnualPension: DEFAULT_PENSION_BY_TYPE[emp],
                        spouseRetirementBonus: DEFAULT_RETIREMENT_BONUS_BY_TYPE[emp],
                      })
                    }}
                  >
                    <option value="employee">会社員・役員</option>
                    <option value="freelance">個人事業主</option>
                    <option value="none">働いていない・扶養内</option>
                  </select>
                </div>

                <div className="lp-field">
                  <label>配偶者の手取り年収</label>
                  <LpMoneyInput
                    value={base.spouseAnnualNetIncome}
                    onChange={(v) => onUpdateBase({ spouseAnnualNetIncome: v })}
                    unit="円/年"
                  />
                </div>

                <div className="lp-field">
                  <label>配偶者の退職予定年齢</label>
                  <div className="lp-inline-input">
                    <LpNumberInput
                      min={30}
                      max={85}
                      value={base.spouseRetirementAge}
                      fallback={65}
                      onChange={(v) => onUpdateBase({ spouseRetirementAge: v })}
                    />
                    <span>歳</span>
                  </div>
                </div>

                <div className="lp-field">
                  <label>配偶者の公的年金（年額）</label>
                  <LpMoneyInput
                    value={base.spouseAnnualPension}
                    onChange={(v) => onUpdateBase({ spouseAnnualPension: v })}
                    unit="円/年"
                  />
                </div>

                <div className="lp-field">
                  <label>配偶者の退職金</label>
                  <LpMoneyInput
                    value={base.spouseRetirementBonus}
                    onChange={(v) => onUpdateBase({ spouseRetirementBonus: v })}
                    unit="円"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </details>
    </div>
  )
}
