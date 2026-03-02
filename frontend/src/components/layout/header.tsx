"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menu, X, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function parseToken(): { role?: string; email?: string } | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("access_token");
  if (!token) return null;
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const payload = JSON.parse(atob(part));
    return { role: payload.role, email: payload.email };
  } catch {
    return null;
  }
}

export function Header() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [user, setUser] = React.useState<{
    role?: string;
    email?: string;
  } | null>(null);

  React.useEffect(() => {
    setUser(parseToken());
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    setUser(null);
    router.push("/");
  };

  const isCoach = user?.role === "coach";
  const isParent = user?.role === "parent";
  const isAdmin = user?.role === "admin";
  const isAuthenticated = !!user;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary">
              <span className="text-sm font-bold text-white">CC</span>
            </div>
            <span className="text-xl font-bold text-gray-900">
              Coach<span className="text-primary">Connect</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <Link
              href="/search"
              className="text-sm font-medium text-gray-600 transition-colors hover:text-primary"
            >
              Find Coaches
            </Link>
            {!isAuthenticated && (
              <Link
                href="/#how-it-works"
                className="text-sm font-medium text-gray-600 transition-colors hover:text-primary"
              >
                How It Works
              </Link>
            )}
            {isCoach && (
              <>
                <Link
                  href="/coach/calendar"
                  className="text-sm font-medium text-gray-600 transition-colors hover:text-primary"
                >
                  Calendar
                </Link>
                <Link
                  href="/coach/availability"
                  className="text-sm font-medium text-gray-600 transition-colors hover:text-primary"
                >
                  Availability
                </Link>
              </>
            )}
            {isParent && (
              <Link
                href="/bookings"
                className="text-sm font-medium text-gray-600 transition-colors hover:text-primary"
              >
                My Bookings
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className="text-sm font-medium text-gray-600 transition-colors hover:text-primary"
              >
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <Button variant="ghost" asChild>
                <Link href="/dashboard">Dashboard</Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={handleLogout}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Get Started</Link>
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900 md:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <Menu className="h-6 w-6" />
          )}
        </button>
      </div>

      <div
        className={cn(
          "border-t border-gray-200 md:hidden",
          mobileMenuOpen ? "block" : "hidden"
        )}
      >
        <nav className="space-y-1 px-4 pb-4 pt-2">
          <Link
            href="/search"
            className="block rounded-md px-3 py-2 text-base font-medium text-gray-600 hover:bg-gray-100 hover:text-primary"
            onClick={() => setMobileMenuOpen(false)}
          >
            Find Coaches
          </Link>
          {isCoach && (
            <>
              <Link
                href="/coach/calendar"
                className="block rounded-md px-3 py-2 text-base font-medium text-gray-600 hover:bg-gray-100 hover:text-primary"
                onClick={() => setMobileMenuOpen(false)}
              >
                Calendar
              </Link>
              <Link
                href="/coach/availability"
                className="block rounded-md px-3 py-2 text-base font-medium text-gray-600 hover:bg-gray-100 hover:text-primary"
                onClick={() => setMobileMenuOpen(false)}
              >
                Availability
              </Link>
            </>
          )}
          {isParent && (
            <Link
              href="/bookings"
              className="block rounded-md px-3 py-2 text-base font-medium text-gray-600 hover:bg-gray-100 hover:text-primary"
              onClick={() => setMobileMenuOpen(false)}
            >
              My Bookings
            </Link>
          )}
          {isAuthenticated && (
            <Link
              href="/dashboard"
              className="block rounded-md px-3 py-2 text-base font-medium text-gray-600 hover:bg-gray-100 hover:text-primary"
              onClick={() => setMobileMenuOpen(false)}
            >
              Dashboard
            </Link>
          )}
          <div className="flex flex-col gap-2 pt-4">
            {isAuthenticated ? (
              <Button
                variant="outline"
                className="w-full gap-1"
                onClick={() => {
                  handleLogout();
                  setMobileMenuOpen(false);
                }}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            ) : (
              <>
                <Button variant="outline" asChild className="w-full">
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button asChild className="w-full">
                  <Link href="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
