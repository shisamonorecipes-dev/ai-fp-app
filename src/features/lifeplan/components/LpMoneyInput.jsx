// LpMoneyInput.jsx
// ライフプラン専用の3桁カンマ区切り金額入力コンポーネント。
// 全角数字も自動で半角へ変換し、数値（number）として onChange に渡す。

const formatMoney = (num) => new Intl.NumberFormat('ja-JP').format(num)

export default function LpMoneyInput({
  value,
  onChange,
  placeholder = '0',
  unit = '円',
  id,
  allowZero = true,
}) {
  const display =
    value === '' || value === null || value === undefined
      ? ''
      : formatMoney(Math.max(0, Math.round(Number(value) || 0)))

  const handleChange = (e) => {
    const half = e.target.value.replace(/[０-９]/g, (s) =>
      String.fromCharCode(s.charCodeAt(0) - 0xfee0)
    )
    const digits = half.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '')
    if (digits === '') {
      onChange(allowZero ? 0 : '')
      return
    }
    onChange(parseInt(digits, 10))
  }

  return (
    <div className="lp-money-input">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={display}
        placeholder={placeholder}
        onChange={handleChange}
      />
      {unit && <span className="lp-money-unit">{unit}</span>}
    </div>
  )
}
