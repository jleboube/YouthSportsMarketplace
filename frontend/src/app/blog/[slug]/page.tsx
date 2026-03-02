"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

interface BlogPostDetail {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_image_url: string | null;
  published_at: string;
  created_at: string;
  author_first_name: string;
  author_last_name: string;
}

export default function BlogPostPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [loading, setLoading] = React.useState(true);
  const [post, setPost] = React.useState<BlogPostDetail | null>(null);
  const [notFound, setNotFound] = React.useState(false);

  React.useEffect(() => {
    async function fetchPost() {
      try {
        const data = await api.get<{ post: BlogPostDetail }>(
          `/v1/blog/${slug}`
        );
        setPost(data.post);
        document.title = `${data.post.title} - CoachConnect Blog`;
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    }
    fetchPost();
  }, [slug]);

  if (loading) {
    return (
      <>
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </main>
        <Footer />
      </>
    );
  }

  if (notFound || !post) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-bold text-gray-900">Post Not Found</h1>
          <p className="mt-2 text-gray-600">
            The blog post you are looking for does not exist or has been
            removed.
          </p>
          <Button asChild className="mt-6 gap-2" variant="outline">
            <Link href="/blog">
              <ArrowLeft className="h-4 w-4" />
              Back to Blog
            </Link>
          </Button>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <Button asChild variant="ghost" size="sm" className="mb-8 gap-1">
          <Link href="/blog">
            <ArrowLeft className="h-4 w-4" />
            Back to Blog
          </Link>
        </Button>

        <article>
          <p className="text-sm text-gray-400">
            {new Date(post.published_at).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
            {" · "}
            {post.author_first_name} {post.author_last_name}
          </p>

          <h1 className="mt-3 text-3xl font-bold leading-tight text-gray-900 sm:text-4xl">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mt-4 text-lg text-gray-600">{post.excerpt}</p>
          )}

          {post.cover_image_url && (
            <div className="mt-8 overflow-hidden rounded-xl bg-gray-100">
              <img
                src={post.cover_image_url}
                alt={post.title}
                className="w-full object-cover"
              />
            </div>
          )}

          <div className="prose prose-gray mt-8 max-w-none whitespace-pre-wrap text-gray-700 leading-relaxed">
            {post.content}
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
