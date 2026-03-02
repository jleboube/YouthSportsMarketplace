"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Loader2,
  Search,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  author_first_name: string;
  author_last_name: string;
}

type FilterTab = "all" | "published" | "draft";

export default function AdminBlogPage() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [posts, setPosts] = React.useState<BlogPost[]>([]);
  const [activeTab, setActiveTab] = React.useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
      return;
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Blog Management - CoachConnect Admin";
  }, []);

  const fetchPosts = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (activeTab !== "all") params.set("status", activeTab);
      if (searchQuery) params.set("search", searchQuery);

      const data = await api.get<{ posts: BlogPost[] }>(
        `/v1/blog/admin?${params}`
      );
      setPosts(data.posts ?? []);
    } catch {
      setError("Failed to load blog posts.");
    } finally {
      setLoading(false);
    }
  }, [activeTab, searchQuery]);

  React.useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  async function handleTogglePublish(post: BlogPost) {
    try {
      await api.patch(`/v1/blog/admin/${post.id}/publish`);
      fetchPosts();
    } catch {
      setError("Failed to update post status.");
    }
  }

  async function handleDelete(post: BlogPost) {
    if (!confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/v1/blog/admin/${post.id}`);
      fetchPosts();
    } catch {
      setError("Failed to delete post.");
    }
  }

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: "All" },
    { key: "published", label: "Published" },
    { key: "draft", label: "Drafts" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 bg-gray-50">
        <div className="mx-auto max-w-5xl px-4 py-8">
          <Button variant="ghost" size="sm" className="mb-6 gap-1" asChild>
            <Link href="/admin">
              <ArrowLeft className="h-4 w-4" />
              Back to Admin
            </Link>
          </Button>

          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-2xl font-bold text-gray-900">
              Blog Management
            </h1>
            <Button asChild className="gap-2">
              <Link href="/admin/blog/new">
                <Plus className="h-4 w-4" />
                New Post
              </Link>
            </Button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                    activeTab === tab.key
                      ? "border-primary bg-primary text-white"
                      : "border-gray-300 bg-white text-gray-600 hover:border-primary"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search posts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : posts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-gray-500">No blog posts found.</p>
                <Button asChild className="mt-4 gap-2">
                  <Link href="/admin/blog/new">
                    <Plus className="h-4 w-4" />
                    Create your first post
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <Card key={post.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/blog/${post.id}`}
                          className="text-sm font-semibold text-gray-900 hover:text-primary truncate"
                        >
                          {post.title}
                        </Link>
                        <Badge
                          className={
                            post.status === "published"
                              ? "border-green-200 bg-green-50 text-green-700"
                              : "border-yellow-200 bg-yellow-50 text-yellow-700"
                          }
                        >
                          {post.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-gray-400">
                        by {post.author_first_name} {post.author_last_name}
                        {" · "}
                        {post.published_at
                          ? `Published ${new Date(post.published_at).toLocaleDateString()}`
                          : `Created ${new Date(post.created_at).toLocaleDateString()}`}
                        {" · "}
                        <span className="text-gray-400">/{post.slug}</span>
                      </p>
                    </div>
                    <div className="ml-4 flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleTogglePublish(post)}
                        title={
                          post.status === "published" ? "Unpublish" : "Publish"
                        }
                      >
                        {post.status === "published" ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/admin/blog/${post.id}`}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(post)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
