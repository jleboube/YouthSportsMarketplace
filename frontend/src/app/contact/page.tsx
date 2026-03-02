import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "Contact - CoachConnect",
};

export default function ContactPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Contact Us</h1>
        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <div className="space-y-6 text-gray-600">
            <p>
              Have questions, feedback, or need help? We would love to hear from you.
            </p>
            <div>
              <h3 className="font-semibold text-gray-900">General Inquiries</h3>
              <a href="mailto:hello@coachconnect.com" className="text-primary hover:underline">
                hello@coachconnect.com
              </a>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Coach Support</h3>
              <a href="mailto:coaches@coachconnect.com" className="text-primary hover:underline">
                coaches@coachconnect.com
              </a>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Trust &amp; Safety</h3>
              <a href="mailto:safety@coachconnect.com" className="text-primary hover:underline">
                safety@coachconnect.com
              </a>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Send a Message</h2>
            <form className="mt-4 space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">Name</label>
                <input id="name" type="text" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
                <input id="email" type="email" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label htmlFor="message" className="block text-sm font-medium text-gray-700">Message</label>
                <textarea id="message" rows={4} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <button type="button" className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition-colors">
                Send Message
              </button>
            </form>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
