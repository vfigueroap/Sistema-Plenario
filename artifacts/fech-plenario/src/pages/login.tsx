import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLogin } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/password-input";
import { Label } from "@/components/ui/label";
import { AccessPage } from "@/components/access-page";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const loginMutation = useLogin();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);

  const formatRetryAfter = (seconds: number): string => {
    if (seconds >= 60) {
      const minutes = Math.ceil(seconds / 60);
      return `Intenta de nuevo en ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`;
    }
    const secs = Math.max(1, seconds);
    return `Intenta de nuevo en ${secs} ${secs === 1 ? "segundo" : "segundos"}.`;
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    loginMutation.mutate({ data: { username, password } }, {
      onSuccess: (user) => {
        queryClient.clear();
        if (user.mustChangePassword) {
          setLocation("/settings");
        } else if (user.rol === "admin") {
          setLocation("/admin");
        } else {
          setLocation("/member");
        }
      },
      onError: (error) => {
        if (error.status === 429) {
          const retryHeader = error.headers?.get("Retry-After");
          const retrySeconds = retryHeader ? parseInt(retryHeader, 10) : NaN;
          const detail = Number.isFinite(retrySeconds)
            ? ` ${formatRetryAfter(retrySeconds)}`
            : "";
          setError(`Hubo demasiados intentos fallidos.${detail}`);
          return;
        }
        setError(error.status === 401
          ? "El usuario o la contraseña no coinciden."
          : (error.data as { error?: string } | null)?.error ?? "No pudimos conectar con el sistema. Intenta de nuevo.");
      }
    });
  };

  return (
    <AccessPage title="Ingresar al Pleno">
      <form onSubmit={handleLogin} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="username">Usuario</Label>
          <Input
            id="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? "Ingresando…" : "Ingresar"}
        </Button>
        <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
          Olvidé mi contraseña
        </Link>
      </form>
    </AccessPage>
  );
}
