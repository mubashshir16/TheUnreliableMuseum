"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, ArrowUpRight, LogOut, User } from "lucide-react";
import { MuseumLogo } from "@/components/ui/MuseumLogo";
import { useAuth } from "@/components/auth/AuthProvider";

const NAV_ITEMS = [
  { label: "Demo", href: "/#interactive-demo" },
  { label: "Investigations", href: "/collections" },
  { label: "Explore", href: "/explore" },
  { label: "3D Museum", href: "/museum" },
  { label: "Studio", href: "/create" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileOpen = openForPath === pathname;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = async () => {
    await signOut();
    router.push("/");
  };

  const displayName =
    profile?.display_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Account";

  if (pathname.startsWith("/museum")) {
    return null;
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-[#F1F5F9]/12 bg-[#070B14]/96 backdrop-blur-xl shadow-[0_8px_28px_rgba(7,11,20,0.75)]"
          : "border-b border-[#F1F5F9]/8 bg-[#070B14]/88 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <MuseumLogo />

        {/* Desktop Nav */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-0.5 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              !item.href.startsWith("/#") &&
              (pathname === item.href ||
                (item.href === "/collections" &&
                  pathname.startsWith("/exhibitions")));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative whitespace-nowrap px-2.5 xl:px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.11em] transition-colors duration-200 ${
                  isActive
                    ? "text-[#22D3EE]"
                    : "text-[#94A3B8] hover:text-[#F1F5F9]"
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-indicator"
                    className="absolute bottom-0.5 left-2.5 right-2.5 xl:left-3.5 xl:right-3.5 h-[1.5px] bg-[#22D3EE]"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </Link>
            );
          })}

          {user ? (
            <div className="ml-3 flex shrink-0 items-center gap-2">
              <Link
                href="/dashboard"
                className={`whitespace-nowrap border px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
                  pathname.startsWith("/dashboard")
                    ? "border-[#22D3EE] bg-[#22D3EE]/12 text-[#22D3EE]"
                    : "border-[#F1F5F9]/14 bg-[#101827] text-[#F1F5F9] hover:border-[#22D3EE]"
                }`}
              >
                Workspace
              </Link>
              <Link
                href="/profile"
                className="inline-flex whitespace-nowrap items-center gap-1.5 border border-[#F1F5F9]/15 bg-[#101827] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9] transition-colors hover:border-[#22D3EE]"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
                <span className="max-w-[90px] xl:max-w-[120px] truncate">{displayName}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="cursor-pointer inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#F1F5F9]/14 text-[#94A3B8] transition-colors hover:border-[#FB7185] hover:text-[#FB7185]"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              href="/sign-in"
              className="ml-4 inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 border border-[#22D3EE]/50 bg-[#101827] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#F1F5F9] transition-colors hover:bg-[#22D3EE] hover:text-[#070B14]"
            >
              Sign In
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() =>
            setOpenForPath((prev) => (prev === pathname ? null : pathname))
          }
          aria-expanded={mobileOpen}
          aria-label={
            mobileOpen ? "Close navigation menu" : "Open navigation menu"
          }
          className="cursor-pointer inline-flex h-10 w-10 items-center justify-center border border-[#F1F5F9]/16 bg-[#101827] text-[#F1F5F9] lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="border-b border-[#F1F5F9]/12 bg-[#070B14] px-5 pb-6 pt-3 lg:hidden"
          >
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpenForPath(null)}
                  className="flex items-center justify-between border-b border-[#F1F5F9]/8 px-2 py-3 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9] hover:text-[#22D3EE]"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#94A3B8]" />
                </Link>
              ))}
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setOpenForPath(null)}
                    className="flex items-center justify-between border-b border-[#F1F5F9]/8 px-2 py-3 font-mono text-xs uppercase tracking-[0.12em] text-[#22D3EE]"
                  >
                    <span>Workspace Dashboard</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setOpenForPath(null)}
                    className="flex items-center justify-between border-b border-[#F1F5F9]/8 px-2 py-3 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9]"
                  >
                    <span>Account ({displayName})</span>
                    <User className="h-4 w-4 text-[#94A3B8]" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-3 flex items-center justify-center gap-2 border border-[#F1F5F9]/15 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9]"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </>
              ) : (
                <Link
                  href="/sign-in"
                  onClick={() => setOpenForPath(null)}
                  className="mt-4 flex items-center justify-center gap-2 bg-[#22D3EE] px-4 py-3 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14]"
                >
                  Sign In
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
