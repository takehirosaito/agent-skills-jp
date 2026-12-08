import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import short_title as st  # noqa: E402


class NeedsTest(unittest.TestCase):
    def test_short_first_sentence_is_kept(self):
        self.assertFalse(st.needs_short_title("pdf", "PDFのテキストと表を抽出します。ほかにも結合や分割ができます。"))

    def test_long_first_sentence_needs_title(self):
        desc = "このスキルは、ユーザーがWord文書を作成、読み込み、編集、または操作したいときに、変更履歴やコメントを保ったまま処理するために使用します。"
        self.assertTrue(st.needs_short_title("docx", desc))

    def test_parens_are_ignored_for_length(self):
        desc = "楽天RMSの日次パトロール（店舗トップ・商品ページ・RPP・在庫・イベント設定・レビュー・問い合わせ・違反点数）の異常検知設計。"
        self.assertFalse(st.needs_short_title("rakuten-rms-daily-patrol", desc))

    def test_question_mark_inside_quotes_does_not_split(self):
        desc = "「次のタスクは何？」と聞かれたときに、優先順位の高いタスクを一覧から選んで提示するための手順をまとめたスキルです。補足。"
        self.assertTrue(st.needs_short_title("next-task", desc))

    def test_not_japanese_or_japanese_name(self):
        self.assertFalse(st.needs_short_title("x", "A very long English description " * 5))
        self.assertFalse(st.needs_short_title("議事録メーカー", "あ" * 80 + "。"))
        self.assertFalse(st.needs_short_title("x", None))

    def test_credit_is_stripped(self):
        desc = "短い説明です。\n\n【ALSEL独自スキル】株式会社ALSEL が作成したオリジナルスキルです。"
        self.assertFalse(st.needs_short_title("x", desc))
        self.assertNotIn("ALSEL", st.build_prompt([{"id": "1", "name": "x", "description_ja": desc}]).split("説明文: ")[1])


class ReplyTest(unittest.TestCase):
    ITEMS = [{"id": "a", "name": "docx"}, {"id": "b", "name": "pdf"}, {"id": "c", "name": "xlsx"}]

    def test_parse(self):
        reply = "1\tWord文書の作成・編集と変更履歴の処理\n2. PDFからテキストと表を抽出する\n3\t短い\n4\t範囲外の番号は捨てる対象です\n前置き"
        self.assertEqual(st.parse_reply(reply, self.ITEMS), {
            "a": "Word文書の作成・編集と変更履歴の処理",
            "b": "PDFからテキストと表を抽出する",
        })

    def test_problem(self):
        self.assertIsNone(st.title_problem("PDFからテキストと表を抽出する"))
        self.assertIsNotNone(st.title_problem("あ" * 31))
        # 半角は 0.5 字と数える（38 字だが全角換算で 26.5）
        self.assertIsNone(st.title_problem("Claude APIとAnthropic SDKアプリの構築・デバッグ・移行"))
        self.assertEqual(st.width("APIを使う"), 4.5)
        self.assertIsNotNone(st.title_problem("PDF extraction and merge"))
        self.assertIsNotNone(st.title_problem("PDFからテキストを抽出する…"))
        self.assertIsNotNone(st.title_problem("PDFからテキストを抽出するスキル"))


if __name__ == "__main__":
    unittest.main()
