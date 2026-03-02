import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "FAQ - CoachConnect",
};

const faqs = [
  {
    q: "How does CoachConnect work?",
    a: "CoachConnect connects athletes and families with verified private sports coaches. Search by your location, choose a sport, browse coach profiles, and book a session -- all in one place.",
  },
  {
    q: "How much does it cost to use CoachConnect?",
    a: "Creating an account and searching for coaches is completely free. You only pay when you book a session. Prices are set by individual coaches and displayed upfront on their profiles.",
  },
  {
    q: "Are coaches background checked?",
    a: "Yes. Every coach on CoachConnect must complete a national background check before their profile goes live. We partner with industry-leading providers and renew checks every two years.",
  },
  {
    q: "What sports are available?",
    a: "We launched with baseball and are actively expanding. Basketball, soccer, football, tennis, golf, softball, and many more sports are coming soon. Sign up to be notified when your sport goes live.",
  },
  {
    q: "How do I become a coach on CoachConnect?",
    a: "Click \"Become a Coach\" and follow our 5-step onboarding process. You will set up your profile, select your sport and specialties, configure your schedule, and initiate a background check. Most coaches are live within 48 hours.",
  },
  {
    q: "I already use Calendly / Acuity / another scheduling tool. Do I have to switch?",
    a: "No! CoachConnect integrates with popular scheduling platforms. Connect your existing tool during onboarding and we will sync your availability automatically. You do not have to change your workflow.",
  },
  {
    q: "How do payments work?",
    a: "Payments are processed securely through Stripe. Families pay when they book, and coaches receive payouts on a rolling 2-day schedule. The platform retains a small service fee to keep CoachConnect running.",
  },
  {
    q: "Can I cancel or reschedule a session?",
    a: "Yes. You can cancel or reschedule sessions from your dashboard. Each coach sets their own cancellation policy, which is displayed on their profile before you book.",
  },
  {
    q: "How do reviews work?",
    a: "Only families who have completed a verified session can leave a review. This ensures every review is authentic. Coaches can respond publicly to reviews.",
  },
  {
    q: "Is my personal information safe?",
    a: "We take data security seriously. All personal information is encrypted, payments are processed through PCI-compliant Stripe, and we never share your data with third parties without your consent.",
  },
];

export default function FaqPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Frequently Asked Questions</h1>
        <div className="mt-10 divide-y divide-gray-200">
          {faqs.map((faq, i) => (
            <div key={i} className="py-6">
              <h3 className="text-lg font-semibold text-gray-900">{faq.q}</h3>
              <p className="mt-2 text-gray-600 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 rounded-xl bg-gray-50 p-8 text-center">
          <h2 className="text-lg font-semibold text-gray-900">Still have questions?</h2>
          <p className="mt-2 text-gray-600">
            Reach out to us at{" "}
            <a href="mailto:hello@coachconnect.com" className="text-primary hover:underline">
              hello@coachconnect.com
            </a>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
