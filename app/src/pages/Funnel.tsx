import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

const STEPS = [
  { key: "homeVisits", label: "Visitas na página inicial" },
  { key: "signupVisits", label: "Abriram o cadastro" },
  { key: "accounts", label: "Criaram conta" },
  { key: "salons", label: "Criaram o estabelecimento" },
  { key: "firstBookings", label: "Fizeram o 1º agendamento" },
] as const;

type StepKey = (typeof STEPS)[number]["key"];

function pct(part: number, total: number) {
  if (!total) return "—";
  return `${Math.round((part / total) * 100)}%`;
}

function formatWeek(iso: string) {
  const start = new Date(`${iso}T00:00:00`);
  return start.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Funil do sistema: só o administrador (David) vê. */
export default function Funnel() {
  const { data, isLoading, error } = trpc.funnel.summary.useQuery(undefined, {
    retry: false,
  });

  if (error) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p>Esta página é só para o administrador do sistema.</p>
      </div>
    );
  }

  const totals = STEPS.map(step => ({
    ...step,
    value: (data?.weeks ?? []).reduce((sum, w) => sum + w[step.key as StepKey], 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold">Funil</h1>
        <p className="text-sm text-muted-foreground">
          Últimas 8 semanas: da visita ao primeiro agendamento. Visitas são
          contadas sem cookie e sem identificar ninguém.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full bg-muted" />
      ) : (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Resumo do período</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {totals.map((step, i) => {
                const prev = i > 0 ? totals[i - 1].value : 0;
                const width = totals[0].value
                  ? Math.max(2, (step.value / totals[0].value) * 100)
                  : step.value
                    ? 100
                    : 2;
                return (
                  <div key={step.key} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span>{step.label}</span>
                      <span className="font-semibold tabular-nums">
                        {step.value}
                        {i > 0 && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {pct(step.value, prev)} da etapa anterior
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div
                        className="h-2 rounded-full bg-primary"
                        style={{ width: `${Math.min(width, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <p className="pt-2 text-sm text-muted-foreground">
                Tempo até o 1º agendamento (mediana):{" "}
                <span className="font-medium text-foreground">
                  {data?.medianDaysToFirstBooking == null
                    ? "—"
                    : `${data.medianDaysToFirstBooking.toLocaleString("pt-BR")} dia(s)`}
                </span>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Por semana</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Semana de</TableHead>
                      <TableHead className="text-right">Visitas</TableHead>
                      <TableHead className="text-right">Cadastro</TableHead>
                      <TableHead className="text-right">Contas</TableHead>
                      <TableHead className="text-right">Estab.</TableHead>
                      <TableHead className="text-right">1º agend.</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.weeks.map(w => (
                      <TableRow key={w.weekStart}>
                        <TableCell>{formatWeek(w.weekStart)}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.homeVisits}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.signupVisits}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.accounts}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.salons}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.firstBookings}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                A contagem de visitas começou em 18/12/2026; semanas anteriores
                mostram só cadastros e agendamentos.
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
