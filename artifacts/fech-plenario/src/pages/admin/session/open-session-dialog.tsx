import { useQueryClient } from "@tanstack/react-query";
import { useUpdateSession, getGetSessionQueryKey, type SessionDetail } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const OPTION = "w-full border-2 border-input bg-card p-4 text-left transition-colors not-disabled:hover:border-foreground disabled:opacity-50";

/** Al abrir hay que declarar si la apertura es oficial: solo esas registran horario y suman horas de pleno. */
export function OpenSessionDialog({ session, open, onOpenChange }: {
  session: SessionDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const update = useUpdateSession();

  const abrir = (official: boolean) =>
    update.mutate({ id: session.id, data: official ? { status: "abierta", official: true } : { status: "abierta" } }, {
      onSuccess: () => {
        onOpenChange(false);
        toast({ title: official ? "Sesión abierta oficialmente" : "Sesión abierta sin registro de horas" });
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(session.id) });
      },
      onError: () => toast({ title: "No se pudo abrir la sesión", description: "Sigue cerrada. Intenta de nuevo.", variant: "destructive" }),
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>¿Cómo quieres abrir la sesión?</DialogTitle>
          <DialogDescription>Solo la apertura oficial registra horario.</DialogDescription>
        </DialogHeader>
        {session.officialStartAt && (
          <p className="border border-abstencion p-3 text-sm text-abstencion">
            Esta sesión ya tiene una apertura oficial registrada ({new Date(session.officialStartAt).toLocaleString("es-CL")}).
            Reabrirla oficialmente <b>reanuda</b> el conteo desde esa hora; no lo reinicia.
          </p>
        )}
        <button type="button" className={OPTION} disabled={update.isPending} onClick={() => abrir(true)}>
          <span className="block font-bold">Apertura oficial</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            Se registra la hora de inicio. La sesión suma al total de horas de pleno que se publica en el portal de transparencia.
          </span>
        </button>
        <button type="button" className={OPTION} disabled={update.isPending} onClick={() => abrir(false)}>
          <span className="block font-bold">Apertura no oficial</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            Para probar el sistema o preparar la tabla. No registra horario ni suma horas al registro del pleno.
          </span>
        </button>
      </DialogContent>
    </Dialog>
  );
}
