import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata = {
  title: "About - CoachConnect",
};

export default function AboutPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">About CoachConnect</h1>
        <div className="mt-8 space-y-6 text-gray-600 leading-relaxed">
          <p>
            CoachConnect is a marketplace that connects athletes and families with
            private sports coaches in their area. We believe every athlete deserves
            access to great coaching, regardless of where they live or who they know.
          </p>
          <h2 className="text-2xl font-semibold text-gray-900 pt-4">Our Mission</h2>
          <p>
            Finding, booking, and paying for private sports instruction should be as
            simple as ordering a ride. CoachConnect makes that a reality by bringing
            together verified coaches and eager athletes on a single, trusted platform.
          </p>
          <h2 className="text-2xl font-semibold text-gray-900 pt-4">Why We Built This</h2>
          <p>
            The private coaching market is fragmented. Families rely on word of mouth,
            social media, and outdated directories to find coaches. Meanwhile, talented
            coaches struggle to fill their schedules and grow their businesses. We are
            solving both sides of that equation.
          </p>
          <h2 className="text-2xl font-semibold text-gray-900 pt-4">Sport-Agnostic, Sport-Aware</h2>
          <p>
            Our platform is built from the ground up to support any sport. We launched
            with baseball and are rapidly expanding to basketball, soccer, football,
            tennis, golf, and more. The same powerful search, booking, and review
            system adapts to each sport with sport-specific skill categories,
            certifications, and session types.
          </p>
          <h2 className="text-2xl font-semibold text-gray-900 pt-4">Trust is the Product</h2>
          <p>
            When parents entrust their children to a coach, safety cannot be an
            afterthought. Every coach on CoachConnect passes a national background
            check. Credentials are verified. Reviews come only from families who have
            completed verified sessions. Trust is not a feature &mdash; it is our
            foundation.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
