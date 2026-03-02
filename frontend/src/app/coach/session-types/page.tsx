"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Edit3,
  Loader2,
  ArrowLeft,
  Clock,
  DollarSign,
  Users,
  Save,
  X,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { SessionType } from "@/types";

interface SessionTypeForm {
  name: string;
  description: string;
  duration: number;
  price: number;
  maxParticipants: number;
}

const emptyForm: SessionTypeForm = {
  name: "",
  description: "",
  duration: 60,
  price: 50,
  maxParticipants: 1,
};

export default function ManageSessionTypesPage() {
  const router = useRouter();
  const [sessionTypes, setSessionTypes] = React.useState<SessionType[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<SessionTypeForm>(emptyForm);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.push("/login");
    }
  }, [router]);

  React.useEffect(() => {
    document.title = "Manage Session Types - CoachConnect";
  }, []);

  React.useEffect(() => {
    async function fetchSessionTypes() {
      setLoading(true);
      try {
        const data = await api.get<{ sessionTypes: SessionType[] }>(
          "/v1/coaches/me/session-types"
        );
        setSessionTypes(data.sessionTypes ?? []);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Failed to load session types.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    fetchSessionTypes();
  }, []);

  function startEdit(st: SessionType) {
    setEditingId(st.id);
    setForm({
      name: st.name,
      description: st.description,
      duration: st.duration,
      price: st.price,
      maxParticipants: st.maxParticipants,
    });
    setShowForm(true);
  }

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    try {
      if (editingId) {
        const updated = await api.put<SessionType>(
          `/v1/coaches/me/session-types/${editingId}`,
          form
        );
        setSessionTypes((prev) =>
          prev.map((st) => (st.id === editingId ? updated : st))
        );
      } else {
        const created = await api.post<SessionType>(
          "/v1/coaches/me/session-types",
          form
        );
        setSessionTypes((prev) => [...prev, created]);
      }
      cancelForm();
    } catch {
      alert("Failed to save session type. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(st: SessionType) {
    try {
      const updated = await api.patch<SessionType>(
        `/v1/coaches/me/session-types/${st.id}`,
        { isActive: !st.isActive }
      );
      setSessionTypes((prev) =>
        prev.map((s) => (s.id === st.id ? updated : s))
      );
    } catch {
      alert("Failed to update session type.");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this session type?")) return;
    try {
      await api.delete(`/v1/coaches/me/session-types/${id}`);
      setSessionTypes((prev) => prev.filter((st) => st.id !== id));
    } catch {
      alert("Failed to delete session type.");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-gray-400">
              Loading session types...
            </p>
          </div>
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
          <Button
            variant="ghost"
            size="sm"
            className="mb-6 gap-1"
            asChild
          >
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Session Types
              </h1>
              <p className="mt-1 text-gray-500">
                Manage the types of coaching sessions you offer.
              </p>
            </div>
            {!showForm && (
              <Button onClick={startCreate} className="gap-2">
                <Plus className="h-4 w-4" />
                Add New
              </Button>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Add/Edit Form */}
          {showForm && (
            <Card className="mt-6">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900">
                    {editingId ? "Edit Session Type" : "New Session Type"}
                  </h2>
                  <button
                    onClick={cancelForm}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="st-name"
                      className="text-sm font-medium text-gray-700"
                    >
                      Name *
                    </label>
                    <Input
                      id="st-name"
                      placeholder="e.g., Private Hitting Lesson"
                      value={form.name}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, name: e.target.value }))
                      }
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="st-desc"
                      className="text-sm font-medium text-gray-700"
                    >
                      Description
                    </label>
                    <textarea
                      id="st-desc"
                      placeholder="Describe what this session includes..."
                      value={form.description}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          description: e.target.value,
                        }))
                      }
                      rows={3}
                      className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="st-duration"
                        className="text-sm font-medium text-gray-700"
                      >
                        Duration (min) *
                      </label>
                      <Input
                        id="st-duration"
                        type="number"
                        value={form.duration}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            duration: parseInt(e.target.value, 10) || 0,
                          }))
                        }
                        min="15"
                        step="15"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="st-price"
                        className="text-sm font-medium text-gray-700"
                      >
                        Price ($) *
                      </label>
                      <Input
                        id="st-price"
                        type="number"
                        value={form.price}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            price: parseFloat(e.target.value) || 0,
                          }))
                        }
                        min="0"
                        step="5"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="st-capacity"
                        className="text-sm font-medium text-gray-700"
                      >
                        Max Capacity
                      </label>
                      <Input
                        id="st-capacity"
                        type="number"
                        value={form.maxParticipants}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            maxParticipants:
                              parseInt(e.target.value, 10) || 1,
                          }))
                        }
                        min="1"
                      />
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button type="submit" disabled={saving} className="gap-2">
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" />
                          {editingId ? "Update" : "Create"}
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={cancelForm}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Session Types List */}
          <div className="mt-6 space-y-4">
            {sessionTypes.length > 0 ? (
              sessionTypes.map((st) => (
                <Card
                  key={st.id}
                  className={cn(!st.isActive && "opacity-60")}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-gray-900">
                            {st.name}
                          </h3>
                          <Badge
                            className={cn(
                              "text-xs",
                              st.isActive
                                ? "border-green-200 bg-green-50 text-green-700"
                                : "border-gray-200 bg-gray-50 text-gray-500"
                            )}
                          >
                            {st.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        {st.description && (
                          <p className="mt-1 text-sm text-gray-500">
                            {st.description}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-600">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4 text-gray-400" />
                            {st.duration} min
                          </span>
                          <span className="flex items-center gap-1">
                            <DollarSign className="h-4 w-4 text-gray-400" />
                            ${st.price}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-4 w-4 text-gray-400" />
                            Up to {st.maxParticipants}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleToggleActive(st)}
                          className={cn(
                            "transition-colors",
                            st.isActive
                              ? "text-green-500 hover:text-green-700"
                              : "text-gray-400 hover:text-gray-600"
                          )}
                          title={
                            st.isActive ? "Deactivate" : "Activate"
                          }
                        >
                          {st.isActive ? (
                            <ToggleRight className="h-6 w-6" />
                          ) : (
                            <ToggleLeft className="h-6 w-6" />
                          )}
                        </button>
                        <button
                          onClick={() => startEdit(st)}
                          className="text-gray-400 hover:text-primary"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(st.id)}
                          className="text-gray-400 hover:text-red-500"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center px-8 py-16 text-center">
                  <Clock className="h-12 w-12 text-gray-300" />
                  <h2 className="mt-4 text-lg font-semibold text-gray-900">
                    No Session Types
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-gray-500">
                    Create your first session type to start accepting bookings.
                  </p>
                  {!showForm && (
                    <Button onClick={startCreate} className="mt-4 gap-2">
                      <Plus className="h-4 w-4" />
                      Create Session Type
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
