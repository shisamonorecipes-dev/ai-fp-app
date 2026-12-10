// useCustomItems.js
// ユーザーが9つの大カテゴリ配下に自分で追加・保存したカスタムイベント項目を管理するフック。
// 専用キー aifp_lifeplan_custom_items を使用し、他機能とは完全に独立して保存する。

import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'aifp_lifeplan_custom_items'

function loadCustomItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch (e) {
    console.error('カスタムライフプラン項目の読み込みに失敗しました:', e)
    return []
  }
}

export function useCustomItems() {
  const [customItems, setCustomItems] = useState(() => loadCustomItems())

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customItems))
    } catch (e) {
      console.error('カスタムライフプラン項目の保存に失敗しました:', e)
    }
  }, [customItems])

  const addCustomItem = useCallback((item) => {
    const type =
      item.type === 'income' || item.type === 'transfer' ? item.type : 'expense'
    const newItem = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      categoryId: item.categoryId || 'other',
      name: item.name,
      type,
      transferDirection:
        type === 'transfer'
          ? item.transferDirection === 'cash_to_invest'
            ? 'cash_to_invest'
            : 'invest_to_cash'
          : undefined,
      frequency: item.frequency || 'once',
      defaultAmount: Math.max(0, Number(item.defaultAmount) || 0),
      defaultDurationYears: Number(item.defaultDurationYears) || 1,
      repeatIntervalYears: Number(item.repeatIntervalYears) || 5,
      inflationLinked: type === 'transfer' ? false : Boolean(item.inflationLinked),
      isCustom: true,
    }
    setCustomItems((prev) => [...prev, newItem])
    return newItem
  }, [])

  const deleteCustomItem = useCallback((id) => {
    setCustomItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  return {
    customItems,
    addCustomItem,
    deleteCustomItem,
  }
}
