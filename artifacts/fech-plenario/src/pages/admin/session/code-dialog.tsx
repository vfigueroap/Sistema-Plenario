import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Código de asistencia para proyectar. Solo se abre a pedido de la Mesa. */
export function CodeDialog({ open, onOpenChange, title, code, onCloseAutoFocus }: {
  onCloseAutoFocus?: (event: Event) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  code: string | undefined;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="flex min-h-[60vh] w-[98vw] max-w-[98vw] flex-col items-center justify-center gap-4 text-center sm:max-w-[98vw]">
        <DialogHeader className="items-center">
          <DialogTitle className="text-2xl">{title}</DialogTitle>
          <DialogDescription className="text-lg">Ingresa este código para registrar tu asistencia</DialogDescription>
        </DialogHeader>
        <p className="font-display font-bold tracking-[0.3em]" style={{ fontSize: "clamp(3rem, 16vw, 9rem)", lineHeight: 1 }}>
          {code ?? "Sin código"}
        </p>
      </DialogContent>
    </Dialog>
  );
}
