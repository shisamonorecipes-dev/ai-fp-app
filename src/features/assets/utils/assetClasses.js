// assetClasses.js
// 資産管理（アセットアロケーション）機能で使用する10資産クラス・5比較グループ・5口座区分、
// および一般的な長期市場統計に基づく期待リターン・リスク（標準偏差）の目安定数。
// ※個別銘柄の推奨ではなく、資産クラス単位の一般論シミュレーション用データです。

export const ASSET_STATS_META = {
  lastReviewed: '2026年12月',
  sourceName:
    'GPIF（年金積立金管理運用独立行政法人）基本ポートフォリオの前提数値および長期市場データの一般的目安',
  disclaimer:
    '期待リターン・リスク（標準偏差）は過去の長期データや公的機関の公表値等を参考にした一般的な目安であり、将来の運用成果を保証するものではありません。また、本機能は特定銘柄の売買を推奨する投資助言ではありません。',
}

export const ASSET_GROUPS = [
  { id: 'safe', label: '現金・安全資産', shortLabel: '安全資産', icon: '🏦', color: '#4FC3F7' },
  { id: 'jp_stock', label: '日本株式', shortLabel: '日本株', icon: '🇯🇵', color: '#FF8A65' },
  {
    id: 'foreign_stock',
    label: '外国株式（全世界含む）',
    shortLabel: '外国株',
    icon: '🌎',
    color: '#05D58B',
  },
  { id: 'foreign_bond', label: '外国債券', shortLabel: '外国債', icon: '🏛️', color: '#9575CD' },
  {
    id: 'alt',
    label: 'オルタナティブ（REIT・金等）',
    shortLabel: 'オルタナ',
    icon: '✨',
    color: '#FFB74D',
  },
]

export const ASSET_GROUP_MAP = Object.fromEntries(ASSET_GROUPS.map((g) => [g.id, g]))

export const ASSET_CLASSES = [
  {
    id: 'cash',
    label: '現金・預貯金',
    shortLabel: '現金',
    icon: '💴',
    color: '#4FC3F7',
    riskBucket: 'safe',
    groupId: 'safe',
    expectedReturn: 0.2,
    volatility: 0.5,
    description: '普通預金・定期預金・MRFなど元本変動のない流動性資産',
  },
  {
    id: 'jp_bond',
    label: '国内債券（国債等）',
    shortLabel: '国内債券',
    icon: '📜',
    color: '#80DEEA',
    riskBucket: 'safe',
    groupId: 'safe',
    expectedReturn: 0.7,
    volatility: 2.5,
    description: '個人向け国債や国内債券ファンドなど比較的値動きの小さい円建て債券',
  },
  {
    id: 'jp_stock',
    label: '日本株式',
    shortLabel: '日本株',
    icon: '🇯🇵',
    color: '#FF8A65',
    riskBucket: 'risk',
    groupId: 'jp_stock',
    expectedReturn: 5.6,
    volatility: 23.0,
    description: '国内個別株、TOPIX・日経平均連動のインデックスファンドやETF等',
  },
  {
    id: 'global_stock',
    label: '全世界株式（オルカン等）',
    shortLabel: '全世界株',
    icon: '🌐',
    color: '#05D58B',
    riskBucket: 'risk',
    groupId: 'foreign_stock',
    expectedReturn: 6.5,
    volatility: 20.0,
    description: '日本を含む全世界の株式市場へ広く分散投資するファンド・ETF等',
  },
  {
    id: 'dev_stock',
    label: '米国・先進国株式',
    shortLabel: '先進国株',
    icon: '🇺🇸',
    color: '#26A69A',
    riskBucket: 'risk',
    groupId: 'foreign_stock',
    expectedReturn: 7.0,
    volatility: 22.0,
    description: '米国株（S&P500等）や欧州など先進国株式のファンド・ETF・個別株',
  },
  {
    id: 'em_stock',
    label: '新興国株式',
    shortLabel: '新興国株',
    icon: '🌏',
    color: '#66BB6A',
    riskBucket: 'risk',
    groupId: 'foreign_stock',
    expectedReturn: 7.5,
    volatility: 27.0,
    description: 'インド・台湾・中国・ブラジルなど新興国株式のファンド・ETF等',
  },
  {
    id: 'foreign_bond',
    label: '外国債券',
    shortLabel: '外国債券',
    icon: '🏛️',
    color: '#9575CD',
    riskBucket: 'risk',
    groupId: 'foreign_bond',
    expectedReturn: 2.6,
    volatility: 12.0,
    description: '米国債など海外の国債・社債および外国債券ファンド（為替変動あり）',
  },
  {
    id: 'reit',
    label: 'REIT・不動産',
    shortLabel: 'REIT',
    icon: '🏢',
    color: '#FFB74D',
    riskBucket: 'risk',
    groupId: 'alt',
    expectedReturn: 4.5,
    volatility: 18.0,
    description: 'J-REIT・海外REITや不動産関連の投資商品',
  },
  {
    id: 'commodity',
    label: '金・コモディティ',
    shortLabel: '金・コモ',
    icon: '🪙',
    color: '#FFD54F',
    riskBucket: 'risk',
    groupId: 'alt',
    expectedReturn: 3.5,
    volatility: 16.0,
    description: 'ゴールド（金）ETF・純金積立やエネルギー・穀物などのコモディティ',
  },
  {
    id: 'crypto_other',
    label: '暗号資産・その他',
    shortLabel: '暗号資産等',
    icon: '⚡',
    color: '#F06292',
    riskBucket: 'risk',
    groupId: 'alt',
    expectedReturn: 8.0,
    volatility: 55.0,
    description: 'ビットコイン等の暗号資産や外貨預金などその他の値動きのある資産',
  },
]

export const ASSET_CLASS_MAP = Object.fromEntries(ASSET_CLASSES.map((c) => [c.id, c]))

export const ACCOUNT_TYPES = [
  { id: 'nisa', label: 'NISA（つみたて・成長）', shortLabel: 'NISA', icon: '🌱', color: '#05D58B' },
  { id: 'ideco', label: 'iDeCo・企業型DC', shortLabel: 'iDeCo/DC', icon: '🛡️', color: '#9575CD' },
  { id: 'taxable', label: '特定・一般口座', shortLabel: '特定口座', icon: '📈', color: '#FFB74D' },
  { id: 'bank', label: '銀行預金・現金', shortLabel: '銀行・現金', icon: '🏦', color: '#4FC3F7' },
  { id: 'other', label: 'その他', shortLabel: 'その他', icon: '📦', color: '#90A4AE' },
]

export const ACCOUNT_TYPE_MAP = Object.fromEntries(ACCOUNT_TYPES.map((a) => [a.id, a]))
