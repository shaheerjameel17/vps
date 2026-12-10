// Components / Banner (PLT-82). The usage page, and the examples the stories share.
import { Banner, color, radius, space, type CalloutTone } from "@vps/ui";
import { calloutTones } from "@vps/ui/internal";
import { type CSSProperties, type PropsWithChildren, useState } from "react";
import { stylesheetOf } from "./component-data";
import { UsagePage } from "./component-page";
import { hairline } from "./foundation-page";

const stack: CSSProperties = { display: "grid", gap: space["12"], inlineSize: "100%" };

export const bannerCopy: Record<CalloutTone, string> = {
  info: "Timesheets for November close on Friday.",
  success: "The November invoices have all been sent.",
  warning: "Two projects are over budget this month.",
  danger: "The accounting sync has failed since Monday.",
};

/** The page or panel whose top a banner sits at. */
function Page({ children }: PropsWithChildren) {
  return (
    <div
      style={{
        boxSizing: "border-box",
        inlineSize: "100%",
        overflow: "hidden",
        border: hairline,
        borderRadius: radius.panel,
        background: color.bg.surface,
      }}
    >
      {children}
      <p style={{ margin: 0, padding: space["16"] }}>The page's own content.</p>
    </div>
  );
}

/** Every tone with its action and, where it is allowed, a dismiss. */
function Tones() {
  return (
    <div style={stack}>
      {calloutTones.map((tone) => (
        <Page key={tone}>
          <Banner
            tone={tone}
            action={{ label: "Review", onAction: () => {} }}
            description={bannerCopy[tone]}
            onDismiss={() => {}}
          />
        </Page>
      ))}
    </div>
  );
}

function States() {
  return (
    <div style={stack}>
      <Page>
        <Banner description="Message only." />
      </Page>
      <Page>
        <Banner
          tone="danger"
          description="A danger banner the caller allows to be dismissed."
          isDismissable
          onDismiss={() => {}}
        />
      </Page>
    </div>
  );
}

export function DismissableBanner({
  tone = "info",
  isDismissable,
  onAction,
}: {
  tone?: CalloutTone;
  isDismissable?: boolean;
  onAction?: () => void;
}) {
  const [isShown, setShown] = useState(true);
  return (
    <Page>
      {isShown ? (
        <Banner
          tone={tone}
          isDismissable={isDismissable}
          action={{ label: "Review", onAction: () => onAction?.() }}
          description={bannerCopy[tone]}
          onDismiss={() => setShown(false)}
        />
      ) : null}
    </Page>
  );
}

export function BannerPage() {
  return (
    <UsagePage
      title="Banner"
      summary="A full-width tinted strip at the top of a page or panel, about the whole of it: a message, one action and an optional dismiss."
      links="Linear ENG-006 §6, §8, §13.3 · PLT-82"
      purposeNote="Use a banner for a condition that affects the whole page or panel and lasts until it is fixed or dismissed. For one part of the page use an inline alert."
      purpose={<DismissableBanner tone="warning" />}
      anatomy={[
        ["Fill", "The tone's tint, edge to edge, with a hairline under it."],
        ["Icon", "One per tone."],
        ["Message", "One or two sentences."],
        ["Action", "Optional, and only one."],
        ["Dismiss", "Optional. A danger banner has none unless isDismissable is set."],
      ]}
      variantsNote="Four tones: info, success, warning and danger."
      variants={<Tones />}
      statesNote="The action and the dismiss keep the button's states."
      states={<States />}
      keyboard={[
        ["Tab, Shift + Tab", "Move to the action and the dismiss button."],
        ["Enter, Space", "Press the focused button."],
      ]}
      accessibility={[
        "Each tone has an icon, and a hidden word before the message.",
        "It follows the inline alert's rule: no role when it came with the page, role=status when it appears later, role=alert only for a warning or danger that answers an action.",
        "Dismissing removes the button with focus: move focus somewhere sensible.",
      ]}
      doItems={[
        "Show one banner at a time, the most serious.",
        "Offer the fix as the action.",
      ]}
      dontItems={[
        "Do not use a banner to confirm what someone just did: use a toast.",
        "Do not let a failure that is still happening be dismissed.",
      ]}
      stylesheets={[stylesheetOf("callout"), stylesheetOf("Banner")]}
    />
  );
}
