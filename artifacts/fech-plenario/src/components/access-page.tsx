import { Link } from "wouter";

/** Marco de las pantallas sin sesión: ingreso y recuperación de contraseña. */
export function AccessPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen px-4 py-8 sm:py-16">
      <main className="mx-auto w-full max-w-sm">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
          Volver al portal público
        </Link>
        <div className="mt-4 flex items-end gap-4 border-b-2 border-foreground pb-4">
          <img src={`${import.meta.env.BASE_URL}logo-fech.png`} alt="FECh 1906" width={48} height={96} className="h-24 w-auto" />
          <div>
            <p className="text-sm text-muted-foreground">FECh Plenario</p>
            <h1 className="text-3xl font-bold leading-tight">{title}</h1>
          </div>
        </div>
        <div className="pt-6">{children}</div>
      </main>
    </div>
  );
}
