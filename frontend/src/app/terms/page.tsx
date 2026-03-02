import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Terms of Service - CoachConnect",
};

export default function TermsPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Terms of Service</h1>
        <p className="mt-2 text-sm text-gray-500">Last updated: March 1, 2026</p>
        <div className="mt-8 space-y-8 text-gray-600 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-gray-900">1. Acceptance of Terms</h2>
            <p className="mt-3">
              By accessing or using CoachConnect, you agree to be bound by these Terms
              of Service. If you do not agree to these terms, do not use the platform.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">2. Platform Description</h2>
            <p className="mt-3">
              CoachConnect is a marketplace that connects athletes and families with
              private sports coaches. We facilitate discovery, scheduling, and payment
              but do not employ coaches directly. Coaches are independent professionals
              responsible for the quality of their instruction.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">3. User Accounts</h2>
            <p className="mt-3">
              You must provide accurate information when creating an account. You are
              responsible for maintaining the security of your account credentials.
              Accounts for users under 18 must be created and managed by a parent or
              legal guardian.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">4. Coach Obligations</h2>
            <p className="mt-3">
              Coaches agree to: complete a background check, provide accurate
              credential information, maintain a professional standard of conduct,
              honor booked sessions, and comply with all applicable laws and
              regulations regarding youth sports instruction.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">5. Payments and Fees</h2>
            <p className="mt-3">
              Session prices are set by coaches and displayed before booking. CoachConnect
              retains a platform service fee (15-20%) from each transaction. Payments are
              processed by Stripe. Refund policies vary by coach and are displayed on each
              coach&apos;s profile. The platform default allows full refunds for cancellations
              made more than 24 hours before a session.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">6. Reviews and Content</h2>
            <p className="mt-3">
              Reviews must be honest and based on actual session experiences. We reserve
              the right to remove reviews that contain profanity, personal attacks,
              discriminatory language, or content unrelated to the coaching experience.
              Coaches may respond publicly to reviews.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">7. Limitation of Liability</h2>
            <p className="mt-3">
              CoachConnect is a platform that facilitates connections between coaches
              and athletes. We are not responsible for the quality of instruction,
              injuries during sessions, or disputes between coaches and families
              beyond providing a resolution process through our support team.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">8. Contact</h2>
            <p className="mt-3">
              Questions about these terms can be directed to{" "}
              <a href="mailto:legal@coachconnect.com" className="text-primary hover:underline">
                legal@coachconnect.com
              </a>
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
