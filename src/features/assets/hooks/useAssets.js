// useAssets.js
// 資産管理専用データ（aifp_assets_data / aifp_assets_history）の状態管理と自動保存を担うフック。
// 他機能（家計簿・手取り計算・ライフプラン）の保存キーには一切自動で書き込まない。

import { useState, useEffect, useCallback } from 'react'
import { MODEL_PORTFOLIO_MAP } from '../utils/modelPortfolios'

const DATA_STORAGE_KEY = 'aifp_assets_data'
const HISTORY_STORAGE_KEY = 'aifp_assets_history'

const DEFAULT_DATA = {
  version: 1,
  holdings: [],
  targetMode: 'model', // 'model' | 'custom'
  selectedModelId: 'balanced',
  customTargetRatios: { ...MODEL_PORTFOLIO_MAP.balanced.ratios },
  diagnosis: null,
  updatedAt: null,
}

function loadAssetsData() {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY)
    if (!raw) return DEFAULT_DATA
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return DEFAULT_DATA
    return {
      ...DEFAULT_DATA,
      ...parsed,
      holdings: Array.isArray(parsed.holdings) ? parsed.holdings : [],
      customTargetRatios: parsed.customTargetRatios || { ...MODEL_PORTFOLIO_MAP.balanced.ratios },
    }
  } catch (e) {
    console.error('資産管理データの読み込みに失敗しました:', e)
    return DEFAULT_DATA
  }
}

function loadAssetsHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch (e) {
    console.error('資産推移履歴の読み込みに失敗しました:', e)
    return []
  }
}

export function useAssets() {
  const [data, setData] = useState(() => loadAssetsData())
  const [history, setHistory] = useState(() => loadAssetsHistory())

  useEffect(() => {
    try {
      localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data))
    } catch (e) {
      console.error('資産管理データの保存に失敗しました:', e)
    }
  }, [data])

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
    } catch (e) {
      console.error('資産推移履歴の保存に失敗しました:', e)
    }
  }, [history])

  const addHolding = useCallback((item) => {
    const newItem = {
      id: `holding_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      assetClassId: item.assetClassId || 'cash',
      accountType: item.accountType || (item.assetClassId === 'cash' ? 'bank' : 'nisa'),
      name: (item.name || '').trim(),
      amount: Math.max(0, Math.round(Number(item.amount) || 0)),
      excludeFromRebalance: Boolean(item.excludeFromRebalance),
      symbol: (item.symbol || '').trim(),
      memo: (item.memo || '').trim(),
    }
    setData((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      holdings: [...prev.holdings, newItem],
    }))
  }, [])

  const updateHolding = useCallback((id, patch) => {
    setData((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      holdings: prev.holdings.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }))
  }, [])

  const deleteHolding = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      holdings: prev.holdings.filter((h) => h.id !== id),
    }))
  }, [])

  const replaceHoldings = useCallback((nextHoldings) => {
    setData((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      holdings: nextHoldings,
    }))
  }, [])

  const selectModel = useCallback((modelId) => {
    if (!MODEL_PORTFOLIO_MAP[modelId]) return
    setData((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      targetMode: 'model',
      selectedModelId: modelId,
    }))
  }, [])

  const saveCustomRatios = useCallback((ratios) => {
    setData((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      targetMode: 'custom',
      customTargetRatios: { ...ratios },
    }))
  }, [])

  const saveDiagnosis = useCallback((diagnosisResult) => {
    setData((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      diagnosis: diagnosisResult,
      targetMode: 'model',
      selectedModelId: diagnosisResult.modelId,
    }))
  }, [])

  const addSnapshot = useCallback((snapshot) => {
    const record = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: snapshot.date || new Date().toISOString().slice(0, 10),
      totalAssets: Math.round(Number(snapshot.totalAssets) || 0),
      cashTotal: Math.round(Number(snapshot.cashTotal) || 0),
      investmentTotal: Math.round(Number(snapshot.investmentTotal) || 0),
      byGroup: snapshot.byGroup || {},
      memo: (snapshot.memo || '').trim(),
    }
    setHistory((prev) =>
      [...prev, record].sort((a, b) => a.date.localeCompare(b.date))
    )
  }, [])

  const deleteSnapshot = useCallback((id) => {
    setHistory((prev) => prev.filter((s) => s.id !== id))
  }, [])

  const resetAll = useCallback(() => {
    setData(DEFAULT_DATA)
    setHistory([])
  }, [])

  const activeTargetRatios =
    data.targetMode === 'custom'
      ? data.customTargetRatios
      : (MODEL_PORTFOLIO_MAP[data.selectedModelId] || MODEL_PORTFOLIO_MAP.balanced).ratios

  return {
    data,
    history,
    activeTargetRatios,
    addHolding,
    updateHolding,
    deleteHolding,
    replaceHoldings,
    selectModel,
    saveCustomRatios,
    saveDiagnosis,
    addSnapshot,
    deleteSnapshot,
    resetAll,
  }
}
