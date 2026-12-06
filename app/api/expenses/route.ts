import { authorizeBusinessApi, getBusinessActor } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";
import { readSessionCookie } from "@/lib/request-session";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

const allowedMethods = new Set([
  "CASH",
  "CARD",
  "BANK_TRANSFER",
  "CHEQUE",
]);

async function getSessionUserId() {
  const sessionUser = (await readSessionCookie());

  if (!sessionUser?.value) return null;

  const userId = Number(sessionUser.value);
  if (!Number.isInteger(userId) || userId <= 0) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  return user?.id ?? null;
}

export async function GET(request: NextRequest) {
  const accessDenied = await authorizeBusinessApi("/api/expenses", "GET");
  if (accessDenied) return accessDenied;
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const search = (searchParams.get("search") || "").trim();

    const actor = await getBusinessActor();
    const canViewFiles = actor !== null && permits(actor, "files.view");
    const where: Prisma.ExpenseWhereInput = {};

    if (
      /^\d{4}-\d{2}-\d{2}$/.test(from) &&
      /^\d{4}-\d{2}-\d{2}$/.test(to)
    ) {
      const start = new Date(`${from}T00:00:00+05:30`);
      const end = new Date(`${to}T00:00:00+05:30`);
      end.setUTCDate(end.getUTCDate() + 1);

      where.expenseDate = { gte: start, lt: end };
    }

    if (search) {
      where.OR = [
        { category: { contains: search } },
        { description: { contains: search } },
        { referenceNo: { contains: search } },
        { remarks: { contains: search } },
        ...(canViewFiles ? [{ clientFile: { fileNumber: { contains: search } } }] : []),
      ];
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: { expenseDate: "desc" },
      take: 250,
      select: {
        id: true,
        expenseDate: true,
        category: true,
        description: true,
        amount: true,
        paymentMethod: true,
        referenceNo: true,
        remarks: true,
        createdBy: { select: { username: true } },
        clientFile: canViewFiles ? { select: { id: true, fileNumber: true } } : false,
      },
    });

    return NextResponse.json({
      success: true,
      expenses: expenses.map((expense) => ({
        ...expense,
        amount: Number(expense.amount),
        createdByName: expense.createdBy.username,
      })),
    });
  } catch (error) {
    console.error("Load expenses error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load expenses.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const accessDenied = await authorizeBusinessApi("/api/expenses", "POST");
  if (accessDenied) return accessDenied;
  try {
    const userId = await getSessionUserId();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const expenseDate = String(body.expenseDate ?? "").trim();
    const category = String(body.category ?? "").trim();
    const description = String(body.description ?? "").trim();
    const paymentMethod = String(body.paymentMethod ?? "CASH");
    const referenceNo = String(body.referenceNo ?? "").trim();
    const remarks = String(body.remarks ?? "").trim();
    const rawAmount = String(body.amount ?? "").trim();
    const amount = Number(rawAmount);
    const date = new Date(expenseDate + "T00:00:00Z");
    let clientFileId: number | null = null;
    let fileNumber: string | null = null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== expenseDate) {
      return NextResponse.json(
        {
          success: false,
          message: "Valid expense date is required.",
        },
        { status: 400 }
      );
    }

    if (!category) {
      return NextResponse.json(
        {
          success: false,
          message: "Expense category is required.",
        },
        { status: 400 }
      );
    }

    if (!description) {
      return NextResponse.json(
        {
          success: false,
          message: "Expense description is required.",
        },
        { status: 400 }
      );
    }

    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(rawAmount) || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter an expense amount greater than zero, with up to two decimal places.",
        },
        { status: 400 }
      );
    }

    if (!allowedMethods.has(paymentMethod)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid payment method.",
        },
        { status: 400 }
      );
    }

    if (body.clientFileId !== undefined && body.clientFileId !== null) {
      const actor = await getBusinessActor();
      if (!actor || !permits(actor, "files.view")) return NextResponse.json({ success: false, message: "You do not have permission to link an expense to a file." }, { status: 403 });
      if (typeof body.clientFileId !== "number" || !Number.isInteger(body.clientFileId) || body.clientFileId <= 0 || body.clientFileId > 2147483647) {
        return NextResponse.json({ success: false, message: "Invalid file number." }, { status: 400 });
      }
      const file = await prisma.clientFile.findUnique({ where: { id: body.clientFileId }, select: { id: true, fileNumber: true } });
      if (!file) return NextResponse.json({ success: false, message: "File not found." }, { status: 404 });
      clientFileId = file.id;
      fileNumber = file.fileNumber;
    }

    const expense = await prisma.$transaction(async (tx) => {
      const record = await tx.expense.create({ data: {
        expenseDate: new Date(expenseDate + "T00:00:00+05:30"),
        category, description, amount: amount.toFixed(2),
        paymentMethod: paymentMethod as "CASH" | "CARD" | "BANK_TRANSFER" | "CHEQUE",
        referenceNo: referenceNo || null, remarks: remarks || null, createdByUserId: userId, clientFileId,
      } });
      await tx.auditLog.create({ data: {
        userId, module: "EXPENSES", action: "CREATE", entity: "EXPENSE", entityId: record.id,
        description: "Created expense " + description + (fileNumber ? " for file " + fileNumber : "") + " (LKR " + amount.toFixed(2) + ").",
        metadata: JSON.stringify({ expenseId: record.id, clientFileId, fileNumber, expenseDate: record.expenseDate.toISOString(), category, description, amount: amount.toFixed(2), paymentMethod, referenceNo: referenceNo || null, remarks: remarks || null }),
      } });
      return record;
    });

    return NextResponse.json(
      { success: true, expense },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create expense error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create expense.",
      },
      { status: 500 }
    );
  }
}