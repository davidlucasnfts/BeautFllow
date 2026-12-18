import { useMemo, useState } from "react";
import { trpc } from "@/providers/trpc";
import { useSalon } from "@/providers/useSalon";
import { Button } from "@/components/ui/button";
import { getSegmentLabel } from "@contracts/segment-labels";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Plus,
  Phone,
  Users,
  Edit3,
  ShieldCheck,
} from "lucide-react";
import WhatsAppIcon from "@/components/icons/WhatsAppIcon";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import ConfirmDeleteDialog from "@/components/ConfirmDeleteDialog";
import { onlyText, maskPhoneBR } from "@/lib/input-masks";
import DatePicker from "@/components/DatePicker";
import ClientExpandedSection from "@/components/clients/ClientExpandedSection";
import { inkOn, getSegmentPalette } from "@contracts/segment-palettes";

const segmentColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  active: "bg-emerald-100 text-emerald-700",
  vip: "bg-amber-100 text-amber-700",
  at_risk: "bg-rose-100 text-rose-700",
  inactive: "bg-slate-100 text-slate-700",
};

const segmentLabels = {
  new: "Novo",
  active: "Ativo",
  vip: "VIP",
  at_risk: "Sumindo",
  inactive: "Inativo",
} as const;

const SEGMENT_KEYS = Object.keys(segmentLabels) as Array<
  keyof typeof segmentLabels
>;

export default function Clients() {
  const { salon } = useSalon();
  const segmentLabel = (key: Parameters<typeof getSegmentLabel>[1]) =>
    salon
      ? getSegmentLabel(salon.segment, key)
      : getSegmentLabel("beauty_salon", key);
  const palette = getSegmentPalette(salon?.segment ?? "beauty_salon");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    birthDate: "",
    notes: "",
    tags: "",
    segment: "",
    consentGiven: false,
  });

  const utils = trpc.useUtils();
  const {
    data: clients,
    isLoading,
    isError,
  } = trpc.customer.list.useQuery(
    { salonId: salon?.id ?? 0 },
    { enabled: !!salon }
  );

  const createMutation = trpc.customer.create.useMutation({
    onSuccess: () => {
      utils.customer.list.invalidate();
      setOpen(false);
      resetForm();
      toast.success(`${segmentLabel("client")} cadastrado com sucesso`);
    },
    onError: e => toast.error(e.message),
  });

  const updateMutation = trpc.customer.update.useMutation({
    onSuccess: () => {
      utils.customer.list.invalidate();
      setOpen(false);
      setEditing(null);
      resetForm();
      toast.success(`${segmentLabel("client")} atualizado`);
    },
    onError: e => toast.error(e.message),
  });

  const deleteMutation = trpc.customer.delete.useMutation({
    onSuccess: () => {
      utils.customer.list.invalidate();
      setSelectedId(null);
      setDeleteTarget(null);
      toast.success(`${segmentLabel("client")} apagado dos registros`);
    },
    onError: e => toast.error(e.message),
  });

  const [filterMissingBirthday, setFilterMissingBirthday] = useState(false);

  const filtered = search
    ? clients?.filter(
        c =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.phone.includes(search)
      )
    : clients;

  const displayed = useMemo(() => {
    if (!filterMissingBirthday) return filtered;
    return filtered?.filter(c => !c.birthDate) ?? [];
  }, [filtered, filterMissingBirthday]);

  const missingBirthdayCount =
    clients?.filter(c => !c.birthDate).length ?? 0;

  function resetForm() {
    setForm({
      name: "",
      phone: "",
      birthDate: "",
      notes: "",
      tags: "",
      segment: "",
      consentGiven: false,
    });
  }

  function handleEdit(client: NonNullable<typeof clients>[number]) {
    setEditing(client.id);
    setForm({
      name: client.name,
      phone: client.phone,
      birthDate: client.birthDate ?? "",
      notes: client.notes ?? "",
      tags: client.tags ?? "",
      // só pré-seleciona status manual se o dono já tiver escolhido na mão
      segment: client.segmentManual ? client.segment : "",
      consentGiven: client.consentGiven,
    });
    setOpen(true);
  }

  function handleSubmit() {
    if (!salon) return;
    const { segment, ...payload } = form;
    if (editing) {
      // "" = volta pro automático; status escolhido = manual
      const statusPatch = segment
        ? {
            segment: segment as (typeof SEGMENT_KEYS)[number],
            segmentManual: true,
          }
        : { segmentManual: false };
      updateMutation.mutate({
        id: editing,
        salonId: salon.id,
        ...payload,
        ...statusPatch,
      });
    } else {
      createMutation.mutate({
        salonId: salon.id,
        ...payload,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {segmentLabel("client")}s
          </h1>
          <p className="text-muted-foreground">
            Toda a ficha dos seus clientes: contatos, atendimentos e histórico
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                setEditing(null);
                resetForm();
              }}
              className="shrink-0 gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" /> Novo{" "}
              {segmentLabel("client").toLowerCase()}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
            <DialogHeader className="shrink-0">
              <DialogTitle>
                {editing
                  ? `Editar ${segmentLabel("client").toLowerCase()}`
                  : `Novo ${segmentLabel("client").toLowerCase()}`}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4 overflow-y-auto min-h-0">
              <div className="grid gap-2">
                <Label>Nome *</Label>
                <Input
                  value={form.name}
                  onChange={e =>
                    setForm({ ...form, name: onlyText(e.target.value) })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label>Telefone (WhatsApp) *</Label>
                <Input
                  value={form.phone}
                  onChange={e =>
                    setForm({ ...form, phone: maskPhoneBR(e.target.value) })
                  }
                  placeholder="(11) 99999-9999"
                  inputMode="numeric"
                />
              </div>
              <div className="grid gap-2">
                <Label>Data Nascimento</Label>
                <div className="flex gap-2">
                  <DatePicker
                    value={form.birthDate}
                    onChange={iso => setForm({ ...form, birthDate: iso })}
                    placeholder="Selecione"
                    toDate={new Date()}
                    className="flex-1"
                  />
                  {editing && form.birthDate && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setForm({ ...form, birthDate: "" })}
                    >
                      Limpar
                    </Button>
                  )}
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Observações / Alergias</Label>
                <Input
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label>Tags</Label>
                <Input
                  value={form.tags}
                  onChange={e => setForm({ ...form, tags: e.target.value })}
                  placeholder="Ex: loiro, corte curto"
                />
              </div>
              <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                <Checkbox
                  id="consent-given"
                  checked={form.consentGiven}
                  onCheckedChange={checked =>
                    setForm({ ...form, consentGiven: checked === true })
                  }
                  className="mt-0.5"
                />
                <div className="grid gap-0.5">
                  <Label
                    htmlFor="consent-given"
                    className="text-sm font-medium leading-none cursor-pointer"
                  >
                    Cliente autoriza o uso dos dados (LGPD)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Marque quando o cliente aceitar, no balcão, o uso dos dados
                    para agendamento e histórico.
                  </p>
                </div>
              </div>
              {editing && (
                <div className="grid gap-2">
                  <Label>Status</Label>
                  <Select
                    value={form.segment || "auto"}
                    onValueChange={v =>
                      setForm({ ...form, segment: v === "auto" ? "" : v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Automático" />
                    </SelectTrigger>
                    <SelectContent className="z-[60]">
                      <SelectItem value="auto">
                        Automático (regras do sistema)
                      </SelectItem>
                      {SEGMENT_KEYS.map(key => (
                        <SelectItem key={key} value={key}>
                          {segmentLabels[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    No automático, o status é calculado pelas regras definidas
                    em Configurações.
                  </p>
                </div>
              )}
            </div>
            <DialogFooter className="shrink-0">
              <DialogClose asChild>
                <Button variant="outline">Cancelar</Button>
              </DialogClose>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                Salvar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-2">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome ou telefone..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="max-w-sm"
        />
        {filterMissingBirthday && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setFilterMissingBirthday(false)}
          >
            Limpar filtro
          </Button>
        )}
      </div>

      {missingBirthdayCount > 0 && !filterMissingBirthday && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <p>
            🎂 {missingBirthdayCount}{" "}
            {missingBirthdayCount === 1 ? "cliente" : "clientes"} sem data de
            nascimento — complete para campanhas de aniversário.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            onClick={() => setFilterMissingBirthday(true)}
          >
            Ver
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border bg-card divide-y overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[76px] w-full rounded-none bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <div className="text-center py-20 text-muted-foreground">
          <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>Falha ao carregar. Atualize a página.</p>
        </div>
      ) : displayed && displayed.length > 0 ? (
        <div className="rounded-xl border bg-card divide-y overflow-hidden">
          {displayed.map(client => {
            const expanded = selectedId === client.id;
            return (
              <div
                key={client.id}
                className={`cursor-pointer transition-colors ${
                  expanded ? "bg-primary/5" : "hover:bg-blue-50/50"
                }`}
                onClick={() => setSelectedId(expanded ? null : client.id)}
              >
                <div className="px-4 py-2.5">
                  <div className="flex items-center gap-x-3">
                    <div
                      className="h-9 w-9 rounded-full flex items-center justify-center shrink-0 text-sm font-bold"
                      style={{
                        backgroundColor: `${palette.primary}2E`,
                        color: inkOn(palette.primary),
                      }}
                    >
                      {client.name.trim().charAt(0).toLocaleUpperCase("pt-BR")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium break-words">{client.name}</p>
                      <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                        <Phone className="h-3 w-3 shrink-0" />
                        <span className="truncate">{client.phone}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge
                        variant="secondary"
                        className={segmentColors[client.segment] + " text-[10px]"}
                      >
                        {segmentLabels[client.segment]}
                      </Badge>
                      {client.consentGiven && (
                        <Badge
                          variant="secondary"
                          className="bg-emerald-100 text-emerald-700 text-[10px]"
                        >
                          <ShieldCheck className="w-3 h-3 mr-0.5" />
                          Dados autorizados
                        </Badge>
                      )}
                      {!client.birthDate && (
                        <Badge
                          variant="secondary"
                          className="bg-amber-100 text-amber-700 text-[10px]"
                        >
                          Sem nascimento
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-row items-center gap-1.5 mt-2.5">
                    <a
                      href={`https://wa.me/55${client.phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      title={`Chamar ${client.name} no WhatsApp`}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-green-600 text-white hover:bg-green-700 transition-colors"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        handleEdit(client);
                      }}
                      className="flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-md border transition-colors border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                  </div>
                </div>
                {expanded && salon && (
                  <ClientExpandedSection
                    client={client}
                    salonId={salon.id}
                    deleteLabel={`Excluir ${segmentLabel("client")}`}
                    onDelete={() =>
                      setDeleteTarget({ id: client.id, name: client.name })
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>Nenhum cliente encontrado.</p>
          <p className="text-sm">Cadastre seu primeiro cliente para começar.</p>
        </div>
      )}

      <ConfirmDeleteDialog
        open={!!deleteTarget}
        onOpenChange={open => !open && setDeleteTarget(null)}
        itemType={segmentLabel("client")}
        itemName={deleteTarget?.name ?? ""}
        onConfirm={() => {
          if (salon && deleteTarget) {
            deleteMutation.mutate({
              id: deleteTarget.id,
              salonId: salon.id,
            });
          }
        }}
      />
    </div>
  );
}
