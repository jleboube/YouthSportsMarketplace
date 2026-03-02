"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, Loader2, Save, Eye, EyeOff } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";

interface BlogPostDetail {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_image_url: string | null;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  updated_at: string;
  author_first_name: string;
  author_last_name: string;
}

export default function EditBlogPostPage() {
  const router = useRouter();
  const params = useParams();
  const postId = params.id as string;

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");
  const [post, setPost] = React.useState<BlogPostDetail | null>(null);

  const [title, setTitle] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [excerpt, setExcerpt] = React.useState("");
  const [content, setContent] = React.useState("");
  const [coverImageUrl, setCoverImageUrl] = React.useState("");

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }
  }, [router]);

  React.useEffect(() => {
    async function fetchPost() {
      setLoading(true);
      try {
        const data = await api.get<{ post: BlogPostDetail }>(
          `/v1/blog/admin/${postId}`
        );
        const p = data.post;
        setPost(p);
        setTitle(p.title);
        setSlug(p.slug);
        setExcerpt(p.excerpt || "");
        setContent(p.content);
        setCoverImageUrl(p.cover_image_url || "");
        document.title = `Edit: ${p.title} - CoachConnect Admin`;
      } catch {
        setError("Failed to load blog post.");
      } finally {
        setLoading(false);
      }
    }
    fetchPost();
  }, [postId]);

  async function handleSave() {
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const data = await api.put<{ post: BlogPostDetail }>(
        `/v1/blog/admin/${postId}`,
        {
          title: title.trim(),
          slug: slug.trim(),
          excerpt: excerpt.trim() || "",
          content: content.trim(),
          cover_image_url: coverImageUrl.trim() || "",
        }
      );
      setPost(data.post);
      setSuccess("Post saved successfully.");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError(err?.message || "Failed to save post.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish() {
    if (!post) return;
    setSaving(true);
    setError("");
    try {
      const data = await api.patch<{ post: BlogPostDetail }>(
        `/v1/blog/admin/${postId}/publish`
      );
      setPost(data.post);
      setSuccess(
        data.post.status === "published"
          ? "Post published!"
          : "Post unpublished."
      );
      setTimeout(() => setSuccess(""), 3000);
    } catch {
      setError("Failed to update publish status.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <p className="text-gray-500">Post not found.</p>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-3xl px-4 py-8">
          <Button variant="ghost" size="sm" className="mb-6 gap-1" asChild>
            <Link href="/admin/blog">
              <ArrowLeft className="h-4 w-4" />
              Back to Blog
            </Link>
          </Button>

          <div className="mb-6 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">Edit Post</h1>
            <div className="flex items-center gap-2">
              <Badge
                className={
                  post.status === "published"
                    ? "border-green-200 bg-green-50 text-green-700"
                    : "border-yellow-200 bg-yellow-50 text-yellow-700"
                }
              >
                {post.status}
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={handleTogglePublish}
                disabled={saving}
                className="gap-1"
              >
                {post.status === "published" ? (
                  <>
                    <EyeOff className="h-4 w-4" /> Unpublish
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" /> Publish
                  </>
                )}
              </Button>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {success}
            </div>
          )}

          <div className="space-y-5 rounded-xl border bg-white p-6">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Title
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Your blog post title"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Slug
              </label>
              <Input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="url-friendly-slug"
              />
              {post.status === "published" && (
                <p className="mt-1 text-xs text-gray-400">
                  Live at: /blog/{slug}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Excerpt
              </label>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="A short summary shown on the blog listing page"
                rows={2}
                maxLength={500}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Cover Image URL
              </label>
              <Input
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Content
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your blog post content here..."
                rows={16}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm leading-relaxed focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex gap-3 border-t pt-5">
              <Button
                onClick={handleSave}
                disabled={saving}
                className="gap-2"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Changes
              </Button>
            </div>
          </div>

          <p className="mt-4 text-xs text-gray-400">
            Created {new Date(post.created_at).toLocaleString()} · Last updated{" "}
            {new Date(post.updated_at).toLocaleString()}
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
