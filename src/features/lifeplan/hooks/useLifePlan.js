// useLifePlan.js
// ライフプラン専用データ（aifp_lifeplan_data）の状態管理・LocalStorage永続化フック。
// 家計簿や手取り計算の保存キーには一切書き込まない。

import { useState, useEffect, useCallback } from 'react'
import { generateChildEvents } from '../utils/educationGenerator'

const STORAGE_KEY = 'aifp_lifeplan_data'

function loadSavedPlan() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.base) return null
    return parsed
  } catch (e) {
    console.error('ライフプランデータの読み込みに失敗しました:', e)
    return null
  }
}

export function useLifePlan() {
  const [plan, setPlan] = useState(() => loadSavedPlan())

  useEffect(() => {
    try {
      if (plan === null) {
        localStorage.removeItem(STORAGE_KEY)
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
      }
    } catch (e) {
      console.error('ライフプランデータの保存に失敗しました:', e)
    }
  }, [plan])

  // アンケート完了時にプラン全体を保存
  const savePlan = useCallback((newPlan) => {
    setPlan({
      ...newPlan,
      updatedAt: new Date().toISOString(),
    })
  }, [])

  // 基本条件（base）の一部を更新
  const updateBase = useCallback((patch) => {
    setPlan((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        base: {
          ...prev.base,
          ...patch,
        },
      }
    })
  }, [])

  // イベント追加
  const addEvent = useCallback((eventData) => {
    setPlan((prev) => {
      if (!prev) return prev
      const newEvent = {
        ...eventData,
        id: eventData.id || `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        events: [...prev.events, newEvent],
      }
    })
  }, [])

  // イベント更新
  const updateEvent = useCallback((id, patch) => {
    setPlan((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        events: prev.events.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)),
      }
    })
  }, [])

  // イベント削除
  const deleteEvent = useCallback((id) => {
    setPlan((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        events: prev.events.filter((ev) => ev.id !== id),
      }
    })
  }, [])

  // 子ども追加（教育費・児童手当の個別イベントも自動生成）
  const addChild = useCallback((childInput, includeAllowance = true) => {
    setPlan((prev) => {
      if (!prev) return prev
      const child = {
        id: `child_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: childInput.name || `第${prev.children.length + 1}子`,
        birthYear: Number(childInput.birthYear) || prev.base.baseYear,
        course: childInput.course || 'public',
        customStageTypes: childInput.customStageTypes || null,
      }
      const generatedEvents = generateChildEvents(
        child,
        prev.base.currentAge,
        prev.base.baseYear,
        includeAllowance
      )
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        children: [...prev.children, child],
        events: [...prev.events, ...generatedEvents],
      }
    })
  }, [])

  // 子ども削除（紐づく教育費・児童手当イベントもまとめて削除）
  const deleteChild = useCallback((childId) => {
    setPlan((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        children: prev.children.filter((c) => c.id !== childId),
        events: prev.events.filter((ev) => ev.childId !== childId),
      }
    })
  }, [])

  // データ初期化（アンケート前状態に戻す）
  const resetPlan = useCallback(() => {
    setPlan(null)
  }, [])

  return {
    plan,
    hasPlan: Boolean(plan && plan.hasCompletedSurvey),
    savePlan,
    updateBase,
    addEvent,
    updateEvent,
    deleteEvent,
    addChild,
    deleteChild,
    resetPlan,
  }
}
