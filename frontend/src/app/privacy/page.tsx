import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Privacy Policy - CoachConnect",
};

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Privacy Policy</h1>
        <p className="mt-2 text-sm text-gray-500">Last updated: March 1, 2026</p>
        <div className="mt-8 space-y-8 text-gray-600 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-gray-900">1. Information We Collect</h2>
            <p className="mt-3">
              We collect information you provide directly, such as your name, email
              address, phone number, location, and payment information. For coaches,
              we also collect professional credentials, scheduling data, and
              background check results. We automatically collect usage data including
              IP addresses, browser type, and pages visited.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">2. How We Use Your Information</h2>
            <p className="mt-3">
              We use your information to provide the CoachConnect service, including
              matching athletes with coaches, processing payments, facilitating
              communication, and improving our platform. Location data is used
              exclusively for coach discovery within your specified search radius.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">3. Information Sharing</h2>
            <p className="mt-3">
              We do not sell your personal information. We share data only with:
              payment processors (Stripe) to complete transactions, background check
              providers to verify coach eligibility, and as required by law. Coach
              profiles are publicly visible by design to enable discovery.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">4. Data Security</h2>
            <p className="mt-3">
              All personal information is encrypted at rest using AES-256 encryption.
              All data in transit is protected by TLS 1.3. Payment data is handled
              exclusively by Stripe and never touches our servers. We conduct regular
              security audits and vulnerability assessments.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">5. Your Rights</h2>
            <p className="mt-3">
              You have the right to access, correct, or delete your personal data. You
              can export your data at any time from your account settings. To request
              data deletion, contact us at{" "}
              <a href="mailto:privacy@coachconnect.com" className="text-primary hover:underline">
                privacy@coachconnect.com
              </a>
              . We respond to all requests within 30 days.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">6. Children&apos;s Privacy (COPPA)</h2>
            <p className="mt-3">
              CoachConnect accounts are created by parents or guardians, not by
              children directly. We do not knowingly collect personal information from
              children under 13 without parental consent. If you believe a child has
              provided us with personal information, please contact us immediately.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">7. Contact Us</h2>
            <p className="mt-3">
              For questions about this privacy policy, contact us at{" "}
              <a href="mailto:privacy@coachconnect.com" className="text-primary hover:underline">
                privacy@coachconnect.com
              </a>
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
