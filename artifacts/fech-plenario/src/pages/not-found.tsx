import { Link } from "wouter";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Esta página no existe</h1>
      <p className="mt-4">Puede que el enlace esté incompleto o que la página se haya movido.</p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
        Ir al portal del Pleno
      </Link>
    </main>
  );
}
