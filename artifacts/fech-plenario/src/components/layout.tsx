import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLogout, useGetMe } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetClose, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { RealtimeStatusBadge } from "@/components/realtime-status-badge";
import { RefreshButton } from "@/components/refresh-button";
import { RealtimeOfflineNotice } from "@/components/realtime-offline-notice";

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-16 items-center border-b-4 px-3 pt-1 text-sm transition-colors",
        active ? "border-primary font-bold" : "border-transparent hover:border-input",
      )}
    >
      {children}
    </Link>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: user } = useGetMe();
  const logout = useLogout();
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    setMenuOpen(false);
    logout.mutate(undefined, {
      // Otra persona puede ingresar en este navegador: no debe ver datos de esta cuenta.
      onSuccess: () => {
        queryClient.clear();
        setLocation("/login");
      },
    });
  };

  const navItems =
    user?.rol === "admin"
      ? [
          { href: "/admin", label: "Panel" },
          { href: "/admin/messages", label: "Mensajería" },
          { href: "/admin/members", label: "Miembres" },
        ]
      : user?.rol === "miembro"
        ? [
            { href: "/member", label: "Panel" },
            { href: "/member/history", label: "Historial" },
            { href: "/member/messages", label: "Mensajería" },
          ]
        : [];

  const secondaryItems = [
    { href: "/settings", label: "Ajustes" },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b-2 border-foreground bg-card">
          <div className="container mx-auto flex min-h-16 items-center justify-between gap-4 px-4">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-3 font-display text-lg font-bold">
                <img src={`${import.meta.env.BASE_URL}logo-fech.png`} alt="" width={22} height={44} className="h-11 w-auto" />
                FECh Plenario
              </span>
              {navItems.length > 0 && (
                <nav aria-label="Principal" className="ml-4 hidden lg:flex">
                  {navItems.map((item) => (
                    <NavLink key={item.href} href={item.href} active={location === item.href}>
                      {item.label}
                    </NavLink>
                  ))}
                </nav>
              )}
            </div>

            {/* Acciones de escritorio */}
            <div className="hidden lg:flex items-center gap-4 text-sm">
              <RealtimeStatusBadge />
              <RefreshButton />
              <span className="hidden sm:inline">{user?.displayName}</span>
              <Link href="/settings" className="underline-offset-4 hover:underline">Ajustes</Link>
              <Button variant="secondary" size="sm" onClick={handleLogout} disabled={logout.isPending}>Salir</Button>
            </div>

            {/* Menú móvil */}
            <div className="flex items-center gap-2 lg:hidden">
              <RefreshButton iconOnly />
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="secondary" size="icon" aria-label="Abrir menú">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-72">
                  <SheetHeader className="text-left">
                    <SheetTitle>Menú</SheetTitle>
                  </SheetHeader>
                  <div className="mt-1 flex items-center gap-3">
                    {user?.displayName && (
                      <span className="text-sm text-muted-foreground">{user.displayName}</span>
                    )}
                    <RealtimeStatusBadge />
                  </div>
                  <nav aria-label="Menú" className="mt-6 flex flex-col gap-1 text-base">
                    {navItems.map((item) => (
                      <SheetClose asChild key={item.href}>
                        <Link
                          href={item.href}
                          className={cn(
                            "flex min-h-11 items-center border-l-4 px-3 transition-colors",
                            location === item.href ? "border-primary font-bold" : "border-transparent hover:bg-muted",
                          )}
                        >
                          {item.label}
                        </Link>
                      </SheetClose>
                    ))}
                    <div className="my-2 border-t" />
                    {secondaryItems.map((item) => (
                      <SheetClose asChild key={item.href}>
                        <Link
                          href={item.href}
                          className={cn(
                            "flex min-h-11 items-center border-l-4 px-3 transition-colors",
                            location === item.href ? "border-primary font-bold" : "border-transparent hover:bg-muted",
                          )}
                        >
                          {item.label}
                        </Link>
                      </SheetClose>
                    ))}
                  </nav>
                  <Button
                    variant="outline"
                    className="mt-6 w-full"
                    onClick={handleLogout}
                    disabled={logout.isPending}
                  >
                    Salir
                  </Button>
                </SheetContent>
              </Sheet>
            </div>
          </div>
      </header>
      <RealtimeOfflineNotice />
      <main className="flex-1 container mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}
