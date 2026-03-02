import Link from "next/link";
import {
  Shield,
  Calendar,
  Star,
  DollarSign,
  Users,
  Clock,
  Search,
  CheckCircle,
  Dumbbell,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { HeroSearch } from "@/components/search/hero-search";

const athleteBenefits = [
  {
    icon: Shield,
    title: "Verified Coaches",
    description:
      "Every coach passes background checks and credential verification before joining the platform.",
  },
  {
    icon: Calendar,
    title: "Easy Scheduling",
    description:
      "Book lessons that fit your schedule. View real-time availability and confirm instantly.",
  },
  {
    icon: Star,
    title: "Trusted Reviews",
    description:
      "Read honest reviews from other families to find the perfect coach for your athlete.",
  },
];

const coachBenefits = [
  {
    icon: DollarSign,
    title: "Grow Your Business",
    description:
      "Reach new clients in your area and fill your schedule with committed athletes.",
  },
  {
    icon: Users,
    title: "Manage Clients",
    description:
      "All-in-one dashboard for bookings, payments, and communication with families.",
  },
  {
    icon: Clock,
    title: "Set Your Schedule",
    description:
      "You control when and where you coach. Set your rates and availability.",
  },
];

const steps = [
  {
    number: 1,
    title: "Find",
    description:
      "Search for coaches by sport, location, and skill level. Browse profiles, reviews, and availability.",
  },
  {
    number: 2,
    title: "Book",
    description:
      "Select a time that works for you and book your session instantly. Secure payment through the platform.",
  },
  {
    number: 3,
    title: "Train",
    description:
      "Meet your coach and start improving. Leave a review to help other families find great coaches.",
  },
];

const sports = [
  { name: "Baseball", slug: "baseball", active: true },
  { name: "Basketball", slug: "basketball", active: false },
  { name: "Soccer", slug: "soccer", active: false },
  { name: "Football", slug: "football", active: false },
  { name: "Tennis", slug: "tennis", active: false },
  { name: "Golf", slug: "golf", active: false },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-br from-primary-900 via-primary to-secondary px-4 py-20 sm:py-28 lg:py-36">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmZmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDI0di0yaDEyek0zNiAyNHYySDI0di0yaDEyeiIvPjwvZz48L2c+PC9zdmc+')] opacity-50" />
          <div className="relative mx-auto max-w-7xl text-center">
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Find Your Perfect Coach
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-blue-100 sm:text-xl">
              Private sports lessons from verified coaches near you. Any sport.
              Any level. Book in seconds.
            </p>

            <div className="mt-10 flex justify-center">
              <HeroSearch />
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section className="px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                Why Choose CoachConnect
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-500">
                A trusted marketplace connecting athletes and families with
                qualified coaches.
              </p>
            </div>

            <div className="mt-16 grid gap-12 lg:grid-cols-2">
              <div>
                <h3 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
                  <Dumbbell className="h-6 w-6 text-primary" />
                  For Athletes & Families
                </h3>
                <div className="mt-6 space-y-6">
                  {athleteBenefits.map((benefit) => (
                    <div key={benefit.title} className="flex gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary-50">
                        <benefit.icon className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900">
                          {benefit.title}
                        </h4>
                        <p className="mt-1 text-sm text-gray-500">
                          {benefit.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
                  <Users className="h-6 w-6 text-secondary" />
                  For Coaches
                </h3>
                <div className="mt-6 space-y-6">
                  {coachBenefits.map((benefit) => (
                    <div key={benefit.title} className="flex gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-secondary-50">
                        <benefit.icon className="h-6 w-6 text-secondary" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900">
                          {benefit.title}
                        </h4>
                        <p className="mt-1 text-sm text-gray-500">
                          {benefit.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="bg-gray-50 px-4 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                How It Works
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-500">
                Getting started with CoachConnect is simple.
              </p>
            </div>

            <div className="mt-16 grid gap-8 sm:grid-cols-3">
              {steps.map((step) => (
                <div key={step.number} className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-2xl font-bold text-white shadow-lg">
                    {step.number}
                  </div>
                  <h3 className="mt-6 text-xl font-semibold text-gray-900">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-gray-500">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Sport Categories */}
        <section className="px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                Browse by Sport
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-500">
                Find expert coaching across a variety of sports.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {sports.map((sport) => (
                <div
                  key={sport.slug}
                  className={`relative flex flex-col items-center rounded-xl border-2 p-6 text-center transition-all ${
                    sport.active
                      ? "border-primary bg-primary-50 shadow-md hover:shadow-lg"
                      : "border-gray-200 bg-white opacity-60"
                  }`}
                >
                  {sport.active ? (
                    <Badge variant="secondary" className="absolute -top-2.5">
                      Launch Sport
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="absolute -top-2.5">
                      Coming Soon
                    </Badge>
                  )}
                  <div
                    className={`mt-2 flex h-12 w-12 items-center justify-center rounded-full ${
                      sport.active ? "bg-primary" : "bg-gray-200"
                    }`}
                  >
                    <span className="text-lg">
                      {sport.active ? (
                        <CheckCircle className="h-6 w-6 text-white" />
                      ) : (
                        <Clock className="h-6 w-6 text-gray-400" />
                      )}
                    </span>
                  </div>
                  <h3
                    className={`mt-3 font-semibold ${
                      sport.active ? "text-primary-900" : "text-gray-400"
                    }`}
                  >
                    {sport.name}
                  </h3>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="bg-gradient-to-br from-primary-900 via-primary to-secondary px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to Get Started?
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-blue-100">
              Whether you are looking for coaching or ready to share your
              expertise, CoachConnect makes it easy.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button
                size="lg"
                variant="secondary"
                className="w-full px-8 text-base sm:w-auto"
                asChild
              >
                <Link href="/search">
                  <Search className="mr-2 h-5 w-5" />
                  Find a Coach
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full border-white px-8 text-base text-white hover:bg-white/10 hover:text-white sm:w-auto"
                asChild
              >
                <Link href="/register?role=coach">Become a Coach</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
