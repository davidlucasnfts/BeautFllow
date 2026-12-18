import {
  pgTable,
  pgEnum,
  serial,
  varchar,
  text,
  timestamp,
  bigint,
  decimal,
  boolean,
  date,
  time,
  integer,
  jsonb,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";

// ==========================================
// Enums
// ==========================================
export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
export const planEnum = pgEnum("plan", [
  "free",
  "essential",
  "pro",
  "business",
]);
export const salonUserRoleEnum = pgEnum("salon_user_role", [
  "owner",
  "admin",
  "professional",
  "receptionist",
]);
export const clientSegmentEnum = pgEnum("client_segment", [
  "new",
  "active",
  "vip",
  "at_risk",
  "inactive",
]);
export const appointmentStatusEnum = pgEnum("appointment_status", [
  "scheduled",
  "confirmed",
  "checked_in",
  "in_progress",
  "completed",
  "no_show",
  "cancelled",
]);
export const followUpStatusEnum = pgEnum("follow_up_status", [
  "pending",
  "scheduled",
  "dismissed",
]);
export const bookingSourceEnum = pgEnum("booking_source", [
  "online",
  "whatsapp",
  "phone",
  "walk_in",
  "staff",
]);
export const communicationChannelEnum = pgEnum("communication_channel", [
  "whatsapp",
  "sms",
  "email",
  "phone",
  "in_app",
]);
export const communicationDirectionEnum = pgEnum("communication_direction", [
  "outbound",
  "inbound",
]);
export const communicationTypeEnum = pgEnum("communication_type", [
  "confirmation",
  "reminder",
  "check_in",
  "post_care",
  "reactivation",
  "campaign",
  "manual",
]);
export const communicationStatusEnum = pgEnum("communication_status", [
  "pending",
  "sent",
  "delivered",
  "read",
  "failed",
]);
export const recordTypeEnum = pgEnum("record_type", [
  "service",
  "product",
  "package",
  "refund",
  "expense",
  "other",
]);
export const paymentMethodEnum = pgEnum("payment_method", [
  "pix",
  "credit_card",
  "debit_card",
  "cash",
  "other",
]);
export const salonSegmentEnum = pgEnum("salon_segment", [
  "beauty_salon",
  "barbershop",
  "aesthetic_clinic",
]);
export const inviteStatusEnum = pgEnum("invite_status", [
  "pending",
  "accepted",
  "cancelled",
]);

// ==========================================
// Core Users (OAuth-authenticated)
// ==========================================
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: userRoleEnum("role").default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

// ==========================================
// Local Auth (email + password)
// ==========================================
export const localUsers = pgTable("local_users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }),
  role: userRoleEnum("role").default("user").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("last_sign_in_at").defaultNow().notNull(),
});

export type LocalUser = typeof localUsers.$inferSelect;
export type InsertLocalUser = typeof localUsers.$inferInsert;

// ==========================================
// Password Reset Tokens (esqueci a senha)
// ==========================================
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: serial("id").primaryKey(),
    userId: integer("userId").notNull(),
    tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    usedAt: timestamp("usedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userIdx: index("password_reset_tokens_user_idx").on(table.userId),
  })
);

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = typeof passwordResetTokens.$inferInsert;

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ==========================================
// Salons (Tenants)
// ==========================================
export const salons = pgTable("salons", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  segment: salonSegmentEnum("segment").default("beauty_salon").notNull(),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 320 }),
  address: text("address"),
  city: varchar("city", { length: 100 }),
  state: varchar("state", { length: 50 }),
  logoUrl: text("logoUrl"),
  plan: planEnum("plan").default("free").notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  settings: text("settings"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type Salon = typeof salons.$inferSelect;
export type InsertSalon = typeof salons.$inferInsert;

// ==========================================
// Salon Users (RBAC per tenant)
// ==========================================
export const salonUsers = pgTable(
  "salon_users",
  {
    id: serial("id").primaryKey(),
    userId: bigint("userId", { mode: "number" }).notNull(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    role: salonUserRoleEnum("role").default("professional").notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userSalonIdx: index("user_salon_idx").on(table.userId, table.salonId),
    salonIdx: index("salon_users_salon_idx").on(table.salonId),
    userIdUnique: uniqueIndex("salon_users_user_id_key").on(table.userId),
  })
);

export type SalonUser = typeof salonUsers.$inferSelect;
export type InsertSalonUser = typeof salonUsers.$inferInsert;

// ==========================================
// Salon Invites (convites de equipe)
// ==========================================
export const salonInvites = pgTable(
  "salon_invites",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    role: salonUserRoleEnum("role").default("professional").notNull(),
    token: varchar("token", { length: 36 }).notNull().unique(),
    status: inviteStatusEnum("status").default("pending").notNull(),
    invitedBy: bigint("invitedBy", { mode: "number" }).notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("salon_invites_salon_idx").on(table.salonId),
    tokenIdx: index("salon_invites_token_idx").on(table.token),
    statusIdx: index("salon_invites_status_idx").on(table.status),
  })
);

export type SalonInvite = typeof salonInvites.$inferSelect;
export type InsertSalonInvite = typeof salonInvites.$inferInsert;

// ==========================================
// Clients (CRM)
// ==========================================
export const clients = pgTable(
  "clients",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 50 }).notNull(),
    birthDate: date("birthDate"),
    notes: text("notes"),
    tags: text("tags"),
    segment: clientSegmentEnum("segment").default("new").notNull(),
    segmentManual: boolean("segmentManual").default(false).notNull(),
    lastVisitAt: timestamp("lastVisitAt"),
    totalVisits: integer("totalVisits").default(0).notNull(),
    totalSpent: decimal("totalSpent", { precision: 12, scale: 2 })
      .default("0.00")
      .notNull(),
    consentGiven: boolean("consentGiven").default(false).notNull(),
    consentGivenAt: timestamp("consentGivenAt"),
    lgpdAnonymized: boolean("lgpdAnonymized").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  table => ({
    salonIdx: index("clients_salon_idx").on(table.salonId),
    phoneIdx: index("clients_phone_idx").on(table.phone),
    segmentIdx: index("clients_segment_idx").on(table.segment),
  })
);

export type Client = typeof clients.$inferSelect;
export type InsertClient = typeof clients.$inferInsert;

// ==========================================
// Services Catalog
// ==========================================
export const services = pgTable(
  "services",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    category: varchar("category", { length: 100 }),
    durationMinutes: integer("durationMinutes").notNull(),
    price: decimal("price", { precision: 10, scale: 2 }).notNull(),
    color: varchar("color", { length: 7 }).default("#6366f1"),
    isActive: boolean("isActive").default(true).notNull(),
    requiresConsent: boolean("requiresConsent").default(false).notNull(),
    preCareInstructions: text("preCareInstructions"),
    postCareInstructions: text("postCareInstructions"),
    /** Dias até sugerir o retorno (0 = não sugere) */
    followUpDays: integer("followUpDays").default(0).notNull(),
    /** Serviço sugerido no retorno; null = o mesmo serviço */
    followUpServiceId: bigint("followUpServiceId", { mode: "number" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  table => ({
    salonIdx: index("services_salon_idx").on(table.salonId),
  })
);

export type Service = typeof services.$inferSelect;
export type InsertService = typeof services.$inferInsert;

// ==========================================
// Professionals
// ==========================================
export const professionals = pgTable(
  "professionals",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 320 }),
    phone: varchar("phone", { length: 50 }),
    bio: text("bio"),
    color: varchar("color", { length: 7 }).default("#10b981"),
    commissionRate: decimal("commissionRate", {
      precision: 5,
      scale: 2,
    }).default("0.00"),
    workingHours: text("workingHours"),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  table => ({
    salonIdx: index("professionals_salon_idx").on(table.salonId),
  })
);

export type Professional = typeof professionals.$inferSelect;
export type InsertProfessional = typeof professionals.$inferInsert;

// ==========================================
// Appointments
// ==========================================

/** Snapshot de serviço adicional feito no atendimento (sobrevive a edição/exclusão do serviço) */
export type AppointmentExtraService = {
  id: number;
  name: string;
  price: string;
  durationMinutes: number;
};

export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    clientId: bigint("clientId", { mode: "number" }).notNull(),
    serviceId: bigint("serviceId", { mode: "number" }).notNull(),
    extraServices: jsonb("extraServices")
      .$type<AppointmentExtraService[]>()
      .default([])
      .notNull(),
    professionalId: bigint("professionalId", { mode: "number" }),
    appointmentDate: date("appointmentDate").notNull(),
    startTime: time("startTime").notNull(),
    endTime: time("endTime"),
    status: appointmentStatusEnum("status").default("scheduled").notNull(),
    notes: text("notes"),
    source: bookingSourceEnum("source").default("staff").notNull(),
    checkedInAt: timestamp("checkedInAt"),
    completedAt: timestamp("completedAt"),
    cancelledAt: timestamp("cancelledAt"),
    cancellationReason: text("cancellationReason"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  table => ({
    salonIdx: index("appointments_salon_idx").on(table.salonId),
    dateIdx: index("appointments_date_idx").on(table.appointmentDate),
    clientIdx: index("appointments_client_idx").on(table.clientId),
  })
);

export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = typeof appointments.$inferInsert;

// ==========================================
// Push Subscriptions (notificações no celular)
// ==========================================
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    userId: bigint("userId", { mode: "number" }).notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("push_subscriptions_salon_idx").on(table.salonId),
    userIdx: index("push_subscriptions_user_idx").on(table.userId),
    endpointIdx: index("push_subscriptions_endpoint_idx").on(table.endpoint),
  })
);

export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type InsertPushSubscription = typeof pushSubscriptions.$inferInsert;

// ==========================================
// Client Follow-ups (retornos pós-procedimento)
// ==========================================
export const clientFollowUps = pgTable(
  "client_follow_ups",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    clientId: bigint("clientId", { mode: "number" }).notNull(),
    professionalId: bigint("professionalId", { mode: "number" }),
    originAppointmentId: bigint("originAppointmentId", { mode: "number" }),
    /** Serviço sugerido para o retorno */
    serviceId: bigint("serviceId", { mode: "number" }),
    dueDate: date("dueDate").notNull(),
    status: followUpStatusEnum("status").default("pending").notNull(),
    scheduledAppointmentId: bigint("scheduledAppointmentId", { mode: "number" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("client_follow_ups_salon_idx").on(table.salonId),
    clientIdx: index("client_follow_ups_client_idx").on(table.clientId),
  })
);

export type ClientFollowUp = typeof clientFollowUps.$inferSelect;
export type InsertClientFollowUp = typeof clientFollowUps.$inferInsert;

// ==========================================
// Communications (Omnichannel)
// ==========================================
export const communications = pgTable(
  "communications",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    clientId: bigint("clientId", { mode: "number" }).notNull(),
    appointmentId: bigint("appointmentId", { mode: "number" }),
    type: communicationTypeEnum("type").default("manual").notNull(),
    channel: communicationChannelEnum("channel").default("whatsapp").notNull(),
    direction: communicationDirectionEnum("direction")
      .default("outbound")
      .notNull(),
    content: text("content").notNull(),
    status: communicationStatusEnum("status").default("pending").notNull(),
    sentAt: timestamp("sentAt"),
    deliveredAt: timestamp("deliveredAt"),
    readAt: timestamp("readAt"),
    externalId: varchar("externalId", { length: 255 }),
    errorMessage: text("errorMessage"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("communications_salon_idx").on(table.salonId),
    clientIdx: index("communications_client_idx").on(table.clientId),
  })
);

export type Communication = typeof communications.$inferSelect;
export type InsertCommunication = typeof communications.$inferInsert;

// ==========================================
// Financial Records
// ==========================================
export const financialRecords = pgTable(
  "financial_records",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    clientId: bigint("clientId", { mode: "number" }),
    professionalId: bigint("professionalId", { mode: "number" }),
    appointmentId: bigint("appointmentId", { mode: "number" }),
    type: recordTypeEnum("type").default("service").notNull(),
    description: varchar("description", { length: 255 }),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    commissionAmount: decimal("commissionAmount", {
      precision: 10,
      scale: 2,
    }).default("0.00"),
    paymentMethod: paymentMethodEnum("paymentMethod").default("pix").notNull(),
    recordDate: date("recordDate").notNull(),
    notes: text("notes"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("financial_salon_idx").on(table.salonId),
    dateIdx: index("financial_date_idx").on(table.recordDate),
  })
);

export type FinancialRecord = typeof financialRecords.$inferSelect;
export type InsertFinancialRecord = typeof financialRecords.$inferInsert;

// ==========================================
// Professional Payments
// ==========================================
export const professionalPayments = pgTable(
  "professional_payments",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    professionalId: bigint("professionalId", { mode: "number" }).notNull(),
    amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
    paymentMethod: paymentMethodEnum("paymentMethod").default("pix").notNull(),
    paidAt: date("paidAt").notNull(),
    notes: text("notes"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("professional_payments_salon_idx").on(table.salonId),
    professionalIdx: index("professional_payments_professional_idx").on(
      table.professionalId
    ),
  })
);

export type ProfessionalPayment = typeof professionalPayments.$inferSelect;
export type InsertProfessionalPayment =
  typeof professionalPayments.$inferInsert;

// ==========================================
// Consent Forms
// ==========================================
export const consentForms = pgTable(
  "consent_forms",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    content: text("content").notNull(),
    isRequired: boolean("isRequired").default(true).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  table => ({
    salonIdx: index("consent_forms_salon_idx").on(table.salonId),
  })
);

export type ConsentForm = typeof consentForms.$inferSelect;
export type InsertConsentForm = typeof consentForms.$inferInsert;

// ==========================================
// Consent Signatures
// ==========================================
export const consentSignatures = pgTable(
  "consent_signatures",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    clientId: bigint("clientId", { mode: "number" }).notNull(),
    formId: bigint("formId", { mode: "number" }).notNull(),
    signatureData: text("signatureData"),
    signedAt: timestamp("signedAt").defaultNow().notNull(),
    ipAddress: varchar("ipAddress", { length: 45 }),
    userAgent: text("userAgent"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    clientIdx: index("consent_signatures_client_idx").on(table.clientId),
    formIdx: index("consent_signatures_form_idx").on(table.formId),
  })
);

export type ConsentSignature = typeof consentSignatures.$inferSelect;
export type InsertConsentSignature = typeof consentSignatures.$inferInsert;

// ==========================================
// Products (Estoque de produtos de uso interno)
// ==========================================
export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "in",
  "out",
]);

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    /** unidade livre: "un", "ml", "g", "frasco"... */
    unit: varchar("unit", { length: 20 }).notNull().default("un"),
    /** saldo atual — só muda via movimentações (nunca direto pelo front) */
    quantity: decimal("quantity", { precision: 10, scale: 3 })
      .notNull()
      .default("0.000"),
    /** alerta de estoque baixo quando quantity <= minQuantity */
    minQuantity: decimal("minQuantity", { precision: 10, scale: 3 })
      .notNull()
      .default("0.000"),
    costPrice: decimal("costPrice", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  table => ({
    salonIdx: index("products_salon_idx").on(table.salonId),
  })
);

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

// ==========================================
// Stock Movements (entrada/saída — saldo é aplicado transacionalmente)
// ==========================================
export const stockMovements = pgTable(
  "stock_movements",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }).notNull(),
    productId: bigint("productId", { mode: "number" }).notNull(),
    type: stockMovementTypeEnum("type").notNull(),
    quantity: decimal("quantity", { precision: 10, scale: 3 }).notNull(),
    /** motivo/observação opcional (compra, reposição, uso interno...) */
    reason: text("reason"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("stock_movements_salon_idx").on(table.salonId),
    productIdx: index("stock_movements_product_idx").on(table.productId),
  })
);

export type StockMovement = typeof stockMovements.$inferSelect;
export type InsertStockMovement = typeof stockMovements.$inferInsert;

// ==========================================
// Audit Logs
// ==========================================
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    salonId: bigint("salonId", { mode: "number" }),
    userId: bigint("userId", { mode: "number" }),
    action: varchar("action", { length: 50 }).notNull(),
    entityType: varchar("entityType", { length: 50 }).notNull(),
    entityId: bigint("entityId", { mode: "number" }),
    oldValue: text("oldValue"),
    newValue: text("newValue"),
    ipAddress: varchar("ipAddress", { length: 45 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    salonIdx: index("audit_logs_salon_idx").on(table.salonId),
    createdAtIdx: index("audit_logs_created_at_idx").on(table.createdAt),
  })
);

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = typeof auditLogs.$inferInsert;

// ==========================================
// Funil do site: visitas por dia e página (sem dado pessoal)
// ==========================================
export const siteVisitsDaily = pgTable(
  "site_visits_daily",
  {
    day: date("day", { mode: "string" }).notNull(),
    page: varchar("page", { length: 32 }).notNull(),
    visits: integer("visits").default(0).notNull(),
  },
  table => ({
    pk: primaryKey({ columns: [table.day, table.page] }),
  })
);
