import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Careers - CoachConnect",
};

export default function CareersPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Careers</h1>
        <div className="mt-8 space-y-6 text-gray-600 leading-relaxed">
          <p>
            We are building the future of private sports coaching. If you are
            passionate about sports, technology, and helping athletes reach their
            potential, we would love to hear from you.
          </p>
          <div className="mt-12 rounded-xl border-2 border-dashed border-gray-300 p-12 text-center">
            <h2 className="text-xl font-semibold text-gray-900">
              No open positions right now
            </h2>
            <p className="mt-2 text-gray-500">
              We are a small team building something big. Check back soon or reach
              out at{" "}
              <a
                href="mailto:careers@coachconnect.com"
                className="text-primary hover:underline"
              >
                careers@coachconnect.com
              </a>
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
