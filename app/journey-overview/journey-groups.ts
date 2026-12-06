import { Prisma } from "@/generated/prisma/client";
import { openStatuses } from "@/lib/follow-up-labels";
import { prisma } from "@/lib/prisma";
import type { JourneyKind } from "./journey-actions";

export type JourneyStage = "all" | "overdue" | "waiting" | "booked" | "jobs" | "direct";
export type JourneySort = "oldest" | "latest";
type Summary = { rowId: number; kind: JourneyKind; customerKey: string; name: string; service: string };
export type JourneyGroup = { key: string; name: string; services: { id: number; kind: JourneyKind; service: string }[] };

const PARTS = {
  all: Prisma.empty,
  overdue: Prisma.empty,
  waiting: Prisma.sql`AND f.status = 'WAITING_REPLY'`,
  booked: Prisma.sql`AND f.status = 'ACCEPTED'`,
  jobs: Prisma.sql`AND f.status = 'CONVERTED'`,
};

function like(value: string) {
  return "%" + value.replace(/[!%_]/g, (char) => "!" + char) + "%";
}

function matchingRows(stage: JourneyStage, search: string, today: Date) {
  const digits = search.replace(/\D/g, "");
  const phone = digits.length === 10 && digits.startsWith("0") ? digits.slice(1) : digits;
  const query = like(search);
  const phoneLike = like(phone);

  const direct = Prisma.sql`
      SELECT jf.id AS rowId, 'direct' AS kind, CONCAT('client:', jf.clientId) AS customerKey,
        c.name AS name, jf.title AS service, jf.createdAt AS sortDate
      FROM client_files jf JOIN clients c ON c.id = jf.clientId
      WHERE NOT EXISTS (SELECT 1 FROM follow_ups f WHERE f.fileId = jf.id)
      ${search ? Prisma.sql`AND (
        c.name LIKE ${query} ESCAPE '!' OR jf.fileNumber LIKE ${query} ESCAPE '!'
        OR jf.title LIKE ${query} ESCAPE '!'
        ${phone.length >= 3 ? Prisma.sql`OR c.whatsapp LIKE ${phoneLike} ESCAPE '!'` : Prisma.empty}
      )` : Prisma.empty}
  `;
  if (stage === "direct" && !search) return direct;

  const enquiryStage = search || stage === "direct" ? "all" : stage;
  const enquiries = Prisma.sql`
    SELECT f.id AS rowId, 'enquiry' AS kind,
      COALESCE(CONCAT('client:', COALESCE(f.clientId, jf.clientId)), CONCAT('enquiry:', f.id)) AS customerKey,
      COALESCE(c.name, f.name) AS name, f.service AS service, f.createdAt AS sortDate
    FROM follow_ups f
    LEFT JOIN client_files jf ON jf.id = f.fileId
    LEFT JOIN clients c ON c.id = COALESCE(f.clientId, jf.clientId)
    ${search ? Prisma.sql`LEFT JOIN staff st ON st.id = f.assignedStaffId` : Prisma.empty}
    WHERE f.deletedAt IS NULL
    ${enquiryStage === "overdue"
      ? Prisma.sql`AND f.status IN (${Prisma.join([...openStatuses])}) AND f.callbackOn < ${today}`
      : PARTS[enquiryStage]}
    ${search ? Prisma.sql`AND (
      f.name LIKE ${query} ESCAPE '!' OR c.name LIKE ${query} ESCAPE '!' OR f.service LIKE ${query} ESCAPE '!'
      OR jf.fileNumber LIKE ${query} ESCAPE '!' OR st.name LIKE ${query} ESCAPE '!'
      ${phone.length >= 3 ? Prisma.sql`OR f.phone LIKE ${phoneLike} ESCAPE '!'` : Prisma.empty}
    )` : Prisma.empty}
  `;
  return search || stage === "all" ? Prisma.sql`${enquiries} UNION ALL ${direct}` : enquiries;
}

export const journeyPageSize = 20;

export async function getJourneyGroups(stage: JourneyStage, sort: JourneySort, q: string, today: Date, requested: number) {
  const matching = matchingRows(stage, q, today);
  const [count] = await prisma.$queryRaw<{ total: bigint | number }[]>`
    WITH matching AS (${matching})
    SELECT COUNT(DISTINCT customerKey) AS total FROM matching
  `;
  const total = Number(count?.total ?? 0);
  const pages = Math.max(1, Math.ceil(total / journeyPageSize));
  const current = Math.min(pages, Math.max(1, requested));
  if (total === 0) return { total, pages, current, groups: [] as JourneyGroup[] };

  const order = sort === "latest" ? Prisma.sql`MAX(sortDate) DESC, MAX(rowId) DESC` : Prisma.sql`MIN(sortDate) ASC, MIN(rowId) ASC`;
  const direction = sort === "latest" ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  const records = await prisma.$queryRaw<Summary[]>`
    WITH matching AS (${matching}),
    group_page AS (
      SELECT customerKey, ROW_NUMBER() OVER (ORDER BY ${order}, customerKey ASC) AS pageOrder
      FROM matching GROUP BY customerKey
      ORDER BY pageOrder LIMIT ${journeyPageSize} OFFSET ${(current - 1) * journeyPageSize}
    )
    SELECT m.rowId, m.kind, m.customerKey, m.name, m.service
    FROM group_page p JOIN matching m ON m.customerKey = p.customerKey
    ORDER BY p.pageOrder, m.sortDate ${direction}, m.rowId ${direction}, m.kind ASC
  `;

  const groups = new Map<string, JourneyGroup>();
  for (const row of records) {
    let group = groups.get(row.customerKey);
    if (!group) {
      group = { key: row.customerKey, name: row.name, services: [] };
      groups.set(row.customerKey, group);
    }
    group.services.push({ id: row.rowId, kind: row.kind, service: row.service });
  }
  return { total, pages, current, groups: [...groups.values()] };
}
