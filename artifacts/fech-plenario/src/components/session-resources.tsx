import { ExternalLink, FileDown } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function actaDownloadUrl(actaObjectPath: string): string {
  return `/api/storage${actaObjectPath}`;
}

export function SessionResources({
  meetingLink,
  actaObjectPath,
  actaFileName,
  className = "",
}: {
  meetingLink?: string | null;
  actaObjectPath?: string | null;
  actaFileName?: string | null;
  className?: string;
}) {
  if (!meetingLink && !actaObjectPath) return null;
  const link = buttonVariants({ variant: "outline", size: "sm" });

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {meetingLink && (
        <a href={meetingLink} target="_blank" rel="noopener noreferrer" className={link}>
          <ExternalLink aria-hidden="true" />
          Enlace de la sesión
        </a>
      )}
      {actaObjectPath && (
        <a href={actaDownloadUrl(actaObjectPath)} download={actaFileName ?? undefined} className={link}>
          <FileDown aria-hidden="true" />
          Descargar acta{actaFileName ? ` (${actaFileName})` : ""}
        </a>
      )}
    </div>
  );
}
