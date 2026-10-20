import { useState, useMemo, useEffect } from 'react'
import { calculateEmployee, calculateFreelance } from './utils/taxCalculator'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts'
import SimulatorHelpModal from './components/SimulatorHelpModal'
import './simulator.css'

const formatMoney = (num) => new Intl.NumberFormat('ja-JP').format(num)

// 3桁区切りで表示し、内部値は数字のみの文字列で扱う金額入力
const MoneyInput = ({ value, onChange, placeholder }) => {
  const display = value === '' || value === null || value === undefined
    ? ''
    : formatMoney(parseInt(String(value).replace(/[^0-9]/g, ''), 10) || 0)
  return (
    <input
      type="text"
      inputMode="numeric"
      placeholder={placeholder}
      value={display}
      onChange={e => {
        const half = e.target.value.replace(/[０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))
        const digits = half.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '')
        onChange(digits)
      }}
    />
  )
}

const SliderRuler = ({ min, max, tickStep, majorSteps }) => {
  const range = max - min;
  const numTicks = Math.floor(range / tickStep);
  
  return (
    <div className="slider-ruler-container">
      <div className="slider-ruler-ticks">
        {[...Array(numTicks + 1)].map((_, i) => {
          const val = min + i * tickStep;
          const isMajor = majorSteps.includes(val);
          return <div key={`tick-${i}`} className={`tick ${isMajor ? 'tick-major' : ''}`} />
        })}
      </div>
      <div className="slider-ruler-labels">
        {majorSteps.map((val) => {
          const percent = ((val - min) / range) * 100;
          let transform = 'translateX(-50%)';
          if (percent === 0) transform = 'translateX(0)';
          if (percent === 100) transform = 'translateX(-100%)';
          return (
            <span key={`label-${val}`} style={{ left: `${percent}%`, transform }}>
              {val >= 10000 ? `${val / 10000}万` : val}
            </span>
          )
        })}
      </div>
    </div>
  )
}

const defaultOptions = {
  furusatoNozei: '',
  ideco: '',
  lifeInsurance: '',
  medical: '',
  housingLoan: '',
  otherDeductions: false,
  healthInsRate: '',
  pensionRate: '',
  empInsRate: '',
  residentTaxRate: ''
}

export default function CalculatorPage() {
  const [mode, setMode] = useState('employee') // 'employee' or 'freelance'
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  
  // 共通状態
  const [ageOver40, setAgeOver40] = useState(false)
  const [hasSpouse, setHasSpouse] = useState(false)
  const [dependents, setDependents] = useState(0)

  // 会社員用
  const [salaryStr, setSalaryStr] = useState('5000000')

  // 個人事業主用
  const [revenueStr, setRevenueStr] = useState('6000000')
  const [expensesStr, setExpensesStr] = useState('1000000')
  const [blueReturn, setBlueReturn] = useState(650000)

  // オプション（控除・詳細設定）
  const [options, setOptions] = useState(defaultOptions)

  // 比較用スナップショット
  const [snapshots, setSnapshots] = useState([])

  // 初期ロード (LocalStorage)
  useEffect(() => {
    const savedData = localStorage.getItem('fp_simulator_data')
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData)
        if (parsed.mode) setMode(parsed.mode)
        if (parsed.ageOver40 !== undefined) setAgeOver40(parsed.ageOver40)
        if (parsed.hasSpouse !== undefined) setHasSpouse(parsed.hasSpouse)
        if (parsed.dependents !== undefined) setDependents(parsed.dependents)
        if (parsed.salaryStr) setSalaryStr(parsed.salaryStr)
        if (parsed.revenueStr) setRevenueStr(parsed.revenueStr)
        if (parsed.expensesStr) setExpensesStr(parsed.expensesStr)
        if (parsed.blueReturn !== undefined) setBlueReturn(parsed.blueReturn)
        if (parsed.options) setOptions(parsed.options)
        if (parsed.snapshots) setSnapshots(parsed.snapshots)
      } catch (e) {
        console.error('Failed to parse simulator data from localStorage', e)
      }
    }
    setIsLoaded(true)
  }, [])

  // 保存処理 (LocalStorage)
  useEffect(() => {
    if (!isLoaded) return
    const dataToSave = {
      mode, ageOver40, hasSpouse, dependents,
      salaryStr, revenueStr, expensesStr, blueReturn, options, snapshots
    }
    localStorage.setItem('fp_simulator_data', JSON.stringify(dataToSave))
  }, [mode, ageOver40, hasSpouse, dependents, salaryStr, revenueStr, expensesStr, blueReturn, options, snapshots, isLoaded])

  const handleOptionChange = (key, value) => {
    setOptions(prev => ({ ...prev, [key]: value }))
  }

  const handleReset = () => {
    if (window.confirm('すべての入力内容と設定を初期化します。よろしいですか？')) {
      setMode('employee')
      setAgeOver40(false)
      setHasSpouse(false)
      setDependents(0)
      setSalaryStr('5000000')
      setRevenueStr('6000000')
      setExpensesStr('1000000')
      setBlueReturn(650000)
      setOptions(defaultOptions)
      setSnapshots([])
    }
  }

  // 計算実行
  const result = useMemo(() => {
    if (mode === 'employee') {
      const salary = parseInt(salaryStr, 10) || 0
      return calculateEmployee(salary, ageOver40, hasSpouse, parseInt(dependents, 10) || 0, options)
    } else {
      const rev = parseInt(revenueStr, 10) || 0
      const exp = parseInt(expensesStr, 10) || 0
      return calculateFreelance(rev, exp, blueReturn, ageOver40, hasSpouse, parseInt(dependents, 10) || 0, options)
    }
  }, [mode, salaryStr, revenueStr, expensesStr, blueReturn, ageOver40, hasSpouse, dependents, options])

  // 円グラフ用データ
  const chartData = [
    { name: '手取り', value: Math.max(0, result.takeHome), color: '#05D58B' },
    { name: '税金', value: result.totalTax, color: '#FF4081' },
    { name: '社会保険料', value: result.totalSocialIns, color: '#4A90E2' },
  ]

  // スナップショット保存
  const handleSaveSnapshot = () => {
    const isEmployee = mode === 'employee'
    const incomeLabel = isEmployee ? `${formatMoney(salaryStr / 10000)}万円` : `${formatMoney(revenueStr / 10000)}万円`
    const defaultName = `比較${snapshots.length + 1} (${isEmployee ? '会社員' : '個人事業主'}・${incomeLabel})`
    
    const newSnapshot = {
      id: Date.now(),
      name: defaultName,
      takeHome: Math.max(0, result.takeHome),
      totalTax: result.totalTax,
      totalSocialIns: result.totalSocialIns,
      gross: result.gross,
      mode: mode
    }
    setSnapshots([...snapshots, newSnapshot])
  }
  
  const handleDeleteSnapshot = (id) => {
    setSnapshots(snapshots.filter(s => s.id !== id))
  }

  if (!isLoaded) return null // マウント時のチラつき防止

  return (
    <div className="simulator-page">
      <div className="simulator-header">
        <div className="simulator-help-link" onClick={() => setIsHelpOpen(true)}>
          ※このシミュレーターの使い方※
        </div>
        <h2>手取りシミュレーター</h2>
        <p className="subtitle">税金や社会保険料を引いた「本当の収入」を計算します</p>
      </div>

      <div className="mode-toggle">
        <button 
          className={mode === 'employee' ? 'active' : ''} 
          onClick={() => setMode('employee')}
        >
          会社員・役員
        </button>
        <button 
          className={mode === 'freelance' ? 'active' : ''} 
          onClick={() => setMode('freelance')}
        >
          個人事業主
        </button>
      </div>

      <div className="simulator-content">
        {/* 入力フォーム */}
        <div className="input-card">
          <h3 className="card-title">条件を入力</h3>
          
          {mode === 'employee' ? (
            <div className="form-group">
              <label>額面年収（ボーナス含む）</label>
              <div className="input-with-slider">
                <div className="input-with-unit">
                  <MoneyInput value={salaryStr} onChange={setSalaryStr} />
                  <span>円</span>
                </div>
                <input 
                  type="range" 
                  min="1000000" max="20000000" step="100000"
                  value={salaryStr} 
                  onChange={e => setSalaryStr(e.target.value)}
                  className="custom-range"
                />
                <SliderRuler 
                  min={1000000} max={20000000} 
                  tickStep={1000000} 
                  majorSteps={[1000000, 10000000, 20000000]} 
                />
                <div className="slider-note">※スライダー上限は2,000万円です。超える場合は手入力してください。</div>
              </div>
            </div>
          ) : (
            <>
              <div className="form-group">
                <label>事業収入（売上）</label>
                <div className="input-with-slider">
                  <div className="input-with-unit">
                    <MoneyInput value={revenueStr} onChange={setRevenueStr} />
                    <span>円</span>
                  </div>
                  <input 
                    type="range" 
                    min="1000000" max="30000000" step="100000"
                    value={revenueStr} 
                    onChange={e => setRevenueStr(e.target.value)}
                    className="custom-range"
                  />
                  <SliderRuler 
                    min={1000000} max={30000000} 
                    tickStep={1000000} 
                    majorSteps={[1000000, 15000000, 30000000]} 
                  />
                  <div className="slider-note">※スライダー上限は3,000万円です。超える場合は手入力してください。</div>
                </div>
              </div>
              <div className="form-group">
                <label>必要経費</label>
                <div className="input-with-unit">
                  <MoneyInput value={expensesStr} onChange={setExpensesStr} />
                  <span>円</span>
                </div>
              </div>
              <div className="form-group">
                <label>申告方式（青色・白色控除）</label>
                <div className="radio-group" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '12px' }}>
                  <label className="checkbox-label"><input type="radio" checked={blueReturn === 650000} onChange={() => setBlueReturn(650000)} /> 青色申告（65万円控除 / 電子申告等）</label>
                  <label className="checkbox-label"><input type="radio" checked={blueReturn === 550000} onChange={() => setBlueReturn(550000)} /> 青色申告（55万円控除 / 紙申告等）</label>
                  <label className="checkbox-label"><input type="radio" checked={blueReturn === 100000} onChange={() => setBlueReturn(100000)} /> 青色申告（10万円控除）</label>
                  <label className="checkbox-label"><input type="radio" checked={blueReturn === 0} onChange={() => setBlueReturn(0)} /> 白色申告（控除なし）</label>
                </div>
              </div>
            </>
          )}

          <div className="form-group">
            <label>年齢 (介護保険料の有無)</label>
            <div className="radio-group">
              <label><input type="radio" checked={!ageOver40} onChange={() => setAgeOver40(false)} /> 40歳未満</label>
              <label><input type="radio" checked={ageOver40} onChange={() => setAgeOver40(true)} /> 40歳以上</label>
            </div>
          </div>

          <div className="form-group">
            <label>配偶者控除</label>
            <div className="radio-group">
              <label><input type="radio" checked={hasSpouse} onChange={() => setHasSpouse(true)} /> あり</label>
              <label><input type="radio" checked={!hasSpouse} onChange={() => setHasSpouse(false)} /> なし</label>
            </div>
          </div>

          <div className="form-group">
            <label>その他の扶養親族（16歳以上）</label>
            <div className="input-with-unit">
              <input type="number" min="0" max="10" value={dependents} onChange={e => setDependents(e.target.value)} style={{width: '60px'}} />
              <span>人</span>
            </div>
          </div>

          {/* その他の控除（任意） */}
          <details className="assumptions-accordion optional-settings">
            <summary>➕ その他の控除を入力（任意）</summary>
            <div className="assumptions-content">
              <div className="form-group">
                <label>ふるさと納税（寄附済の金額）</label>
                <div className="input-with-unit">
                  <MoneyInput placeholder="例: 50,000" value={options.furusatoNozei} onChange={v => handleOptionChange('furusatoNozei', v)} />
                  <span>円</span>
                </div>
                <p className="help-text">既に自治体へ寄附した金額を入力してください。</p>
              </div>
              <div className="form-group">
                <label>iDeCo・小規模企業共済（年間掛金）</label>
                <div className="input-with-unit">
                  <MoneyInput placeholder="例: 276,000" value={options.ideco} onChange={v => handleOptionChange('ideco', v)} />
                  <span>円</span>
                </div>
                <p className="help-text">全額が所得控除となるため節税効果が大きいです。年間の合計掛金を入力してください。</p>
              </div>
              <div className="form-group">
                <label>生命保険料・地震保険料（控除額）</label>
                <div className="input-with-unit">
                  <MoneyInput placeholder="例: 120,000" value={options.lifeInsurance} onChange={v => handleOptionChange('lifeInsurance', v)} />
                  <span>円</span>
                </div>
                <p className="help-text">所得税で最大12万円、住民税で最大7万円まで控除されます（※実際の支払額ではなく控除額を入力）。なお、火災保険料は対象外です。</p>
              </div>
              <div className="form-group">
                <label>医療費控除（対象額）</label>
                <div className="input-with-unit">
                  <MoneyInput placeholder="例: 50,000" value={options.medical} onChange={v => handleOptionChange('medical', v)} />
                  <span>円</span>
                </div>
                <p className="help-text">年間10万円（または総所得の5%）を超えた分の医療費を入力してください。</p>
              </div>
              <div className="form-group">
                <label>住宅ローン控除（税額控除額）</label>
                <div className="input-with-unit">
                  <MoneyInput placeholder="例: 200,000" value={options.housingLoan} onChange={v => handleOptionChange('housingLoan', v)} />
                  <span>円</span>
                </div>
                <p className="help-text">年末残高に応じて税金から直接差し引かれる金額を入力してください。</p>
              </div>
              <div className="form-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={options.otherDeductions} onChange={e => handleOptionChange('otherDeductions', e.target.checked)} />
                  ひとり親・寡婦・障害者控除などを受ける
                </label>
              </div>
            </div>
          </details>

        </div>

        {/* 結果表示 */}
        <div className="result-card">
          <h3 className="card-title">シミュレーション結果</h3>
          
          <div className="take-home-display">
            <div className="label">1年間の手取り額</div>
            <div className="amount">¥{formatMoney(Math.max(0, result.takeHome))}</div>
            <div className="monthly-amount">（月換算: 約 ¥{formatMoney(Math.max(0, Math.floor(result.takeHome / 12)))}）</div>
          </div>

          <div className="chart-container" style={{ height: '200px', marginTop: '20px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%" cy="50%"
                  innerRadius={50} outerRadius={80}
                  stroke="none"
                  paddingAngle={2}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                     <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip 
                  formatter={(value) => `${formatMoney(value)}円`}
                  contentStyle={{ backgroundColor: '#1E232D', border: 'none', borderRadius: '8px', color: '#fff' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* 節税のヒント */}
          <div className="tax-tips-area">
            <h4>💡 節税のヒント</h4>
            <div className="furusato-tip">
              ふるさと納税の目安（上限）: <strong>約 {formatMoney(result.furusatoLimit)} 円</strong>
              {options.furusatoNozei ? (
                <div className="furusato-diff">
                  （入力済: {formatMoney(options.furusatoNozei)}円 / 
                  あと約 <strong>{formatMoney(Math.max(0, result.furusatoLimit - parseInt(options.furusatoNozei)))}円</strong> 寄附可能です）
                </div>
              ) : null}
            </div>
          </div>

          <div className="breakdown-list">
            <div className="breakdown-item gross">
              <span>{mode === 'employee' ? '額面収入' : '事業所得(売上-経費)'}</span>
              <span>{formatMoney(result.gross)} 円</span>
            </div>
            
            <div className="breakdown-category">社会保険料</div>
            {mode === 'employee' ? (
              <>
                <div className="breakdown-item"><span>健康保険料</span><span>-{formatMoney(result.healthIns)} 円</span></div>
                <div className="breakdown-item"><span>厚生年金</span><span>-{formatMoney(result.pension)} 円</span></div>
                <div className="breakdown-item"><span>雇用保険料</span><span>-{formatMoney(result.empIns)} 円</span></div>
              </>
            ) : (
              <>
                <div className="breakdown-item"><span>国民健康保険料</span><span>-{formatMoney(result.healthIns)} 円</span></div>
                <div className="breakdown-item"><span>国民年金</span><span>-{formatMoney(result.pension)} 円</span></div>
              </>
            )}
            <div className="breakdown-item breakdown-subtotal"><span>社会保険料 合計</span><span>-{formatMoney(result.totalSocialIns)} 円</span></div>
            
            <div className="breakdown-category">税金</div>
            <div className="breakdown-item"><span>所得税</span><span>-{formatMoney(result.incomeTax)} 円</span></div>
            <div className="breakdown-item"><span>住民税</span><span>-{formatMoney(result.residentTax)} 円</span></div>
            {mode === 'freelance' && result.businessTax > 0 && (
              <div className="breakdown-item"><span>個人事業税</span><span>-{formatMoney(result.businessTax)} 円</span></div>
            )}
            <div className="breakdown-item breakdown-subtotal"><span>税金 合計</span><span>-{formatMoney(result.totalTax)} 円</span></div>

            <div className="breakdown-item breakdown-grand-total"><span>社会保険料＋税金 総合計</span><span>-{formatMoney(result.totalSocialIns + result.totalTax)} 円</span></div>
          </div>
          
          <details className="assumptions-accordion">
            <summary>💡 計算の前提条件・ロジックを見る</summary>
            <div className="assumptions-content">
              <ul>
                <li><strong>基礎控除・給与所得控除:</strong> 令和6年度の一般的な控除額を自動適用しています。配偶者・扶養控除以外の個人的な控除は、「その他の控除」の入力内容を反映します。</li>
                <li><strong>健康保険料率:</strong> デフォルトでは、会社員は協会けんぽ（東京都）、フリーランスは一般的な都市部（新宿区基準）の料率で概算しています。</li>
                <li><strong>住民税:</strong> 一律10%の標準税率＋均等割（約5,000円）で概算しています。</li>
                <li><strong>結果の正確性:</strong> この結果はあくまで目安です。お住まいの自治体や加入組合、実際の申告内容により数千円〜数万円の誤差が生じる場合があります。</li>
              </ul>
            </div>
          </details>

          {/* 詳細設定（料率のカスタマイズ） */}
          <details className="assumptions-accordion advanced-settings">
            <summary>⚙️ 詳細設定（料率のカスタマイズ）</summary>
            <div className="assumptions-content">
              <p style={{marginBottom: '16px', color: 'var(--primary-color)', fontSize: '0.85rem'}}>※自治体や加入組合の正確な料率を上書き適用できます。</p>
              
              <div className="form-group">
                <label>健康保険料率 (%)</label>
                <div className="input-with-unit">
                  <input type="number" step="0.01" placeholder={mode === 'employee' ? (ageOver40 ? "11.60" : "10.00") : "9.00"} value={options.healthInsRate} onChange={e => handleOptionChange('healthInsRate', e.target.value)} />
                  <span>%</span>
                </div>
                <p className="help-text">加入している組合や都道府県によって異なります。一般的な会社員（協会けんぽ）の方は<a href="https://www.kyoukaikenpo.or.jp/g7/cat330/sb3150/r06/r6ryougakuhyou3gatubun/" target="_blank" rel="noreferrer" style={{color: 'var(--primary-color)'}}>こちら</a>から都道府県別の料率を確認できます。（※労使折半前の全体%を入力してください）</p>
              </div>

              {mode === 'employee' && (
                <div className="form-group">
                  <label>厚生年金保険料率 (%)</label>
                  <div className="input-with-unit">
                    <input type="number" step="0.01" placeholder="18.30" value={options.pensionRate} onChange={e => handleOptionChange('pensionRate', e.target.value)} />
                    <span>%</span>
                  </div>
                  <p className="help-text">全国一律で18.3%（本人負担9.15%）で完全に固定されているため、原則変更の必要はありません。（※労使折半前の全体%を入力してください）</p>
                </div>
              )}

              {mode === 'employee' && (
                <div className="form-group">
                  <label>雇用保険料率 (%)</label>
                  <div className="input-with-unit">
                    <input type="number" step="0.01" placeholder="0.60" value={options.empInsRate} onChange={e => handleOptionChange('empInsRate', e.target.value)} />
                    <span>%</span>
                  </div>
                  <p className="help-text">一般の事業は0.6%（労働者負担分）です。農林水産業や建設業の場合は0.7%となります。</p>
                </div>
              )}

              <div className="form-group">
                <label>住民税率 (%)</label>
                <div className="input-with-unit">
                  <input type="number" step="0.1" placeholder="10.0" value={options.residentTaxRate} onChange={e => handleOptionChange('residentTaxRate', e.target.value)} />
                  <span>%</span>
                </div>
                <p className="help-text">全国ほぼ一律で10%です（ごく一部の自治体のみ異なります）。</p>
              </div>

            </div>
          </details>

          {/* 比較機能ボタン */}
          <div style={{ marginTop: '24px', textAlign: 'center' }}>
            <button 
              onClick={handleSaveSnapshot}
              className="save-snapshot-btn"
            >
              ⭐ この条件を保存して比較する
            </button>
          </div>

        </div>
        
        {/* リセットボタン */}
        <div style={{ marginTop: '24px', textAlign: 'center' }}>
          <button 
            onClick={handleReset}
            style={{
              background: 'transparent',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
              padding: '10px 24px',
              borderRadius: '8px',
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            入力内容・設定を初期化する
          </button>
        </div>

      </div>

      {/* 比較エリア */}
      {snapshots.length > 0 && (
        <div className="comparison-section">
          <h3>📊 シミュレーション比較</h3>
          
          {snapshots.length >= 2 ? (
            <div className="comparison-chart-container">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={snapshots} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                  <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} tickFormatter={(value) => `${value / 10000}万`} />
                  <RechartsTooltip 
                    formatter={(value) => `${formatMoney(value)}円`}
                    contentStyle={{ backgroundColor: '#1E232D', border: 'none', borderRadius: '8px', color: '#fff' }}
                    cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Bar dataKey="takeHome" name="手取り" stackId="a" fill="#05D58B" />
                  <Bar dataKey="totalSocialIns" name="社会保険料" stackId="a" fill="#4A90E2" />
                  <Bar dataKey="totalTax" name="税金" stackId="a" fill="#FF4081" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="comparison-hint">もう1つ条件を保存すると、ここに比較グラフが表示されます。</p>
          )}

          <div className="snapshots-list">
            {snapshots.map(snap => (
              <div key={snap.id} className="snapshot-card">
                <div className="snapshot-header">
                  <span className="snapshot-name">{snap.name}</span>
                  <button onClick={() => handleDeleteSnapshot(snap.id)} className="delete-snapshot-btn">🗑️</button>
                </div>
                <div className="snapshot-body">
                  <div className="snap-takehome">手取り: <strong>{formatMoney(snap.takeHome)}円</strong></div>
                  <div className="snap-details">
                    (額面: {formatMoney(snap.gross)}円)
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      
      <SimulatorHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  )
}
