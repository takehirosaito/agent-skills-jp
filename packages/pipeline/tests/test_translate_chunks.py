import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import translate_chunks as t  # noqa: E402

DOC = """---
name: sample
description: A sample skill
---

# Title

Intro paragraph.

## Usage

```bash
# not a heading
echo "## also not a heading"
```

More text.

~~~python
print("```")
~~~

## Notes

- one
- two
"""


class SplitTest(unittest.TestCase):
    def test_join_restores_source(self):
        for limit in (40, 80, 200, 6000):
            chunks = t.split_chunks(DOC, limit=limit, code_passthrough=30)
            self.assertEqual("".join(c.text for c in chunks), DOC, limit)

    def test_frontmatter_is_not_translated(self):
        chunks = t.split_chunks(DOC)
        self.assertFalse(chunks[0].translate)
        self.assertTrue(chunks[0].text.startswith("---\nname: sample"))
        self.assertTrue(chunks[0].text.rstrip().endswith("---"))

    def test_code_block_is_never_split(self):
        chunks = t.split_chunks(DOC, limit=40, code_passthrough=10)
        for c in chunks:
            _, fences = t.count_structure(c.text)
            self.assertEqual(fences % 2, 0, c.text)

    def test_long_code_passes_through_short_code_goes_with_prose(self):
        long_code = "```\n" + "x = 1\n" * 1000 + "```\n"
        doc = "# A\n\ntext\n\n```\nshort\n```\n\n" + long_code + "\n# B\n\nmore\n"
        chunks = t.split_chunks(doc)
        passthrough = [c for c in chunks if not c.translate]
        self.assertEqual(len(passthrough), 1)
        self.assertEqual(passthrough[0].text, long_code)
        self.assertIn("short", chunks[0].text)
        self.assertTrue(chunks[0].translate)

    def test_chunks_respect_limit(self):
        doc = "".join(f"## Section {i}\n\n" + ("word " * 60 + "\n\n") * 3 for i in range(40))
        chunks = t.split_chunks(doc, limit=2000)
        self.assertGreater(len(chunks), 5)
        self.assertTrue(all(len(c.text) <= 2000 for c in chunks))
        self.assertEqual("".join(c.text for c in chunks), doc)
        # 見出しの前で切れている
        self.assertTrue(all(c.text.startswith("## Section") for c in chunks))

    def test_unclosed_fence_stays_one_block(self):
        doc = "# A\n\n```\nnever closed\n# not heading\n"
        chunks = t.split_chunks(doc, limit=10, code_passthrough=5)
        self.assertEqual("".join(c.text for c in chunks), doc)
        self.assertEqual(t.count_structure(doc), (1, 1))

    def test_line_longer_than_limit(self):
        doc = "a" * 500 + "\n"
        chunks = t.split_chunks(doc, limit=120)
        self.assertEqual("".join(c.text for c in chunks), doc)
        self.assertTrue(all(len(c.text) <= 120 for c in chunks))


class CheckTest(unittest.TestCase):
    def test_count_structure_ignores_headings_in_code(self):
        self.assertEqual(t.count_structure(DOC), (3, 4))

    def test_clean_output_keeps_source_whitespace_and_unwraps(self):
        src = "\n## Usage\n\ntext\n\n"
        self.assertEqual(t.clean_output(src, "```markdown\n## 使い方\n\n本文\n```"), "\n## 使い方\n\n本文\n\n")
        self.assertEqual(t.clean_output(src, "## 使い方\n\n本文"), "\n## 使い方\n\n本文\n\n")
        # 原文そのものがコードで始まるときは、囲みを外さない
        code = "```\nls\n```\n"
        self.assertEqual(t.clean_output(code, "```\nls\n```"), code)

    def test_chunk_problem(self):
        src = "## Usage\n\n" + "This is a sentence that should be translated. " * 10 + "\n\n```\nls\n```\n"
        ok = "## 使い方\n\n" + "これは翻訳されるべき文です。" * 10 + "\n\n```\nls\n```\n"
        self.assertIsNone(t.chunk_problem(src, ok))
        self.assertIn("見出し", t.chunk_problem(src, ok.replace("## 使い方", "使い方")))
        self.assertIn("囲み", t.chunk_problem(src, ok.replace("```\nls\n```\n", "```\nls\n")))
        self.assertIn("日本語", t.chunk_problem(src, src))

    def test_drop_added_title(self):
        src = "\nYour goal is to help.\n\n## Structure\n\ntext\n"
        out = "# ガイド\n\n目標は手伝うことです。\n\n## 構成\n\n本文\n"
        self.assertEqual(t.drop_added_title(src, out), "目標は手伝うことです。\n\n## 構成\n\n本文\n")
        # 原文が見出しで始まるとき・見出しの数が合っているときは触らない
        self.assertEqual(t.drop_added_title("# A\n\ntext\n", "# 題\n\n本文\n"), "# 題\n\n本文\n")
        self.assertEqual(t.drop_added_title("text\n\n## A\n", "## 題\n\n本文\n"), "## 題\n\n本文\n")

    def test_mask_and_unmask_code(self):
        src = "## A\n\n```bash\nls\n```\n\n1. step\n\n   ```js\n   x()\n   ```\n\nend\n"
        masked, blocks = t.mask_code(src)
        self.assertEqual(masked, "## A\n\n<<<CODE_BLOCK_1>>>\n\n1. step\n\n<<<CODE_BLOCK_2>>>\n\nend\n")
        self.assertEqual(t.unmask_code(masked, blocks), src)
        # 訳で印が字下げされても、もとの字下げのコードに戻る
        ja = "## あ\n\n<<<CODE_BLOCK_1>>>\n\n1. 手順\n\n   <<<CODE_BLOCK_2>>>\n\n終わり\n"
        self.assertEqual(t.unmask_code(ja, blocks), src.replace("## A", "## あ").replace("1. step", "1. 手順").replace("end", "終わり"))
        # 印が消えた・順番が違う・文の途中に入った → 使わない
        self.assertIsNone(t.unmask_code(ja.replace("<<<CODE_BLOCK_1>>>\n\n", ""), blocks))
        self.assertIsNone(t.unmask_code(ja.replace("CODE_BLOCK_1", "X").replace("CODE_BLOCK_2", "CODE_BLOCK_1").replace("X", "CODE_BLOCK_2"), blocks))
        self.assertIsNone(t.unmask_code(ja.replace("<<<CODE_BLOCK_1>>>", "コードは <<<CODE_BLOCK_1>>> です"), blocks))

    def test_finish_chunk(self):
        src = "## Usage\n\nRun it.\n\n```\nls\n```\n\nDone.\n"
        prepared = t.prepare_chunk(src)
        self.assertEqual(prepared.masked, "## Usage\n\nRun it.\n\n<<<CODE_BLOCK_1>>>\n\nDone.\n")
        out, problem = t.finish_chunk(prepared, "## 使い方\n\n実行します。\n\n<<<CODE_BLOCK_1>>>\n\n完了。")
        self.assertEqual(out, "## 使い方\n\n実行します。\n\n```\nls\n```\n\n完了。\n")
        self.assertIsNone(problem)
        out, problem = t.finish_chunk(prepared, "## 使い方\n\n実行します。\n\n完了。")
        self.assertIsNone(out)
        self.assertIn("印", problem)
        self.assertIsNone(t.prepare_chunk("```\nonly code\n```\n"))

    def test_leading_and_trailing_code_is_not_sent(self):
        src = "```js\nfirst()\n```\n\n## Usage\n\nRun it.\n\n```\nmid\n```\n\nMore.\n\n```\nlast\n```\n"
        prepared = t.prepare_chunk(src)
        self.assertEqual(prepared.head, "```js\nfirst()\n```\n")
        self.assertEqual(prepared.tail, "```\nlast\n```\n")
        self.assertEqual(prepared.masked, "\n## Usage\n\nRun it.\n\n<<<CODE_BLOCK_1>>>\n\nMore.\n\n")
        out, _ = t.finish_chunk(prepared, "## 使い方\n\n実行します。\n\n<<<CODE_BLOCK_1>>>\n\n続き。")
        self.assertEqual(out, src.replace("## Usage", "## 使い方").replace("Run it.", "実行します。").replace("More.", "続き。"))

    def test_restore_code(self):
        src = "## A\n\n```py\n# comment\nx = 1\n```\n\ntext\n"
        ja = "## あ\n\n```py\n# コメント\nx = 1\n```\n\n本文\n"
        self.assertEqual(t.restore_code(src, ja), "## あ\n\n```py\n# comment\nx = 1\n```\n\n本文\n")
        # 囲みの数が違うときは触らない
        self.assertEqual(t.restore_code(src, "## あ\n\n本文\n"), "## あ\n\n本文\n")

    def test_join(self):
        chunks = t.split_chunks(DOC, limit=80, code_passthrough=30)
        outs = [c.text.upper() if c.translate else None for c in chunks]
        joined = t.join_chunks(chunks, outs)
        self.assertIn("name: sample", joined)       # frontmatter はそのまま
        self.assertIn("# TITLE", joined)


class FakeStream:
    def __init__(self, text, stop="end_turn"):
        self._text, self._stop = text, stop

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def get_final_message(self):
        block = type("B", (), {"type": "text", "text": self._text})()
        usage = type("U", (), {"input_tokens": 10, "output_tokens": 20})()
        return type("M", (), {"content": [block], "stop_reason": self._stop, "usage": usage})()


class FakeClient:
    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []
        self.messages = self

    def stream(self, **kw):
        self.calls.append(kw)
        r = self.replies.pop(0)
        return FakeStream(*r) if isinstance(r, tuple) else FakeStream(r)


class TranslateTest(unittest.TestCase):
    def test_retries_until_structure_matches(self):
        src = "## Usage\n\nRun it.\n"
        client = FakeClient(["使い方\n\n実行します。", ("## 使い方", "max_tokens"), "## 使い方\n\n実行します。"])
        usage = {}
        out = t.translate_chunk(client, src, 1, 1, usage)
        self.assertEqual(out, "## 使い方\n\n実行します。\n")
        self.assertEqual(usage["requests"], 3)
        self.assertEqual(client.calls[0]["model"], "claude-haiku-5-5")
        self.assertNotIn("temperature", client.calls[0])

    def test_gives_up(self):
        client = FakeClient(["x", "y", "z"])
        with self.assertRaises(t.TranslationFailed):
            t.translate_chunk(client, "## A\n\ntext\n", 1, 1)

    def test_document_skips_frontmatter_and_uses_cache(self):
        chunks = [c for c in t.split_chunks(DOC) if c.translate]
        self.assertEqual(len(chunks), 1)
        translated = t.prepare_chunk(chunks[0].text).masked.replace("Title", "題").replace("Usage", "使い方").replace("Notes", "メモ")
        client = FakeClient([translated])
        cache = {}
        out = t.translate_document(client, DOC, cache=cache)
        self.assertTrue(out.startswith("---\nname: sample\ndescription: A sample skill\n---\n"))
        self.assertIn("# 題", out)
        self.assertEqual(len(client.calls), 1)
        self.assertNotIn("name: sample", client.calls[0]["messages"][0]["content"])
        # コードは AI に渡さず、訳のあとで元の位置に戻す
        self.assertNotIn("echo", client.calls[0]["messages"][0]["content"])
        self.assertIn('```bash\n# not a heading\necho "## also not a heading"\n```', out)
        self.assertIn('~~~python\nprint("```")\n~~~', out)
        # 2 回目は API を呼ばない
        self.assertEqual(t.translate_document(FakeClient([]), DOC, cache=cache), out)


class BatchTest(unittest.TestCase):
    """08_translate_body.py の、分けて頼む・つなぎ直す部分（API は呼ばない）"""

    @classmethod
    def setUpClass(cls):
        import importlib
        import os
        os.environ.setdefault("ANTHROPIC_API_KEY", "test")
        cls.mod = importlib.import_module("08_translate_body")

    def test_requests_and_assemble(self):
        skills = [{"id": "11111111-1111-1111-1111-111111111111", "content_full": DOC}]
        reqs, plans = self.mod.prepare_batch_requests(skills)
        self.assertEqual(len(reqs), 1)
        r = reqs[0]
        self.assertTrue(r["custom_id"].startswith(skills[0]["id"] + "__"))
        self.assertLessEqual(len(r["custom_id"]), 64)
        self.assertEqual(r["params"]["model"], "claude-haiku-5-5")
        self.assertEqual(r["params"]["thinking"], {"type": "disabled"})
        self.assertNotIn("name: sample", r["params"]["messages"][0]["content"])
        src = [c for c in plans[skills[0]["id"]] if c.translate][0].text
        good = t.prepare_chunk(src).masked.replace("Title", "題").replace("Usage", "使い方").replace("Notes", "メモ")
        self.assertNotIn("echo", r["params"]["messages"][0]["content"])
        out = self.mod.assemble(plans, {r["custom_id"]: good})
        self.assertTrue(out[skills[0]["id"]].startswith("---\nname: sample"))
        self.assertIn("## 使い方", out[skills[0]["id"]])
        self.assertIn('echo "## also not a heading"', out[skills[0]["id"]])
        # 見出しが欠けた訳・返ってこなかった訳は採らない
        self.assertEqual(self.mod.assemble(plans, {r["custom_id"]: good.replace("## 使い方", "使い方")}), {})
        self.assertEqual(self.mod.assemble(plans, {}), {})


if __name__ == "__main__":
    unittest.main()
