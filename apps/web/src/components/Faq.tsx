// よくある質問。画面に出す文と、構造化データ（FAQPage）に入れる文を同じものにする。
import type { ReactNode } from "react";
import { JsonLd } from "@/components/JsonLd";

export type FaqItem = {
  q: string;
  /** 答え（文字だけ。構造化データにもこの文を入れる） */
  a: string;
  /** 答えの下に足すリンクなど（画面にだけ出す） */
  more?: ReactNode;
};

export function Faq({
  items,
  heading = "よくある質問",
  id = "faq",
}: {
  items: FaqItem[];
  heading?: string;
  id?: string;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((it) => ({
      "@type": "Question",
      name: it.q,
      acceptedAnswer: { "@type": "Answer", text: it.a },
    })),
  };
  return (
    <section id={id} className="scroll-mt-24">
      <JsonLd data={jsonLd} />
      <h2 className="text-2xl font-bold mb-4">{heading}</h2>
      <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {items.map((it) => (
          <div key={it.q} className="p-5">
            <dt className="font-bold text-slate-900">{it.q}</dt>
            <dd className="mt-2 text-sm leading-relaxed text-slate-700">
              {it.a}
              {it.more && <span className="mt-2 block">{it.more}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
