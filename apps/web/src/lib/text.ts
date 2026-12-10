// 説明文（description_ja）から、題・要約を機械的に作るヘルパ。
// ここでは AI は使わない。句読点の位置で切るだけ。
// （題が途中で切れるスキルには、別途 AI で作った一言説明 title_ja が索引に入っている。skillPageTitle を参照）

const CREDIT_MARK = "【ALSEL独自スキル】";

/** 独自スキルの description 末尾に付くクレジット文を取り除く */
export function stripCredit(desc: string): string {
  const i = desc.indexOf(CREDIT_MARK);
  return (i >= 0 ? desc.slice(0, i) : desc).trim();
}

/** 改行・連続する空白を1つの空白にまとめる */
export function oneLine(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

const HAS_KANA = /[぀-ヿ]/;

/** ひらがな・カタカナを含むか（日本語の文かどうかの目安） */
export function hasKana(s: string): boolean {
  return HAS_KANA.test(s);
}

const OPENERS = "「『（([【";
const CLOSERS = "」』）)]】";
const ENDERS = "。．！？!?";

/**
 * 文に分ける。句点・感嘆符・疑問符で区切るが、かぎ括弧や丸括弧の中では区切らない
 * （「次のタスクは何？」のような引用の途中で切らないため）。各文は文末の記号を含む。
 */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (OPENERS.includes(ch)) depth++;
    else if (CLOSERS.includes(ch)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && ENDERS.includes(ch)) {
      // 「！？」のように続く文末記号はまとめて1つの文末にする
      while (i + 1 < text.length && ENDERS.includes(text[i + 1])) i++;
      out.push(text.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < text.length) out.push(text.slice(start));
  return out.map((x) => x.trim()).filter(Boolean);
}

/** 最初の一文（文末の句点などは含めない）。句点が無ければ全体。 */
export function firstSentence(desc: string): string {
  const s = oneLine(stripCredit(desc));
  const first = splitSentences(s)[0] ?? "";
  return first.replace(/[。．！？!?]+$/, "").trim();
}

/** 括弧書き（…）(...) を取り除く。入れ子は1段まで。 */
function stripParens(s: string): string {
  return s
    .replace(/（[^（）]*）/g, "")
    .replace(/\([^()]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * title に足す「日本語の一言説明」を、description の最初の一文から機械的に作る。
 *
 * 1. 最初の一文を取る（句点・感嘆符・疑問符まで）。
 * 2. 括弧書きを取り除く。末尾が「スキルです」なら「スキル」に縮める。
 * 3. keepWhole 字以内なら一文をそのまま使う（途中で切らない）。
 * 4. それより長ければ、max 字以内で最後の読点「、」の手前まで取り、「…」を付ける。
 *    読点が無い・切った部分にかなが無い（英単語の列だけ）ときは、max 字で切って「…」を付ける。
 *
 * 日本語になっていない説明文（かなを含まない）からは作らない（null を返す）。
 * 途中で切ったものには必ず「…」が付く。
 */
export function taglineFromDescription(
  desc: string | null | undefined,
  max = 30,
  keepWhole = 38,
): string | null {
  if (!desc) return null;
  const sentence = firstSentence(desc);
  if (!sentence || !hasKana(sentence)) return null;
  const noParens = stripParens(sentence);
  let s = hasKana(noParens) ? noParens : sentence;
  s = s.replace(/スキルです$/, "スキル");
  if (s.length <= keepWhole) return s;

  const head = s.slice(0, max);
  const MIN = 8; // これより短い切れ端は一言説明として弱いので使わない
  const comma = Math.max(head.lastIndexOf("、"), head.lastIndexOf("，"));
  if (comma >= MIN && hasKana(s.slice(0, comma))) return `${s.slice(0, comma)}…`;
  const cut = s.slice(0, max - 1);
  if (!hasKana(cut)) return null;
  return `${cut}…`;
}

/**
 * 文の途中で切れないように、句点の位置で max 字以内に収める。
 *
 * - 文（。！？で終わるまとまり）を前から順に足し、max 字を超える手前で止める。
 * - 最初の一文だけで max 字を超えるときは、max 字以内で最後の読点「、」の手前まで取って「…」を付ける。
 *   読点も無ければ max 字で切って「…」を付ける。
 */
export function clipAtSentence(text: string, max: number): string {
  const s = oneLine(stripCredit(text));
  if (s.length <= max) return s;

  const sentences = splitSentences(s);
  let out = "";
  for (const sentence of sentences) {
    if ((out + sentence).length > max) break;
    out += sentence;
  }
  if (out) return out.trim();

  const head = s.slice(0, max);
  const comma = Math.max(head.lastIndexOf("、"), head.lastIndexOf("，"));
  if (comma >= Math.floor(max / 3)) return `${s.slice(0, comma)}…`;
  return `${s.slice(0, max - 1)}…`;
}

/**
 * スキルページの <title> に入れる文字列（サイト名の接尾辞は layout が付ける）。
 * 英語のスキル名に、日本語の一言説明を足す。スキル名がすでに日本語の題になっているものはそのまま。
 * 一言説明は、title_ja があればそれ、無ければ説明文の最初の一文から機械的に作ったもの。
 */
export function skillPageTitle(
  name: string,
  descriptionJa: string | null | undefined,
  titleJa?: string | null,
): string {
  if (hasKana(name)) return name;
  // title_ja（機械的な題が途中で切れるスキルにだけ、AI で作ってある一言説明）があればそれを使う
  const given = oneLine(titleJa ?? "");
  if (given && hasKana(given) && given.length <= 60) return `${name}｜${given}`;
  const tagline = taglineFromDescription(descriptionJa);
  if (!tagline) return name;
  return `${name}｜${tagline}`;
}

/** meta description / og:description。想定ツールの前置き＋説明文を、句点の位置で 120 字以内に。 */
export function skillMetaDescription(
  prefix: string,
  description: string | null | undefined,
  fallback: string,
  max = 120,
): string {
  const body = oneLine(stripCredit(description ?? ""));
  if (!body) return clipAtSentence(`${prefix}${fallback}`, max);
  const room = max - prefix.length;
  return `${prefix}${clipAtSentence(body, room)}`;
}

/**
 * 一覧のカードに出す「日本語の見出し」と、その下に出す説明文。
 * スキル名は英語のものが多いので、何をするスキルかが一目で分かる日本語の一行を先に出す。
 *
 * - 見出し: title_ja（AI で作ってある一言説明）があればそれ。無ければ説明文の最初の一文
 *   （長ければ読点の位置で切る）。日本語になっていない説明文からは作らない（null）。
 * - 説明: 見出しが説明文の最初の一文をそのまま使ったものなら、2文目から後ろ（同じ文を2回出さない）。
 *   それ以外は説明文の全体。
 */
export function skillHeadline(skill: {
  name: string;
  description_ja?: string | null;
  description_original?: string | null;
  title_ja?: string | null;
}): { headline: string | null; body: string } {
  const desc = oneLine(stripCredit(skill.description_ja || skill.description_original || ""));
  const given = oneLine(skill.title_ja ?? "");
  if (given && hasKana(given) && given.length <= 60) {
    return { headline: given, body: desc };
  }
  const tagline = taglineFromDescription(skill.description_ja, 44, 52);
  if (!tagline) return { headline: null, body: desc };
  // 途中で切った見出しは、すぐ下の説明と同じ書き出しになるので出さない（説明を3行出す）
  if (tagline.endsWith("…")) return { headline: null, body: desc };
  // 最初の一文をそのまま見出しにしたとき: 残りの文を説明に回す
  const sentences = splitSentences(desc);
  const rest = sentences.slice(1).join("");
  return { headline: tagline, body: rest };
}
