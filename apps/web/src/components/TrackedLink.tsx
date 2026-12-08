"use client";

import { trackEvent, type AnalyticsEvent } from "@/lib/analytics";

type Props = React.ComponentPropsWithoutRef<"a"> & {
  event: AnalyticsEvent;
  eventParams?: Record<string, string | number | boolean | undefined>;
};

/** クリックで GA4 のイベントを送る <a>。サーバーコンポーネントのページから使う。 */
export function TrackedLink({ event, eventParams, onClick, ...rest }: Props) {
  return (
    <a
      {...rest}
      onClick={(e) => {
        trackEvent(event, eventParams);
        onClick?.(e);
      }}
    />
  );
}
