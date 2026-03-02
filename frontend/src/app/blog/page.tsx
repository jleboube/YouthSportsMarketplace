"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, ArrowRight } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_image_url: string | null;
  published_at: string;
  author_first_name: string;
  author_last_name: string;
}

export default function BlogPage() {
  const [loading, setLoading] = React.useState(true);
  const [posts, setPosts] = React.useState<BlogPost[]>([]);

  React.useEffect(() => {
    document.title = "Blog - CoachConnect";
  }, []);

  React.useEffect(() => {
    async function fetchPosts() {
      try {
        const data = await api.get<{ posts: BlogPost[] }>("/v1/blog?limit=50");
        setPosts(data.posts ?? []);
      } catch {
        // Silently fail — show empty state
      } finally {
        setLoading(false);
      }
    }
    fetchPosts();
  }, []);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900">Blog</h1>
        <p className="mt-4 text-lg text-gray-600">
          Tips, stories, and insights from the world of youth sports coaching.
        </p>

        {loading ? (
          <div className="mt-12 flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : posts.length === 0 ? (
          <div className="mt-12 rounded-xl border-2 border-dashed border-gray-300 p-12 text-center">
            <h2 className="text-xl font-semibold text-gray-900">
              Coming Soon
            </h2>
            <p className="mt-2 text-gray-500">
              We are working on content to help coaches grow their business and
              families get the most out of private coaching. Stay tuned!
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {posts.map((post) => (
              <Link key={post.id} href={`/blog/${post.slug}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  {post.cover_image_url && (
                    <div className="aspect-video w-full overflow-hidden rounded-t-lg bg-gray-100">
                      <img
                        src={post.cover_image_url}
                        alt={post.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <CardContent className="p-5">
                    <p className="text-xs text-gray-400">
                      {new Date(post.published_at).toLocaleDateString(
                        "en-US",
                        { month: "long", day: "numeric", year: "numeric" }
                      )}
                      {" · "}
                      {post.author_first_name} {post.author_last_name}
                    </p>
                    <h2 className="mt-2 text-lg font-semibold text-gray-900">
                      {post.title}
                    </h2>
                    {post.excerpt && (
                      <p className="mt-2 text-sm text-gray-600 line-clamp-3">
                        {post.excerpt}
                      </p>
                    )}
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
                      Read more <ArrowRight className="h-3 w-3" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
