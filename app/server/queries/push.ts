import { eq, and } from "drizzle-orm";
import { getDb } from "./connection";
import { pushSubscriptions } from "@db/schema";

export async function getSubscriptionsBySalon(salonId: number) {
  const db = getDb();
  return db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.salonId, salonId));
}

export async function getSubscriptionByEndpoint(endpoint: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, endpoint))
    .limit(1);
  return rows[0] ?? null;
}

export async function createPushSubscription(data: {
  salonId: number;
  userId: number;
  endpoint: string;
  p256dh: string;
  auth: string;
}) {
  const db = getDb();
  // evita duplicatas: se o endpoint já existe, atualiza o usuário/salão.
  // Só reatribui se for o mesmo usuário OU se as chaves do navegador batem
  // (prova de que é o mesmo aparelho, ex.: tablet compartilhado). Antes,
  // quem conhecesse o endereço de outro usuário o "sequestrava".
  const existing = await getSubscriptionByEndpoint(data.endpoint);
  if (existing) {
    const sameDevice =
      existing.userId === data.userId ||
      (existing.p256dh === data.p256dh && existing.auth === data.auth);
    if (!sameDevice) return [];
    return db
      .update(pushSubscriptions)
      .set({
        salonId: data.salonId,
        userId: data.userId,
        p256dh: data.p256dh,
        auth: data.auth,
      })
      .where(eq(pushSubscriptions.id, existing.id))
      .returning();
  }
  return db.insert(pushSubscriptions).values(data).returning();
}

export async function deletePushSubscription(endpoint: string, userId: number) {
  const db = getDb();
  return db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.endpoint, endpoint),
        eq(pushSubscriptions.userId, userId)
      )
    );
}
