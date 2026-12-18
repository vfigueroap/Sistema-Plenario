import { Link } from "wouter";
import { AccessPage } from "@/components/access-page";

export default function ForgotPassword() {
  return (
    <AccessPage title="Recuperar contraseña">
      <div className="space-y-4">
        <p>
          Escribe a{" "}
          <a href="mailto:mesa@fech.cl" className="font-medium text-primary underline underline-offset-4">mesa@fech.cl</a>{" "}
          e indica tu nombre de usuario. La administración te asignará una contraseña nueva.
        </p>
        <p className="text-sm text-muted-foreground">
          Nadie puede ver tu contraseña actual, tampoco la administración. Cuando ingreses, podrás cambiar la nueva en Ajustes.
        </p>
        <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
          Volver a ingresar
        </Link>
      </div>
    </AccessPage>
  );
}
