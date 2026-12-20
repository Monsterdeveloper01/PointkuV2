import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaSchema: string | undefined;
};

function getSchemaFromUrl(connectionString: string): string | undefined {
  try {
    const url = new URL(connectionString);
    return url.searchParams.get("schema") ?? undefined;
  } catch {
    return undefined;
  }
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL ?? "";
  const schema = getSchemaFromUrl(connectionString);
  const adapter = new PrismaPg({ connectionString }, schema ? { schema } : undefined);

  return { client: new PrismaClient({ adapter }), schema };
}

const currentSchema = getSchemaFromUrl(process.env.DATABASE_URL ?? "");
const cached = globalForPrisma.prisma;
const judgeFields = (
  cached as unknown as {
    _runtimeDataModel?: { models?: { Judge?: { fields?: { name: string }[] } } };
  }
)?._runtimeDataModel?.models?.Judge?.fields;
const missingJudgeBracketField =
  Array.isArray(judgeFields) &&
  (!judgeFields.some((f) => f.name === "canManageBracket") ||
    !judgeFields.some((f) => f.name === "canManageTimer") ||
    !judgeFields.some((f) => f.name === "canScanTickets"));

const categoryFields = (
  cached as unknown as {
    _runtimeDataModel?: { models?: { Category?: { fields?: { name: string }[] } } };
  }
)?._runtimeDataModel?.models?.Category?.fields;
const missingCategoryFormatField =
  Array.isArray(categoryFields) &&
  (!categoryFields.some((f) => f.name === "format") ||
    !categoryFields.some((f) => f.name === "tournamentFormat"));

const eventFields = (
  cached as unknown as {
    _runtimeDataModel?: { models?: { Event?: { fields?: { name: string }[] } } };
  }
)?._runtimeDataModel?.models?.Event?.fields;
const missingEventPaymentField =
  Array.isArray(eventFields) &&
  (!eventFields.some((f) => f.name === "paymentStatus") ||
    !eventFields.some((f) => f.name === "isRecapLinkEnabled") ||
    !eventFields.some((f) => f.name === "dataPurgeAt") ||
    !eventFields.some((f) => f.name === "isTicketingEnabled") ||
    !eventFields.some((f) => f.name === "isProtestEnabled"));

const participantFields = (
  cached as unknown as {
    _runtimeDataModel?: { models?: { Participant?: { fields?: { name: string }[] } } };
  }
)?._runtimeDataModel?.models?.Participant?.fields;
const missingParticipantRecapField =
  Array.isArray(participantFields) &&
  !participantFields.some((f) => f.name === "recapToken");

const isStale =
  cached !== undefined &&
  (globalForPrisma.prismaSchema !== currentSchema ||
    missingJudgeBracketField ||
    missingCategoryFormatField ||
    missingEventPaymentField ||
    missingParticipantRecapField ||
    typeof (cached as unknown as Record<string, unknown>).user === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).match === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).penaltyRule === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).penaltyLog === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).awardRule === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).certificateTemplate === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).eventResetLog === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).moduleAddonOrder === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).timerConfig === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).timerLog === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).ticketTier === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).ticketOrder === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).ticketItem === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).protestTicket === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).favoriteCategory === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).favoriteEntry === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).tournamentGroup === "undefined" ||
    typeof (cached as unknown as Record<string, unknown>).tournamentGroupTeam === "undefined");

const instance = !cached || isStale ? createPrismaClient() : { client: cached, schema: currentSchema };

export const prisma = instance.client;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = instance.client;
  globalForPrisma.prismaSchema = instance.schema;
}
