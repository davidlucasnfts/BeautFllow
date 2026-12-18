import { useState, useMemo } from "react";
import { trpc } from "@/providers/trpc";
import { useSalon } from "@/providers/useSalon";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DollarSign, Trash2 } from "lucide-react";
import { moneyBRToDot, moneyDotToBR, maskMoneyBR } from "@/lib/input-masks";
import DatePicker from "@/components/DatePicker";
import { paymentLabels } from "./FinancialRecordExpanded";
import ConfirmDeleteDialog from "@/components/ConfirmDeleteDialog";

function formatBRL(value: string | number) {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

const PAYMENT_OPTIONS = [
  { value: "pix", label: "Pix" },
  { value: "cash", label: "Dinheiro" },
  { value: "credit_card", label: "Cartão de crédito" },
  { value: "debit_card", label: "Cartão de débito" },
];

type ProfessionalOption = {
  id: number;
  name: string;
  commissionRate: string;
};

interface CommissionsViewProps {
  /** não é mais necessário — profissionais vêm do resumo do backend */
}

export default function CommissionsView(_props: CommissionsViewProps) {
  const { salon } = useSalon();
  const utils = trpc.useUtils();
  const [anchor, setAnchor] = useState(new Date());
  const [open, setOpen] = useState(false);
  const [selectedPro, setSelectedPro] = useState<ProfessionalOption | null>(null);

  const range = useMemo(
    () => ({
      fromDate: format(startOfMonth(anchor), "yyyy-MM-dd"),
      toDate: format(endOfMonth(anchor), "yyyy-MM-dd"),
    }),
    [anchor]
  );

  const { data: summary, isLoading } = trpc.commission.summary.useQuery(
    { salonId: salon?.id ?? 0, ...range },
    { enabled: !!salon }
  );

  const [professionalFilter, setProfessionalFilter] = useState<number | "all">(
    "all"
  );

  const [showIdle, setShowIdle] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<{
    id: number;
    label: string;
  } | null>(null);

  // quem tem saldo a pagar vem primeiro, depois quem teve movimento no mês
  const sortedSummary = useMemo(
    () =>
      [...(summary ?? [])].sort(
        (a, b) =>
          Number(b.balance) - Number(a.balance) ||
          Number(b.totalCommission) - Number(a.totalCommission) ||
          a.name.localeCompare(b.name, "pt-BR")
      ),
    [summary]
  );

  const hasActivity = (pro: (typeof sortedSummary)[number]) =>
    Number(pro.totalCommission) !== 0 ||
    Number(pro.totalPaid) !== 0 ||
    Number(pro.balance) !== 0;

  const filteredSummary = useMemo(
    () =>
      professionalFilter === "all"
        ? sortedSummary
        : sortedSummary.filter(
            pro => pro.professionalId === professionalFilter
          ),
    [sortedSummary, professionalFilter]
  );

  // em "Todos", profissionais sem nenhum movimento ficam recolhidos
  const idleCount =
    professionalFilter === "all"
      ? filteredSummary.filter(pro => !hasActivity(pro)).length
      : 0;
  const visibleSummary =
    professionalFilter === "all" && !showIdle
      ? filteredSummary.filter(hasActivity)
      : filteredSummary;

  const { data: payments, isLoading: paymentsLoading } =
    trpc.commission.payments.useQuery(
      {
        salonId: salon?.id ?? 0,
        ...range,
        professionalId:
          professionalFilter === "all" ? undefined : professionalFilter,
      },
      { enabled: !!salon }
    );

  const deletePaymentMutation = trpc.commission.deletePayment.useMutation({
    onSuccess: () => {
      toast.success("Pagamento excluído");
      utils.commission.summary.invalidate();
      utils.commission.payments.invalidate();
    },
    onError: e => toast.error(e.message),
  });

  function handlePay(pro: NonNullable<typeof summary>[number]) {
    setSelectedPro({
      id: pro.professionalId,
      name: pro.name,
      commissionRate: pro.commissionRate,
    });
    setOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Comissões do mês</h2>
          <p className="text-sm text-muted-foreground">
            Valores devidos e pagamentos já feitos
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* chips de filtro por profissional (padrão dos filtros da agenda) */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setProfessionalFilter("all")}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                professionalFilter === "all"
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background hover:bg-accent"
              }`}
            >
              Todos
            </button>
            {sortedSummary.map(pro => (
              <button
                key={pro.professionalId}
                type="button"
                onClick={() => setProfessionalFilter(pro.professionalId)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  professionalFilter === pro.professionalId
                    ? "bg-primary text-primary-foreground"
                    : "border bg-background hover:bg-accent"
                }`}
              >
                {pro.name}
              </button>
            ))}
          </div>
          <DatePicker
            value={format(startOfMonth(anchor), "yyyy-MM-dd")}
            onChange={iso => setAnchor(new Date(`${iso}T00:00:00`))}
            onMonthChange={iso => setAnchor(new Date(`${iso}T00:00:00`))}
            hideSelectedDay
            label={format(anchor, "MMMM 'de' yyyy", { locale: ptBR })}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 bg-muted" />
          ))}
        </div>
      ) : filteredSummary.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <p>
            {summary && summary.length > 0
              ? "Nenhum profissional para o filtro escolhido."
              : "Nenhum profissional cadastrado para calcular comissões."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
        {visibleSummary.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <p>Nenhuma comissão ou pagamento neste mês.</p>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleSummary.map(pro => (
            <Card key={pro.professionalId} className="h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-medium">
                  {pro.name}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Comissão {Number(pro.commissionRate)}%
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Devido</p>
                    <p className="font-semibold">
                      {formatBRL(pro.totalCommission)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Pago</p>
                    <p className="font-semibold">
                      {formatBRL(pro.totalPaid)}
                    </p>
                  </div>
                </div>
                <div className="rounded-md bg-muted px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      {Number(pro.balance) < 0 ? "Pago adiantado" : "A pagar"}
                    </span>
                    <span
                      className={`font-bold ${
                        Number(pro.balance) > 0
                          ? "text-amber-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {formatBRL(Math.abs(Number(pro.balance)))}
                    </span>
                  </div>
                  {Number(pro.balance) > 0 &&
                    Math.abs(
                      Number(pro.balance) -
                        (Number(pro.totalCommission) - Number(pro.totalPaid))
                    ) >= 0.01 && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Inclui saldo de meses anteriores
                      </p>
                    )}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={Number(pro.balance) <= 0}
                  onClick={() => handlePay(pro)}
                >
                  <DollarSign className="mr-1.5 h-4 w-4" />
                  {Number(pro.balance) > 0 ? "Pagar" : "Em dia"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
        {idleCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-muted-foreground"
            onClick={() => setShowIdle(v => !v)}
          >
            {showIdle
              ? "Ocultar profissionais sem movimento"
              : `Mostrar ${idleCount} ${
                  idleCount === 1 ? "profissional" : "profissionais"
                } sem movimento no mês`}
          </Button>
        )}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Pagamentos de {format(anchor, "MMMM", { locale: ptBR })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {paymentsLoading ? (
            <Skeleton className="h-32 w-full bg-muted" />
          ) : (payments ?? []).length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <p>Nenhum pagamento registrado neste mês.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Profissional</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Forma</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="w-10">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments?.map(p => (
                    <TableRow key={p.id}>
                      <TableCell>{p.professionalName}</TableCell>
                      <TableCell>
                        {new Date(`${p.paidAt}T00:00:00`).toLocaleDateString(
                          "pt-BR"
                        )}
                      </TableCell>
                      <TableCell>
                        {paymentLabels[
                          p.paymentMethod as keyof typeof paymentLabels
                        ] ?? p.paymentMethod}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatBRL(p.amount)}
                      </TableCell>
                      <TableCell className="w-10 p-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-red-600"
                          aria-label={`Excluir pagamento de ${p.professionalName}`}
                          onClick={() =>
                            setPaymentToDelete({
                              id: p.id,
                              label: `${formatBRL(p.amount)} para ${p.professionalName}`,
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDeleteDialog
        open={!!paymentToDelete}
        onOpenChange={v => !v && setPaymentToDelete(null)}
        itemType="pagamento"
        itemName={paymentToDelete?.label ?? ""}
        onConfirm={() => {
          if (salon && paymentToDelete) {
            deletePaymentMutation.mutate({
              id: paymentToDelete.id,
              salonId: salon.id,
            });
          }
          setPaymentToDelete(null);
        }}
      />

      {selectedPro && (
        <PaymentDialog
          // key: reabre o formulário com o saldo do profissional escolhido
          key={`${selectedPro.id}-${summary?.find(s => s.professionalId === selectedPro.id)?.balance}`}
          open={open}
          onOpenChange={setOpen}
          professional={selectedPro}
          balance={
            summary?.find(s => s.professionalId === selectedPro.id)?.balance ??
            "0.00"
          }
          onSuccess={() => {
            utils.commission.summary.invalidate();
            utils.commission.payments.invalidate();
          }}
        />
      )}
    </div>
  );
}

function PaymentDialog({
  open,
  onOpenChange,
  professional,
  balance,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  professional: ProfessionalOption;
  balance: string;
  onSuccess: () => void;
}) {
  const { salon } = useSalon();
  const [amount, setAmount] = useState(() => moneyDotToBR(balance));
  const [paymentMethod, setPaymentMethod] = useState("pix");
  const [paidAt, setPaidAt] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");

  const payMutation = trpc.commission.pay.useMutation({
    onSuccess: () => {
      toast.success("Pagamento registrado");
      onSuccess();
      onOpenChange(false);
    },
    onError: e => toast.error(e.message),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!salon) return;
    const dot = moneyBRToDot(amount);
    if (Number(dot) <= 0) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    payMutation.mutate({
      salonId: salon.id,
      professionalId: professional.id,
      amount: dot,
      paymentMethod: paymentMethod as
        | "pix"
        | "cash"
        | "credit_card"
        | "debit_card",
      paidAt,
      notes: notes || undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle>Pagar {professional.name}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <div className="space-y-4 overflow-y-auto min-h-0">
            <div className="space-y-1.5">
              <Label>Valor</Label>
              <Input
                inputMode="numeric"
                value={amount}
                onChange={e => setAmount(maskMoneyBR(e.target.value, 7))}
                placeholder="0,00"
              />
              <p className="text-xs text-muted-foreground">
                Saldo em aberto: {formatBRL(balance)}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Forma de pagamento</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Data do pagamento</Label>
              <Input
                type="date"
                value={paidAt}
                onChange={e => setPaidAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Observações</Label>
              <Input
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </div>

          <DialogFooter className="shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={payMutation.isPending}>
              {payMutation.isPending ? "Salvando..." : "Confirmar pagamento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
