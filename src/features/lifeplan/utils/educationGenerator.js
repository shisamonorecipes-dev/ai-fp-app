// educationGenerator.js
// 子どもの生年と進路設定から、子どもごと・教育段階ごとの個別イベントを自動生成する。
// 公的統計の改定にあわせて定期アップデートしやすいよう、基準データと出典・調査年度を定数で管理する。

export const EDUCATION_DATA_META = {
  lastReviewed: '2026年12月',
  schoolSource: {
    name: '文部科学省「令和5年度 子供の学習費調査」',
    scope:
      '学校教育費（授業料・修学旅行費・通学費・学用品等）＋学校給食費＋学校外活動費（学習塾・家庭教師・習い事等）の年間総額を千円単位で丸めた目安値です。',
  },
  universitySource: {
    name: '文部科学省「私立大学等の初年度学生納付金平均額」・国立大学標準額・日本政策金融公庫「教育費負担の実態調査」',
    scope:
      '授業料・入学金（4年平均）・施設設備費に加えて、受験費用・教科書・通学費などの在学諸費用も含めた安全側（やや広め）の年間目安値です。納付金のみで試算したい場合はイベント編集画面から金額を変更できます。',
  },
}

export const EDUCATION_STAGES = [
  {
    key: 'kindergarten',
    label: '幼稚園・保育園',
    childStartAge: 3,
    childEndAge: 5,
    costs: {
      public: 185000, // 令和5年度調査：184,646円
      private: 347000, // 令和5年度調査：347,338円
      none: 0,
    },
  },
  {
    key: 'elementary',
    label: '小学校',
    childStartAge: 6,
    childEndAge: 11,
    costs: {
      public: 367000, // 令和5年度調査：366,599円
      private: 1742000, // 令和5年度調査：1,741,516円
      none: 0,
    },
  },
  {
    key: 'junior_high',
    label: '中学校',
    childStartAge: 12,
    childEndAge: 14,
    costs: {
      public: 542000, // 令和5年度調査：542,450円
      private: 1560000, // 令和5年度調査：1,560,359円
      none: 0,
    },
  },
  {
    key: 'high_school',
    label: '高校',
    childStartAge: 15,
    childEndAge: 17,
    costs: {
      public: 597000, // 令和5年度調査：596,954円
      private: 1179000, // 令和5年度調査：1,179,261円
      none: 0,
    },
  },
  {
    key: 'university',
    label: '大学',
    childStartAge: 18,
    childEndAge: 21,
    costs: {
      public: 1100000, // 国公立（納付金年平均約61万＋受験・教材・通学等含む安全側目安）
      private: 1500000, // 私立文系（納付金年平均約105万＋在学諸費用含む安全側目安）
      private_sci: 1800000, // 私立理系（納付金年平均約138万＋在学諸費用含む安全側目安）
      none: 0,
    },
  },
]

export const EDUCATION_COURSES = [
  {
    id: 'public',
    label: '公立中心（大学は国公立）',
    stageTypes: {
      kindergarten: 'public',
      elementary: 'public',
      junior_high: 'public',
      high_school: 'public',
      university: 'public',
    },
  },
  {
    id: 'mixed',
    label: '高校・大学から私立',
    stageTypes: {
      kindergarten: 'public',
      elementary: 'public',
      junior_high: 'public',
      high_school: 'private',
      university: 'private',
    },
  },
  {
    id: 'private',
    label: 'すべて私立（大学は私立文系）',
    stageTypes: {
      kindergarten: 'private',
      elementary: 'private',
      junior_high: 'private',
      high_school: 'private',
      university: 'private',
    },
  },
  {
    id: 'private_sci',
    label: '高校から私立・大学は私立理系',
    stageTypes: {
      kindergarten: 'public',
      elementary: 'public',
      junior_high: 'public',
      high_school: 'private',
      university: 'private_sci',
    },
  },
]

const STAGE_TYPE_LABEL = {
  public: '公立',
  private: '私立',
  private_sci: '私立理系',
  none: 'なし',
}

/**
 * 1人の子どもに対して、教育費イベントと児童手当イベントを個別生成する
 * @param {object} child { id, name, birthYear, course, customStageTypes? }
 * @param {number} parentCurrentAge 親の現在年齢
 * @param {number} baseYear 基準西暦（例: 2026）
 * @param {boolean} includeAllowance 児童手当も自動生成するか
 */
export function generateChildEvents(child, parentCurrentAge, baseYear, includeAllowance = true) {
  const courseObj =
    EDUCATION_COURSES.find((c) => c.id === child.course) || EDUCATION_COURSES[0]
  const stageTypes = child.customStageTypes || courseObj.stageTypes

  const childCurrentAge = baseYear - child.birthYear
  const ageDiff = parentCurrentAge - childCurrentAge
  const events = []

  for (const stage of EDUCATION_STAGES) {
    const typeKey = stageTypes[stage.key] || 'public'
    const annualAmount = stage.costs[typeKey] ?? 0
    if (annualAmount <= 0) continue

    const rawStartParentAge = ageDiff + stage.childStartAge
    const rawEndParentAge = ageDiff + stage.childEndAge

    if (rawEndParentAge < parentCurrentAge) continue

    const startAge = Math.max(parentCurrentAge, rawStartParentAge)
    const endAge = Math.min(100, rawEndParentAge)
    if (startAge > endAge) continue

    const typeLabel =
      stage.key === 'university' && typeKey === 'public'
        ? '国公立'
        : STAGE_TYPE_LABEL[typeKey] || ''

    events.push({
      id: `edu_${child.id}_${stage.key}`,
      categoryId: 'education',
      name: `${child.name}：${stage.label}（${typeLabel}）`,
      type: 'expense',
      frequency: 'recurring',
      startAge,
      endAge,
      amount: annualAmount,
      inflationLinked: true,
      childId: child.id,
      stageKey: stage.key,
      memo: `子ども${stage.childStartAge}〜${stage.childEndAge}歳の教育費目安（学校費・給食・塾等含む）`,
    })
  }

  // 児童手当（0〜2歳：年18万円、3〜18歳：年12万円）
  if (includeAllowance) {
    const under3Start = Math.max(parentCurrentAge, ageDiff + 0)
    const under3End = Math.min(100, ageDiff + 2)
    if (under3End >= parentCurrentAge && under3Start <= under3End) {
      events.push({
        id: `allow_${child.id}_u3`,
        categoryId: 'family',
        name: `${child.name}：児童手当（0〜2歳）`,
        type: 'income',
        frequency: 'recurring',
        startAge: under3Start,
        endAge: under3End,
        amount: 180000,
        inflationLinked: false,
        childId: child.id,
        stageKey: 'allowance_u3',
        memo: '月1.5万円 × 12か月',
      })
    }

    const age3to18Start = Math.max(parentCurrentAge, ageDiff + 3)
    const age3to18End = Math.min(100, ageDiff + 18)
    if (age3to18End >= parentCurrentAge && age3to18Start <= age3to18End) {
      events.push({
        id: `allow_${child.id}_3to18`,
        categoryId: 'family',
        name: `${child.name}：児童手当（3〜18歳）`,
        type: 'income',
        frequency: 'recurring',
        startAge: age3to18Start,
        endAge: age3to18End,
        amount: 120000,
        inflationLinked: false,
        childId: child.id,
        stageKey: 'allowance_3to18',
        memo: '月1万円 × 12か月',
      })
    }
  }

  return events
}
