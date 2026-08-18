"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { fetchCurrentUser, getStoredToken } from "@/lib/api";
import type { CurrentUser } from "@/types/auth";

const previewUser: CurrentUser = {
  id: 0,
  name: "Preview Clinserv",
  email: "preview@clinserv.com.br",
  role: "ADMIN"
};

export function ProtectedPage({ children }: { children: (user: CurrentUser) => React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    const isLocalPreview =
      typeof window !== "undefined" &&
      ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
      new URLSearchParams(window.location.search).get("preview") === "1";

    if (isLocalPreview) {
      setUser(previewUser);
      return;
    }

    if (!getStoredToken()) {
      router.replace("/login");
      return;
    }

    fetchCurrentUser()
      .then(setUser)
      .catch(() => {
        router.replace("/login");
      });
  }, [router]);

  if (!user) {
    return <main className="grid min-h-screen place-items-center text-sm text-slate-500">Carregando...</main>;
  }

  return <AppShell user={user}>{children(user)}</AppShell>;
}
