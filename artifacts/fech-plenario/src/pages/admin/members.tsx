import { liveQueryInterval } from "@/lib/realtime";
import { useState, useMemo } from "react";
import { useListMembers, useUpdateMember, useResetMemberPassword, useCreateMember, useDeleteMember, getListMembersQueryKey, useGetMemberAttendance, getGetMemberAttendanceQueryKey, useListUnidadesAcademicas, useCreateUnidadAcademica, useDeleteUnidadAcademica, getListUnidadesAcademicasQueryKey } from "@workspace/api-client-react";
import type { Member } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/password-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ShapeMark } from "@/components/shape-mark";
import { estamentoOf } from "@/lib/groups";
import { GROUP_ORDER } from "@/lib/groups";
import { CAMPUS_OPCIONES } from "@/lib/campus";

// Valor del selector cuando no se registra campus (el portal lo deduce de la unidad).
const SIN_CAMPUS_VALOR = "__sin_campus__";

function CampusSelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Campus relacionado</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Seleccionar" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={SIN_CAMPUS_VALOR}>Sin campus (se deduce de la unidad)</SelectItem>
          {CAMPUS_OPCIONES.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        Relaciona a las consejerías y a los centros de estudiantes de un mismo campus.
      </p>
    </div>
  );
}
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { UserPlus, Trash2, Pencil, Ban, CheckCircle2 } from "lucide-react";

import { RegularSpeakersDialog } from "@/components/regular-speakers-dialog";

function AddMemberDialog() {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [group, setGroup] = useState<string>("");
  const [faculty, setFaculty] = useState("");
  const [campus, setCampus] = useState<string>(SIN_CAMPUS_VALOR);
  const [votingWeight, setVotingWeight] = useState("0");
  const [votingWeightAlt, setVotingWeightAlt] = useState("0");
  const createMember = useCreateMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const reset = () => {
    setUsername("");
    setDisplayName("");
    setPassword("");
    setGroup("");
    setFaculty("");
    setCampus(SIN_CAMPUS_VALOR);
    setVotingWeight("0");
    setVotingWeightAlt("0");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = parseFloat(votingWeight);
    const parsedAlt = parseFloat(votingWeightAlt);
    createMember.mutate(
      {
        data: {
          username: username.trim(),
          displayName: displayName.trim(),
          password,
          group: group || null,
          faculty: faculty.trim() || null,
          campus: campus === SIN_CAMPUS_VALOR ? null : campus,
          votingWeight: group === "Consejeros FECh" || isNaN(parsedWeight) ? 0 : parsedWeight,
          votingWeightAlt: isNaN(parsedAlt) ? 0 : parsedAlt,
          rol: "miembro",
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
          toast({ title: "Miembre agregade" });
          reset();
          setOpen(false);
        },
        onError: (err) => {
          const status = (err as { status?: number })?.status;
          toast({
            title: status === 409 ? "El nombre de usuario ya existe" : "Error al agregar miembre",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlus className="h-4 w-4 mr-2" />
          Agregar miembre
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agregar nueve miembre</DialogTitle>
          <DialogDescription>Asigna una contraseña única y entrégala a la persona por un canal privado.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="nm-username">Nombre de usuario</Label>
            <Input id="nm-username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ej: juan.perez" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nm-name">Nombre para mostrar</Label>
            <Input id="nm-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="ej: Juan Pérez" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nm-password">Contraseña</Label>
            <PasswordInput id="nm-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nm-group">Grupo</Label>
              <Select value={group} onValueChange={setGroup}>
                <SelectTrigger id="nm-group">
                  <SelectValue placeholder="Seleccionar" />
                </SelectTrigger>
                <SelectContent>
                  {GROUP_ORDER.map((g) => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="nm-faculty">Facultad</Label>
              <Input id="nm-faculty" value={faculty} onChange={(e) => setFaculty(e.target.value)} placeholder="ej: FAU" />
            </div>
          </div>
          <CampusSelect id="nm-campus" value={campus} onChange={setCampus} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nm-weight">Ponderación</Label>
              {group === "Consejeros FECh" ? (
                <p className="text-xs text-muted-foreground">
                  Automática: los 45 puntos de las consejerías se reparten en partes iguales entre las activas.
                </p>
              ) : (
                <Input id="nm-weight" type="number" step="0.01" min="0" value={votingWeight} onChange={(e) => setVotingWeight(e.target.value)} />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="nm-weight-alt">Ponderación alt.</Label>
              <Input id="nm-weight-alt" type="number" step="0.01" min="0" value={votingWeightAlt} onChange={(e) => setVotingWeightAlt(e.target.value)} />
            </div>
          </div>
          <Button type="submit" disabled={createMember.isPending} className="w-full">
            {createMember.isPending ? "Agregando..." : "Agregar miembre"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditMemberDialog({ member }: { member: Member }) {
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState(member.displayName);
  const [username, setUsername] = useState(member.username);
  const [group, setGroup] = useState<string>(member.group ?? "");
  const [faculty, setFaculty] = useState(member.faculty ?? "");
  const [campus, setCampus] = useState<string>(member.campus ?? SIN_CAMPUS_VALOR);
  const updateMember = useUpdateMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const reset = () => {
    setDisplayName(member.displayName);
    setUsername(member.username);
    setGroup(member.group ?? "");
    setFaculty(member.faculty ?? "");
    setCampus(member.campus ?? SIN_CAMPUS_VALOR);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMember.mutate(
      {
        id: member.id,
        data: {
          displayName: displayName.trim(),
          username: username.trim(),
          group: group || null,
          faculty: faculty.trim() || null,
          campus: campus === SIN_CAMPUS_VALOR ? null : campus,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
          toast({ title: "Miembre actualizade" });
          setOpen(false);
        },
        onError: (err) => {
          const status = (err as { status?: number })?.status;
          toast({
            title: status === 409 ? "El nombre de usuario ya existe" : "Error al actualizar miembre",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={"Editar a " + member.displayName}>
          <Pencil className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar miembre</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="em-name">Nombre para mostrar</Label>
            <Input id="em-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="em-username">Nombre de usuario</Label>
            <Input id="em-username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="em-group">Grupo</Label>
              <Select value={group} onValueChange={setGroup}>
                <SelectTrigger id="em-group">
                  <SelectValue placeholder="Seleccionar" />
                </SelectTrigger>
                <SelectContent>
                  {GROUP_ORDER.map((g) => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="em-faculty">Facultad</Label>
              <Input id="em-faculty" value={faculty} onChange={(e) => setFaculty(e.target.value)} placeholder="ej: FAU" />
            </div>
          </div>
          <CampusSelect id="em-campus" value={campus} onChange={setCampus} />
          <Button type="submit" disabled={updateMember.isPending} className="w-full">
            {updateMember.isPending ? "Guardando..." : "Guardar cambios"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditableWeight({ memberId, name, initialWeight, field }: { memberId: number, name: string, initialWeight: number, field: "votingWeight" | "votingWeightAlt" }) {
  const [isEditing, setIsEditing] = useState(false);
  const [weight, setWeight] = useState(initialWeight.toString());
  const updateMember = useUpdateMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSave = () => {
    if (updateMember.isPending) return;
    const parsed = parseFloat(weight);
    if (isNaN(parsed)) {
      setWeight(initialWeight.toString());
      setIsEditing(false);
      return;
    }

    if (parsed !== initialWeight) {
      updateMember.mutate({ id: memberId, data: { [field]: parsed } }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
          toast({ title: "Ponderación actualizada" });
          setIsEditing(false);
        },
        onError: () => {
          toast({ title: "Error al actualizar", variant: "destructive" });
          setWeight(initialWeight.toString());
          setIsEditing(false);
        }
      });
    } else {
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <label className="flex flex-col items-end gap-1 text-xs">
        {field === "votingWeight" ? "Ponderación" : "Ponderación alternativa"}
      <Input
        type="number"
        step="0.01"
        aria-label={(field === "votingWeight" ? "Ponderación" : "Ponderación alternativa") + " de " + name}
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={handleSave}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        className="w-28 min-h-11"
        autoFocus
      />
      </label>
    );
  }

  return (
    <button
      type="button"
      aria-label={(field === "votingWeight" ? "Editar ponderación" : "Editar ponderación alternativa") + " de " + name + " (" + initialWeight + ")"}
      className="min-h-11 min-w-16 cursor-pointer px-2 text-right tabular-nums hover:bg-muted"
      onClick={() => { setWeight(initialWeight.toString()); setIsEditing(true); }}
    >
      {initialWeight}
    </button>
  );
}

function ToggleActiveDialog({ member }: { member: Member }) {
  const [open, setOpen] = useState(false);
  const updateMember = useUpdateMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const deactivating = member.active;

  const handleToggle = () => {
    updateMember.mutate({ id: member.id, data: { active: !member.active } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
        toast({ title: deactivating ? "Cuenta inhabilitada" : "Cuenta habilitada" });
        setOpen(false);
      },
      onError: () => toast({ title: "Error al cambiar el estado de la cuenta", variant: "destructive" }),
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={deactivating ? "Inhabilitar cuenta" : "Habilitar cuenta"}
        >
          {deactivating ? <Ban className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{deactivating ? "Inhabilitar" : "Habilitar"} a {member.displayName}</AlertDialogTitle>
          <AlertDialogDescription>
            {deactivating
              ? "La persona podrá iniciar sesión pero verá su cuenta inhabilitada: no podrá marcar asistencia ni votar, y su ponderación quedará excluida de todos los totales. Su perfil e historial se conservan."
              : "La persona volverá a poder marcar asistencia y votar, y su ponderación volverá a contar en los totales."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => { e.preventDefault(); handleToggle(); }}
            disabled={updateMember.isPending}
          >
            {deactivating ? "Inhabilitar" : "Habilitar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Sin caracteres ambiguos (0/O, 1/l/I) para dictarla o copiarla sin errores.
const CLAVE_CARACTERES = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function generarClaveTemporal(largo = 10): string {
  const limite = 256 - (256 % CLAVE_CARACTERES.length);
  let clave = "";
  while (clave.length < largo) {
    for (const n of crypto.getRandomValues(new Uint8Array(largo * 2))) {
      if (n < limite && clave.length < largo) clave += CLAVE_CARACTERES[n % CLAVE_CARACTERES.length];
    }
  }
  return clave;
}

function ResetPasswordDialog({ memberId, memberName }: { memberId: number, memberName: string }) {
  const [password, setPassword] = useState("");
  // Clave recién aplicada: se muestra una sola vez, porque el sistema solo guarda su hash.
  const [aplicada, setAplicada] = useState<string | null>(null);
  const [mostrar, setMostrar] = useState(false);
  const [open, setOpen] = useState(false);
  const resetPassword = useResetMemberPassword();
  const { toast } = useToast();

  const cerrar = (abierto: boolean) => {
    setOpen(abierto);
    if (!abierto) {
      setPassword("");
      setAplicada(null);
      setMostrar(false);
    }
  };

  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      toast({ title: "Clave copiada" });
    } catch {
      toast({ title: "No se pudo copiar; selecciónala y cópiala a mano", variant: "destructive" });
    }
  };

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    const nueva = password;
    resetPassword.mutate({ id: memberId, data: { newPassword: nueva } }, {
      onSuccess: () => {
        toast({ title: "Contraseña restablecida" });
        setAplicada(nueva);
        setPassword("");
      },
      onError: (error) => toast({
        title: "Error al restablecer contraseña",
        description: (error as { data?: { error?: string } }).data?.error,
        variant: "destructive",
      })
    });
  };

  return (
    <Dialog open={open} onOpenChange={cerrar}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">Contraseña</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Restablecer Contraseña: {memberName}</DialogTitle>
          <DialogDescription>
            Escribe una nueva contraseña o genera una clave temporal. La contraseña anterior no se puede consultar.
          </DialogDescription>
        </DialogHeader>
        {aplicada ? (
          <div className="space-y-4 pt-4">
            <p className="text-sm">Clave aplicada. Entrégasela a {memberName}; <strong>no se podrá volver a ver</strong>.</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 select-all break-all border border-border bg-muted px-3 py-2 font-mono text-lg">{aplicada}</code>
              <Button type="button" variant="outline" onClick={() => copiar(aplicada)}>Copiar</Button>
            </div>
            <Button type="button" onClick={() => cerrar(false)}>Listo</Button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4 pt-4">
            <Label htmlFor={`reset-password-${memberId}`}>Nueva contraseña</Label>
            <div className="flex flex-wrap gap-2">
              <PasswordInput
                id={`reset-password-${memberId}`}
                visible={mostrar}
                onVisibleChange={setMostrar}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nueva contraseña"
                required
              />
              <Button type="button" variant="outline" onClick={() => { setPassword(generarClaveTemporal()); setMostrar(true); }}>
                Generar clave
              </Button>
            </div>
            <Button type="submit" disabled={resetPassword.isPending}>Restablecer</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DeleteMemberDialog({ memberId, memberName }: { memberId: number, memberName: string }) {
  const [open, setOpen] = useState(false);
  const deleteMember = useDeleteMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleDelete = () => {
    deleteMember.mutate({ id: memberId }, {
      onSuccess: () => {
        toast({ title: "Miembre eliminade" });
        queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
        setOpen(false);
      },
      onError: () => toast({ title: "Error al eliminar miembre", variant: "destructive" }),
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={"Eliminar a " + memberName} className="text-primary">
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Eliminar a {memberName}</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción es permanente. Se eliminará la cuenta junto con sus votos, asistencias e historial. No se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => { e.preventDefault(); handleDelete(); }}
            disabled={deleteMember.isPending}
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function AttendanceHistoryDialog({ memberId, memberName }: { memberId: number, memberName: string }) {
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError, refetch } = useGetMemberAttendance(memberId, { query: { enabled: open, queryKey: getGetMemberAttendanceQueryKey(memberId) } });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">Asistencias</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Asistencias: {memberName}</DialogTitle>
        </DialogHeader>
        <div className="pt-2 max-h-96 overflow-y-auto">
          {isLoading ? (
            <p role="status">Cargando asistencias…</p>
          ) : isError ? (
            <div role="alert" className="space-y-3">
              <p>No se pudieron cargar las asistencias.</p>
              <Button variant="outline" onClick={() => void refetch()}>Reintentar</Button>
            </div>
          ) : data && data.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sesión</TableHead>
                  <TableHead>Lugar</TableHead>
                  <TableHead>Registro</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((a, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{a.sessionTitle}</TableCell>
                    <TableCell className="text-muted-foreground">{a.location || "Lugar sin registrar"}</TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">{new Date(a.timestamp).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="p-8 text-center text-muted-foreground">Sin asistencias registradas.</div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function UnidadesManager() {
  const [name, setName] = useState("");
  const { data: unidades, isLoading, isError, refetch } = useListUnidadesAcademicas({
    query: { queryKey: getListUnidadesAcademicasQueryKey() },
  });
  const createUnidad = useCreateUnidadAcademica();
  const deleteUnidad = useDeleteUnidadAcademica();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListUnidadesAcademicasQueryKey() });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    createUnidad.mutate(
      { data: { name: trimmed } },
      {
        onSuccess: () => {
          setName("");
          invalidate();
          toast({ title: "Unidad académica creada" });
        },
        onError: (err: any) =>
          toast({
            title: err?.status === 409 ? "Esa unidad ya existe" : "No se pudo crear la unidad",
            variant: "destructive",
          }),
      },
    );
  };

  const handleDelete = (id: number, unidadName: string) => {
    if (!confirm(`¿Eliminar la unidad académica "${unidadName}"?`)) return;
    deleteUnidad.mutate(
      { id },
      {
        onSuccess: () => {
          invalidate();
          toast({ title: "Unidad eliminada" });
        },
        onError: () => toast({ title: "No se pudo eliminar la unidad", variant: "destructive" }),
      },
    );
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">
          Catálogo usado para las palabras colectivas de consejeres.
        </p>
      </div>
      <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 text-sm font-medium">
          Nombre de la unidad académica
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 max-w-sm"
        />
        </label>
        <Button type="submit" disabled={createUnidad.isPending || !name.trim()}>
          <UserPlus className="h-4 w-4 mr-2" /> Agregar
        </Button>
      </form>
      {isLoading ? (
        <p role="status">Cargando unidades académicas…</p>
      ) : isError ? (
        <div role="alert" className="space-y-3">
          <p>No se pudieron cargar las unidades académicas.</p>
          <Button variant="outline" onClick={() => void refetch()}>Reintentar</Button>
        </div>
      ) : (unidades?.length ?? 0) === 0 ? (
        <div className="text-sm text-muted-foreground">Sin unidades académicas.</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {unidades?.map((u) => (
            <Badge key={u.id} variant="secondary" className="flex items-center gap-1.5 pl-3 pr-1 py-1">
              <span>{u.name}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={"Eliminar unidad " + u.name}
                className="min-h-11 min-w-11 text-primary"
                disabled={deleteUnidad.isPending}
                onClick={() => handleDelete(u.id, u.name)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

type SortKey = "displayName" | "username" | "group";

export default function AdminMembers() {
  const { data: members, isLoading, isError, refetch } = useListMembers({
    query: { refetchInterval: liveQueryInterval, queryKey: getListMembersQueryKey() },
  });
  const [sortKey, setSortKey] = useState<SortKey>("displayName");
  // Con casi cien integrantes, buscar es más frecuente que ordenar.
  const [search, setSearch] = useState("");

  const sortedMembers = useMemo(() => {
    if (!members) return [];
    const q = search.trim().toLowerCase();
    const arr = members.filter((m) =>
      !q ||
      m.displayName.toLowerCase().includes(q) ||
      m.username.toLowerCase().includes(q) ||
      (m.group ?? "").toLowerCase().includes(q) ||
      (m.faculty ?? "").toLowerCase().includes(q) ||
      (m.campus ?? "").toLowerCase().includes(q));
    arr.sort((a, b) => {
      const av = (sortKey === "group" ? a.group : a[sortKey]) ?? "";
      const bv = (sortKey === "group" ? b.group : b[sortKey]) ?? "";
      return av.localeCompare(bv, "es", { sensitivity: "base" });
    });
    return arr;
  }, [members, sortKey, search]);

  return (
    <AppLayout>
      <div className="space-y-8">
        <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Integrantes del pleno</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              {members && members.filter((m) => m.active).length + " activos de " + members.length + ". "}
              Las altas y bajas no afectan sesiones ya creadas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RegularSpeakersDialog />
            <AddMemberDialog />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-56">
            <Label htmlFor="member-search">Buscar integrantes</Label>
            <Input
              id="member-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, usuario, facultad o grupo…"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="member-sort">Ordenar por</Label>
            <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
              <SelectTrigger id="member-sort" className="mt-1 min-h-11 w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="displayName">Nombre</SelectItem>
                <SelectItem value="username">Usuario</SelectItem>
                <SelectItem value="group">Grupo</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {search && (
            <span className="text-xs tabular-nums text-muted-foreground">
              {sortedMembers.length} resultado{sortedMembers.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        <div className="border-y border-border">
          {isLoading ? (
            <p role="status" className="py-3">Cargando integrantes…</p>
          ) : isError && !members ? (
            <div role="alert" className="space-y-3 py-3">
              <p>No se pudo cargar la nómina de integrantes.</p>
              <Button variant="outline" onClick={() => void refetch()}>Reintentar</Button>
            </div>
          ) : sortedMembers.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Facultad/Grupo/Campus</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Ponderación</TableHead>
                  <TableHead className="text-right">Ponderación alt.</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedMembers.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.displayName}</TableCell>
                    <TableCell>{member.username}</TableCell>
                    <TableCell>
                      {member.faculty && <Badge variant="outline" className="mr-1">{member.faculty}</Badge>}
                      {member.group && <Badge variant="secondary" className="mr-1 gap-1"><ShapeMark estamento={estamentoOf(member.group)} />{member.group}</Badge>}
                      {member.campus && <Badge variant="outline">Campus {member.campus}</Badge>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={member.rol === "admin" ? "default" : "secondary"}>
                        {member.rol === "admin" ? "Admin" : "Miembre"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {member.rol === "admin" ? (
                        <span className="text-muted-foreground">No aplica</span>
                      ) : member.active ? (
                        <Badge variant="outline">Habilitada</Badge>
                      ) : (
                        <Badge variant="outline">Inhabilitada</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {member.rol === "admin" ? "No aplica" : member.group === "Consejeros FECh" ? (
                        <span className="tabular-nums" title="Automática: 45 puntos repartidos en partes iguales entre las consejerías activas">
                          {member.votingWeight.toFixed(4)}
                        </span>
                      ) : (
                        <EditableWeight memberId={member.id} name={member.displayName} initialWeight={member.votingWeight} field="votingWeight" />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {member.rol === "admin" ? "No aplica" : (
                        <EditableWeight memberId={member.id} name={member.displayName} initialWeight={member.votingWeightAlt} field="votingWeightAlt" />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <AttendanceHistoryDialog memberId={member.id} memberName={member.displayName} />
                        {member.rol !== "admin" && <EditMemberDialog member={member} />}
                        <ResetPasswordDialog memberId={member.id} memberName={member.displayName} />
                        {member.rol !== "admin" && <ToggleActiveDialog member={member} />}
                        {member.rol !== "admin" && (
                          <DeleteMemberDialog memberId={member.id} memberName={member.displayName} />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="py-3 text-sm text-muted-foreground">
              {search ? "No hay coincidencias. Prueba con otra búsqueda." : "No hay integrantes. Usa «Agregar miembre» para crear una cuenta."}
            </p>
          )}
        </div>

        {/* Catálogo de unidades: mantenimiento ocasional. Antes estaba sobre la
            nómina, ocupando espacio permanente en la pantalla que más se usa. */}
        <details className="border">
          <summary className="min-h-11 cursor-pointer px-3 py-3 hover:bg-muted">
            <h2 className="inline text-xl font-bold">Unidades académicas</h2>
          </summary>
          <div className="border-t p-4">
            <UnidadesManager />
          </div>
        </details>
      </div>
    </AppLayout>
  );
}
