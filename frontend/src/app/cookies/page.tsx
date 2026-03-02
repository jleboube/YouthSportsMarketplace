import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Cookie Policy - CoachConnect",
};

export default function CookiesPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Cookie Policy</h1>
        <p className="mt-2 text-sm text-gray-500">Last updated: March 1, 2026</p>
        <div className="mt-8 space-y-8 text-gray-600 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-gray-900">What Are Cookies</h2>
            <p className="mt-3">
              Cookies are small text files stored on your device when you visit a
              website. They help us provide a better experience by remembering your
              preferences and understanding how you use our platform.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">Cookies We Use</h2>
            <div className="mt-3 space-y-4">
              <div>
                <h3 className="font-semibold text-gray-900">Essential Cookies</h3>
                <p>Required for the platform to function. These handle authentication, security, and session management. They cannot be disabled.</p>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Functional Cookies</h3>
                <p>Remember your preferences such as location, search radius, and selected sport to improve your experience.</p>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Analytics Cookies</h3>
                <p>Help us understand how visitors use CoachConnect so we can improve the platform. Data is aggregated and anonymized.</p>
              </div>
            </div>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">Managing Cookies</h2>
            <p className="mt-3">
              You can control cookies through your browser settings. Note that
              disabling essential cookies may prevent you from using certain features
              of CoachConnect, such as logging in or making bookings.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-gray-900">Contact</h2>
            <p className="mt-3">
              For questions about our use of cookies, contact us at{" "}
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
