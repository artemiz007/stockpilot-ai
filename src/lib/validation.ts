import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128)
  .regex(/[a-zA-Z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(128),
});

export const onboardingSchema = z.object({
  businessName: z.string().trim().min(2, "Business name is required").max(80),
  category: z.enum(["grocery", "supermarket", "restaurant", "cafeteria", "cloud_kitchen", "warehouse", "food_distributor", "retail", "other"]),
  country: z.string().trim().min(2).max(2).default("AE"),
  timezone: z.string().trim().min(2).max(60),
  currency: z.string().trim().min(3).max(3),
  contactPhone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  expiryAlertDays: z.array(z.number().int().min(0).max(365)).max(6).default([30, 14, 7, 3, 0]),
  lowStockEmail: z.boolean().default(true),
  expiryEmail: z.boolean().default(true),
  whatsappEnabled: z.boolean().default(false),
  whatsappNumber: z.string().trim().max(30).optional().or(z.literal("")),
  planCode: z.enum(["starter", "business", "professional"]).default("business"),
  seedSampleData: z.boolean().default(true),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  sku: z.string().trim().min(1, "SKU is required").max(60),
  barcode: z.string().trim().max(60).optional().or(z.literal("")),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  unit: z.string().trim().min(1).max(20).default("pcs"),
  purchasePrice: z.coerce.number().min(0).max(1_000_000).default(0),
  sellingPrice: z.coerce.number().min(0).max(1_000_000).default(0),
  minStock: z.coerce.number().min(0).max(1_000_000).default(0),
  maxStock: z.coerce.number().min(0).max(1_000_000).optional().nullable(),
  supplierId: z.string().uuid().optional().or(z.literal("")),
  storageLocation: z.string().trim().max(80).optional().or(z.literal("")),
  trackExpiry: z.coerce.boolean().default(false),
  imageUrl: z.string().trim().url().max(500).optional().or(z.literal("")),
  status: z.enum(["active", "archived"]).default("active"),
});

export const movementSchema = z.object({
  productId: z.string().uuid(),
  type: z.enum(["received", "issued", "sold", "damaged", "expired", "adjustment", "return"]),
  quantity: z.coerce.number().refine((v) => v !== 0, "Quantity cannot be zero"),
  unitCost: z.coerce.number().min(0).max(1_000_000).optional(),
  batchId: z.string().uuid().optional().or(z.literal("")),
  batchNumber: z.string().trim().max(60).optional().or(z.literal("")),
  expiryDate: z.string().trim().optional().or(z.literal("")),
  manufacturedOn: z.string().trim().optional().or(z.literal("")),
  reference: z.string().trim().max(80).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(1).max(120),
  contactName: z.string().trim().max(80).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  leadTimeDays: z.coerce.number().int().min(0).max(365).default(3),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().max(40),
  contactEmail: z.string().trim().email().optional().or(z.literal("")),
  contactPhone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  timezone: z.string().trim().min(2).max(60),
  currency: z.string().trim().min(3).max(3),
  taxNumber: z.string().trim().max(30).optional().or(z.literal("")),
  expiryAlertDays: z.array(z.number().int().min(0).max(365)).max(6),
  lowStockEmail: z.boolean(),
  expiryEmail: z.boolean(),
  reportEmail: z.boolean(),
  whatsappEnabled: z.boolean(),
  whatsappNumber: z.string().trim().max(30).optional().or(z.literal("")),
  dailySummary: z.boolean(),
  weeklyReport: z.boolean(),
  monthlyReport: z.boolean(),
  reportTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM"),
});

export const inviteSchema = z.object({
  email: emailSchema,
  role: z.enum(["staff", "owner"]).default("staff"),
});

export const supportSchema = z.object({
  subject: z.string().trim().min(3, "Add a subject").max(140),
  category: z.enum(["general", "billing", "technical", "inventory", "ai"]).default("general"),
  message: z.string().trim().min(10, "Describe the issue in at least 10 characters").max(4000),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
});

export const ticketReplySchema = z.object({
  ticketId: z.string().uuid(),
  body: z.string().trim().min(1).max(4000),
  close: z.coerce.boolean().default(false),
});

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message || "Invalid input";
}

export function parseForm<T extends z.ZodTypeAny>(schema: T, data: unknown): { success: true; data: z.infer<T> } | { success: false; error: string } {
  const result = schema.safeParse(data);
  if (!result.success) return { success: false, error: firstError(result.error) };
  return { success: true, data: result.data };
}
