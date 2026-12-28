// assetsBridge.js
// ライフプラン（aifp_lifeplan_data）との安全な双方向連携窓口。
// - 取り込み（読み取り専用）：年齢・退職年齢・現金・投資資産・想定利回りを参照
// - 反映（明示的操作のみ）：ユーザー確認後に現金・投資資産・投資利回りだけを安全に更新
// 他機能のソースコードには一切依存せず、データ未作成や形式不正時もクラッシュしない。

const LIFEPLAN_STORAGE_KEY = 'aifp_lifeplan_data'

/**
 * ライフプランの現在設定を読み取り専用で取得する
 */
export function readLifePlanSnapshot() {
  const fallback = {
    available: false,
    currentAge: null,
    retirementAge: null,
    cashAssets: null,
    investmentAssets: null,
    totalAssets: null,
    investmentReturnRate: null,
    note: 'ライフプランのデータが未作成のため、連携できる初期値はありません。',
  }

  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback
    const raw = window.localStorage.getItem(LIFEPLAN_STORAGE_KEY)
    if (!raw) return fallback

    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.base) return fallback

    const b = parsed.base
    const hasSplit = b.cashAssets !== undefined || b.investmentAssets !== undefined
    const cashAssets = hasSplit ? Math.max(0, Number(b.cashAssets) || 0) : Math.max(0, Number(b.currentAssets) || 0)
    const investmentAssets = hasSplit ? Math.max(0, Number(b.investmentAssets) || 0) : 0

    return {
      available: true,
      currentAge: Number.isFinite(Number(b.currentAge)) ? Number(b.currentAge) : null,
      retirementAge: Number.isFinite(Number(b.retirementAge)) ? Number(b.retirementAge) : null,
      cashAssets,
      investmentAssets,
      totalAssets: cashAssets + investmentAssets,
      investmentReturnRate: Number.isFinite(Number(b.investmentReturnRate))
        ? Number(b.investmentReturnRate)
        : 0,
      note: 'ライフプランの現在設定を読み取りました。',
    }
  } catch {
    return {
      ...fallback,
      note: 'ライフプランのデータを読み込めませんでした。',
    }
  }
}

/**
 * 資産管理の集計値をライフプランの現在設定へ明示的に反映する（必ず確認UI経由で呼ぶこと）
 * @param {object} params
 * @param {number} params.cashAssets 現金・預貯金の合計
 * @param {number} params.investmentAssets 投資資産の合計
 * @param {number} params.investmentReturnRate 投資資産の期待リターン（年率%）
 * @param {boolean} params.syncCashAndInvest 現金・投資額を反映するか
 * @param {boolean} params.syncReturnRate 想定利回りを反映するか
 */
export function applyAssetsToLifePlan({
  cashAssets,
  investmentAssets,
  investmentReturnRate,
  syncCashAndInvest = true,
  syncReturnRate = false,
}) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, reason: 'ブラウザの保存機能が利用できません。' }
    }
    const raw = window.localStorage.getItem(LIFEPLAN_STORAGE_KEY)
    if (!raw) {
      return {
        ok: false,
        reason: 'ライフプランがまだ作成されていません。先に「ライフプラン」タブで初回アンケートを完了してください。',
      }
    }

    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.base) {
      return { ok: false, reason: 'ライフプランのデータ形式を確認できませんでした。' }
    }

    const nextBase = { ...parsed.base }
    if (syncCashAndInvest) {
      const safeCash = Math.max(0, Math.round(Number(cashAssets) || 0))
      const safeInvest = Math.max(0, Math.round(Number(investmentAssets) || 0))
      nextBase.cashAssets = safeCash
      nextBase.investmentAssets = safeInvest
      nextBase.currentAssets = safeCash + safeInvest
    }
    if (syncReturnRate && Number.isFinite(Number(investmentReturnRate))) {
      // ライフプランのスライダー刻み（0.5%刻み・上限7%）にも自然に馴染むよう0.5%単位または0.1%単位で反映
      const rounded = Math.max(0, Math.min(7, Math.round(Number(investmentReturnRate) * 2) / 2))
      nextBase.investmentReturnRate = rounded
    }

    const nextData = {
      ...parsed,
      updatedAt: new Date().toISOString(),
      base: nextBase,
    }

    window.localStorage.setItem(LIFEPLAN_STORAGE_KEY, JSON.stringify(nextData))
    return { ok: true, appliedBase: nextBase }
  } catch {
    return { ok: false, reason: 'ライフプランへの反映中にエラーが発生しました。' }
  }
}
