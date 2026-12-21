import ReadingPage from "@/components/reading/ReadingPage";
import Link from "next/link";

import DraftNotice from "@/components/DraftNotice";

export const metadata = { title: "Terms of use · Undertow" };

export default function TermsPage() {
  return (
    <ReadingPage
      title="Terms of use"
      category="Legal"
      intro={
        <>
          <p>Last updated December 21, 2026</p>
        </>
      }
      notice={<DraftNotice />}
      sections={[
        {
          id: "1-what-undertow-is",
          title: "1. What Undertow is",
          content: (
            <>
              <p>
                Undertow is a personal research tool that you run on your own computer. It collects general financial information about public
                SEC filings and market events and shows statistical research about them. It is free, supports optional local profiles and is not offered as a hosted
                service. By running or using it, you agree to these terms and to the <Link href="/legal/disclaimer">Disclaimer</Link>, which is
                part of them.
              </p>
            </>
          ),
        },
        {
          id: "2-not-advice",
          title: "2. Not advice",
          content: (
            <>
              <p>
                Undertow is not a broker-dealer or a registered investment adviser, and it does not provide personalized advice. Its content is
                general and impersonal. Do not rely on it as the basis for any investment decision.
              </p>
            </>
          ),
        },
        {
          id: "3-acceptable-use",
          title: "3. Acceptable use",
          content: (
            <>
              <ul>
                <li>Keep it local. Don&apos;t expose your copy to the public internet or redistribute its research, data or alerts.</li>
                <li>
                  Respect the data sources: keep the request rate low, set your own contact details in the SEC user agent, and follow each
                  provider&apos;s terms.
                </li>
                <li>Don&apos;t use Undertow to manipulate markets, spread false information or coordinate trading.</li>
              </ul>
            </>
          ),
        },
        {
          id: "4-third-party-data",
          title: "4. Third-party data",
          content: (
            <>
              <p>
                Content comes from third parties (SEC, FINRA, Nasdaq, news publishers) under their own terms. Headlines link to the original
                source; Undertow does not republish full articles. The price history used for research comes from Yahoo Finance for personal use
                only: it is cached on your machine and must not be shared or served to others. Third-party data is provided as-is, and its
                providers make no warranties to you.
              </p>
            </>
          ),
        },
        {
          id: "5-optional-features",
          title: "5. Optional features",
          content: (
            <>
              <p>
                Email delivery, Discord alerts, AI summaries and the Alpaca news feed are all off by default. They turn on only when you add your
                own settings to your local configuration, and they then run under the terms of the service you connect.
              </p>
            </>
          ),
        },
        {
          id: "6-no-warranty-limitation-of-liability",
          title: "6. No warranty; limitation of liability",
          content: (
            <>
              <p>
                Undertow is provided &quot;as is&quot;, without warranties of accuracy, timeliness, availability or fitness for a purpose. Alerts can be
                late, missing or wrong. To the maximum extent the law allows, its authors are not liable for any trading losses or for indirect,
                incidental or consequential damages arising from your use of it.
              </p>
            </>
          ),
        },
        {
          id: "7-changes",
          title: "7. Changes",
          content: (
            <>
              <p>These terms may change with new versions of Undertow. The date at the top shows the latest update.</p>
            </>
          ),
        },
        {
          id: "8-contact",
          title: "8. Contact",
          content: (
            <>
              <p>Questions about these terms: use the contact details on the project repository.</p>
            </>
          ),
        },
      ]}
    />
  );
}
