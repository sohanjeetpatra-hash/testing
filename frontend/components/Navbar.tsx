"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();
  const router = useRouter();

  return (
    <nav className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
      <Link href="/dashboard" className="text-lg font-semibold text-brand-600">
        ViralLens
      </Link>
      <div className="flex items-center gap-4 text-sm">
        {user && (
          <>
            <Link href="/dashboard" className="text-slate-600 hover:text-slate-900">
              Documents
            </Link>
            <Link href="/chat" className="text-slate-600 hover:text-slate-900">
              Chat
            </Link>
            <span className="text-slate-400">{user.email}</span>
            <button
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-600 hover:bg-slate-100"
            >
              Log out
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
