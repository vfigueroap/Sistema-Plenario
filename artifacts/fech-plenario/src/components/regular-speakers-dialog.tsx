import { useState } from "react";
import { Pencil, Plus, Trash2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useRegularSpeakerMutations, useRegularSpeakers, type RegularSpeaker } from "@/lib/regular-speakers";

function SpeakerRow({ speaker }: { speaker: RegularSpeaker }) {
  const { update, remove } = useRegularSpeakerMutations();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState(speaker.name);
  const [description, setDescription] = useState(speaker.description ?? "");

  const fail = (error: Error) => toast({ title: error.message, variant: "destructive" });

  const save = () =>
    update.mutate(
      { id: speaker.id, data: { name, description } },
      { onSuccess: () => setEditing(false), onError: fail },
    );

  if (editing) {
    return (
      <li className="space-y-2 py-3">
        <Label htmlFor={`rs-edit-name-${speaker.id}`}>Nombre</Label>
        <Input id={`rs-edit-name-${speaker.id}`} value={name} onChange={(e) => setName(e.target.value)} />
        <Label htmlFor={`rs-edit-desc-${speaker.id}`}>Descripción (opcional)</Label>
        <Input id={`rs-edit-desc-${speaker.id}`} value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="flex gap-2">
          <Button size="sm" onClick={save} disabled={update.isPending || !name.trim()}>
            <Check /> Guardar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
            <X /> Cancelar
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-2 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{speaker.name}</span>
          {!speaker.active && <Badge variant="secondary">Inactivo</Badge>}
        </div>
        {speaker.description && <p className="text-sm text-muted-foreground">{speaker.description}</p>}
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={() => update.mutate({ id: speaker.id, data: { active: !speaker.active } }, { onError: fail })}
      >
        {speaker.active ? "Desactivar" : "Activar"}
      </Button>
      <Button size="icon" variant="ghost" onClick={() => setEditing(true)} aria-label={`Editar a ${speaker.name}`}>
        <Pencil />
      </Button>
      <Button size="icon" variant="ghost" aria-label={`Eliminar a ${speaker.name}`} onClick={() => setConfirming(true)}>
        <Trash2 />
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`¿Eliminar a ${speaker.name}?`}
        description="Dejará de aparecer en los intervinientes regulares. Sus intervenciones pasadas se conservan."
        confirmLabel="Eliminar"
        pending={remove.isPending}
        onConfirm={() => remove.mutate(speaker.id, { onSuccess: () => setConfirming(false), onError: (e) => { setConfirming(false); fail(e); } })}
      />
    </li>
  );
}

export function RegularSpeakersDialog() {
  const { data: speakers, isLoading, isError, refetch } = useRegularSpeakers();
  const { create } = useRegularSpeakerMutations();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(
      { name, description },
      {
        onSuccess: () => {
          setName("");
          setDescription("");
          toast({ title: "Interviniente agregade" });
        },
        onError: (error) => toast({ title: error.message, variant: "destructive" }),
      },
    );
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">Intervinientes regulares</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Intervinientes regulares</DialogTitle>
          <DialogDescription>
            Personas y organizaciones que hablan con frecuencia, como la Defensoría Jurídica o estudiantes de base. Se eligen
            desde la lista al agregar une oradore, para unificar sus tiempos de palabra bajo un mismo nombre.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={add} className="space-y-2 border-b pb-4">
          <Label htmlFor="rs-name">Nombre u organización</Label>
          <Input id="rs-name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Label htmlFor="rs-desc">Descripción (opcional)</Label>
          <Input id="rs-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          <Button type="submit" size="sm" disabled={create.isPending || !name.trim()}>
            <Plus /> Agregar
          </Button>
        </form>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Cargando intervinientes…</p>
        ) : isError ? (
          <div role="alert" className="text-sm">
            <p>No se pudo cargar la lista de intervinientes.</p>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => refetch()}>Reintentar</Button>
          </div>
        ) : (speakers ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay intervinientes regulares. Agrega el primero con el formulario de arriba.</p>
        ) : (
          <ul className="divide-y">
            {(speakers ?? []).map((s) => <SpeakerRow key={s.id} speaker={s} />)}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
