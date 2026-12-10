// LifePlanHelpModal.jsx
// ライフプランニング表の使い方・計算前提・昇給率/物価上昇率の適用範囲・公的統計の出典と算出方法を
// 分かりやすく説明するヘルプモーダル。

import { EDUCATION_DATA_META, EDUCATION_STAGES } from '../utils/educationGenerator'

const formatManDecimal = (num) => {
  const man = (Number(num) || 0) / 10000
  return Number.isInteger(man) ? `${man}万円` : `${man.toFixed(1)}万円`
}

export default function LifePlanHelpModal({ isOpen, onClose }) {
  if (!isOpen) return null

  return (
    <div className="lp-modal-backdrop" onClick={onClose}>
      <div className="lp-modal lp-help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lp-modal-header">
          <h3>📖 ライフプランニング表の使い方・計算の前提</h3>
          <button type="button" className="lp-modal-close" onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>

        <div className="lp-modal-body lp-help-body">
          {/* 1. 基本の使い方 */}
          <section className="lp-help-section">
            <h4>1. 基本の使い方（たたき台作成 → 自由に調整）</h4>
            <p>
              初回は1画面1問の<strong>アンケート（約10問）</strong>に答えるだけで、100歳までの資産推移のたたき台（60点のベース）を自動作成します。
            </p>
            <p>
              作成後のダッシュボードでは、<strong>基本条件のスライダー調整</strong>（上限を超える額や細かい数値は枠内に手入力可）や、<strong>「＋ お子さまを追加」「＋ イベントを追加」</strong>から車・旅行・リフォーム・保険金・転職などを自由に追加・編集して、ご自身のライフプラン（100点）に仕上げられます。
            </p>
          </section>

          {/* 2. データ連携と自動保存 */}
          <section className="lp-help-section">
            <h4>2. 家計簿・手取り計算との連携と自動保存</h4>
            <ul>
              <li>
                <strong>読み取り専用の自動連携：</strong>
                家計簿（直近3/6/12か月の生活費平均）や手取り計算（働き方・手取り目安・保存済み比較シナリオ）のデータを初期値として提案します。元の家計簿・手取り計算のデータは一切書き換えません。
              </li>
              <li>
                <strong>自動保存：</strong>
                入力した条件・イベント・保存したカスタム候補は自動的にブラウザに保存され、ページを切り替えたりブラウザを閉じたりしても続きから再開できます。
              </li>
            </ul>
          </section>

          {/* 3. 2口座モデルと収入シナリオ */}
          <section className="lp-help-section">
            <h4>3. 現金・投資の2口座モデルと「収入シナリオ」</h4>
            <ul>
              <li>
                <strong>2口座での資産計算：</strong>
                「現金・預貯金（初期値0%、詳細条件から年0.0〜2.0%で設定可）」と「投資資産（設定した利回り%）」を分けて計算します。現役中は設定した「毎月の積立投資額」を現金から投資へ移し、大きな出費や老後で現金が不足する年（または詳細条件で設定した「現金の最低キープ額」を下回る年）は<strong>投資資産から自動的に必要分を取り崩して補填</strong>します。
              </li>
              <li>
                <strong>口座振替イベント（投資 ⇄ 現金）：</strong>
                イベント追加で種類に<strong>「口座振替（⇄）」</strong>を選ぶと、総資産の合計は変えずに「◯歳で投資資産の一部を売却して現金へ移す（出口戦略・リスク低減）」や「まとまった現金をスポット投資する」といった資金移動も自由に組み込めます。
              </li>
              <li>
                <strong>収入シナリオ（ざっくり下振れテスト）：</strong>
                グラフ上部の <code>90%〜50%</code> ボタンで、元データを変えずに「もし現役手取りが落ち続けたら資金ショートするか？」を確認できます。特定の数年間だけの収入減は、イベント追加の「仕事・キャリア」からピンポイントで登録できます。
              </li>
            </ul>
          </section>

          {/* 4. 現在価値ベースと昇給率 */}
          <section className="lp-help-section">
            <h4>4. 現在価値ベース（初期値0%）と「昇給率」の影響範囲</h4>
            <p>
              初期状態では、今の金銭感覚のまま直感的に比較できるよう、<strong>昇給率 0%・物価上昇率 0%（現在の貨幣価値ベース）</strong>で計算しています。
            </p>
            <div className="lp-help-box">
              <div className="lp-help-box-title">📈 昇給率（年 0%〜3%）を設定した場合</div>
              <ul>
                <li>
                  <strong>影響を受ける項目（連動）：</strong>
                  本人および配偶者の<strong>現役時の基本手取り収入</strong>（途中で「転職・独立」イベントで手取りを切り替えた場合は、切り替え後の手取りに対して再適用）
                </li>
                <li>
                  <strong>影響を受けない項目（固定）：</strong>
                  公的年金・個人年金・退職金・iDeCo受取・副業収入・児童手当・出産育児一時金・住宅ローン控除・満期保険金・相続などの収入イベント
                </li>
              </ul>
            </div>
          </section>

          {/* 5. 物価上昇率の影響範囲 */}
          <section className="lp-help-section">
            <h4>5. 「物価上昇率（-1%〜+3%・反映期間）」の影響範囲</h4>
            <p>
              物価上昇率はインフレ（プラス）だけでなく、デフレ（マイナス）も設定できます。また、金融政策などの期間を踏まえ<strong>反映期間（今後10年／今後20年／全期間）</strong>を選べ、期間経過後はその水準で横ばいになります。
            </p>
            <div className="lp-help-box">
              <div className="lp-help-box-title">🏷️ 物価上昇率を設定した場合の適用範囲</div>
              <ul>
                <li>
                  <strong>影響を受ける項目（物価連動 ON）：</strong>
                  毎月の基本生活費、教育費、子どもの養育費、親・自分の介護費、結婚・出産費用、家賃・リフォーム・引越し、車の購入・維持費、旅行・趣味・ペット、大型家電・冠婚葬祭など
                </li>
                <li>
                  <strong>影響を受けない項目（固定・OFF）：</strong>
                  住宅ローン返済、生命保険・医療保険の保険料、固定資産税、公的年金・退職金、児童手当・出産育児一時金・住宅ローン控除・満期保険金など、契約や制度で金額が決まる項目
                </li>
              </ul>
              <p className="lp-help-small">
                ※各ライフイベントは編集画面の「物価上昇率に連動させる」チェックで個別にON/OFFを切り替えられます。
              </p>
            </div>
          </section>

          {/* 6. 教育費・年金の出典と算出方法 */}
          <section className="lp-help-section">
            <h4>6. 教育費・年金など初期目安の出典と算出方法</h4>
            <p className="lp-help-small" style={{ marginBottom: '8px' }}>
              基準データ確認時期：{EDUCATION_DATA_META.lastReviewed}（公的統計の改定にあわせて順次更新予定）
            </p>

            <div className="lp-help-box">
              <div className="lp-help-box-title">🎓 幼稚園〜高校の教育費（1人あたり年額目安）</div>
              <p className="lp-help-small">
                <strong>出典：</strong>
                {EDUCATION_DATA_META.schoolSource.name}
                <br />
                <strong>算出方法：</strong>
                {EDUCATION_DATA_META.schoolSource.scope}
              </p>
              <table className="lp-help-table">
                <thead>
                  <tr>
                    <th>段階</th>
                    <th>公立（年額）</th>
                    <th>私立（年額）</th>
                  </tr>
                </thead>
                <tbody>
                  {EDUCATION_STAGES.filter((s) => s.key !== 'university').map((s) => (
                    <tr key={s.key}>
                      <td>{s.label}</td>
                      <td>約 {formatManDecimal(s.costs.public)}</td>
                      <td>約 {formatManDecimal(s.costs.private)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lp-help-box" style={{ marginTop: '10px' }}>
              <div className="lp-help-box-title">🏫 大学の教育費（1人あたり年額目安・4年間）</div>
              <p className="lp-help-small">
                <strong>出典：</strong>
                {EDUCATION_DATA_META.universitySource.name}
                <br />
                <strong>算出方法：</strong>
                {EDUCATION_DATA_META.universitySource.scope}
              </p>
              <ul className="lp-help-compact-list">
                <li>国公立：約 110万円 / 年（授業料・入学金の4年平均 約61万円＋在学諸費用含む）</li>
                <li>私立文系：約 150万円 / 年（納付金の4年平均 約105万円＋在学諸費用含む）</li>
                <li>私立理系：約 180万円 / 年（納付金の4年平均 約138万円＋在学諸費用含む）</li>
              </ul>
            </div>

            <p className="lp-help-small" style={{ marginTop: '10px' }}>
              ※公的年金（会社員 年180万円／個人事業主 年80万円）および退職金（会社員 1,500万円）は一般的な概算目安です。実際の見込額は「ねんきん定期便」や勤務先の規程をご確認のうえ、基本条件の「⚙️ 詳細条件」から上書きしてください。
            </p>
          </section>

          <div className="lp-modal-footer">
            <button type="button" className="lp-btn-primary" onClick={onClose} style={{ width: '100%' }}>
              確認して閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
