import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Trust & Safety - CoachConnect",
};

export default function TrustSafetyPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Trust &amp; Safety</h1>
        <p className="mt-4 text-lg text-gray-600">
          Your family&apos;s safety is our top priority. Here is how we build and
          maintain trust on CoachConnect.
        </p>
        <div className="mt-10 space-y-10">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900">Background Checks</h2>
            <p className="mt-3 text-gray-600 leading-relaxed">
              Every coach on CoachConnect is required to complete a national background
              check before their profile goes live. We partner with industry-leading
              background check providers to screen for criminal history, sex offender
              registries, and identity verification. Background checks are renewed
              every two years.
            </p>
          </section>
          <section>
            <h2 className="text-2xl font-semibold text-gray-900">Credential Verification</h2>
            <p className="mt-3 text-gray-600 leading-relaxed">
              Coaches can upload certifications, coaching licenses, and proof of
              playing experience. Our team manually verifies submitted credentials
              and awards a &ldquo;Verified Credentials&rdquo; badge to coaches who
              pass review.
            </p>
          </section>
          <section>
            <h2 className="text-2xl font-semibold text-gray-900">Verified Reviews</h2>
            <p className="mt-3 text-gray-600 leading-relaxed">
              Only families who have completed a verified session with a coach can
              leave a review. This prevents fake reviews and ensures every rating
              reflects a real experience. Reviews are moderated for inappropriate
              content but never filtered for negative sentiment.
            </p>
          </section>
          <section>
            <h2 className="text-2xl font-semibold text-gray-900">Secure Payments</h2>
            <p className="mt-3 text-gray-600 leading-relaxed">
              All payments are processed through Stripe, a PCI-DSS compliant payment
              processor. No credit card information ever touches our servers. Payments
              are held until sessions are completed, protecting both families and coaches.
            </p>
          </section>
          <section>
            <h2 className="text-2xl font-semibold text-gray-900">Reporting Concerns</h2>
            <p className="mt-3 text-gray-600 leading-relaxed">
              If you ever feel unsafe or have concerns about a coach or another user,
              please contact our Trust &amp; Safety team immediately at{" "}
              <a href="mailto:safety@coachconnect.com" className="text-primary hover:underline">
                safety@coachconnect.com
              </a>
              . We take every report seriously and respond within 24 hours.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
