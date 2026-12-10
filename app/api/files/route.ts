import { authorizeBusinessApi, getBusinessActor } from "@/lib/business-access";
import { permits } from "@/lib/access-policy";

import { NextRequest, NextResponse } from "next/server";
import { prepareTranslationCopies } from "@/lib/translation-quantities";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, writeAuditLog } from "@/lib/audit";
import { failFollowUp, FollowUpError, validId, writeFollowUpAudit } from "@/lib/follow-ups";
import { TaskStatus } from "@/generated/prisma/client";

// ==================================================
// Types
// ==================================================

type DocumentInput = {
  documentTypeId?: unknown;
  languages?: unknown;
};

type PreparedDocument = {
  documentTypeId: number;
  languageId: number;
  languageName: string;
  documentName: string;
  baseAmount: string;
  discountAmount: string;
  finalAmount: string;
  sortOrder: number;
};

// ==================================================
// Money Parser
// ==================================================

function parseMoney(
  value: unknown
): string | null {
  const raw = String(value ?? "").trim();

  if (!raw) {
    return "0.00";
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) {
    return null;
  }

  const amount = Number(raw);

  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  return amount.toFixed(2);
}

// ==================================================
// GET - Load Files
// ==================================================

export async function GET(
  request: NextRequest
) {
  const accessDenied = await authorizeBusinessApi("/api/files", "GET");
  if (accessDenied) return accessDenied;
  try {
    const { searchParams } =
      new URL(request.url);

    const search =
      searchParams.get("search")?.trim() ||
      "";

    const files =
      await prisma.clientFile.findMany({
        where: search
          ? {
              OR: [
                {
                  fileNumber: {
                    contains: search,
                  },
                },
                {
                  title: {
                    contains: search,
                  },
                },
                {
                  client: {
                    name: {
                      contains: search,
                    },
                  },
                },
              ],
            }
          : undefined,

        include: {
          client: true,

          thirdParty: true,

          fileWorkflows: {
            include: {
              workflowTemplate: true,

              assignedStaff: true,

              documents: {
                include: {
                  documentType: true,
                },
                orderBy: {
                  sortOrder: "asc",
                },
              },

              tasks: {
                include: {
                  workflowStep: true,

                  assignedStaff: true,

                  fileWorkflowDocument: true,

                  subTasks: {
                    include: {
                      workflowSubTask: true,

                      assignedStaff: true,
                    },
                  },
                },

                orderBy: {
                  workflowStep: {
                    stepNumber: "asc",
                  },
                },
              },
            },
          },
        },

        orderBy: {
          createdAt: "desc",
        },
      });

    return NextResponse.json({
      success: true,
      files: permits(await getBusinessActor() ?? { isOwner: false, keys: new Set() }, "finance.payments.view")
        ? files
        : files.map((file) => ({
          id: file.id, fileNumber: file.fileNumber, title: file.title, status: file.status, createdAt: file.createdAt,
          client: { id: file.client.id, name: file.client.name },
          fileWorkflows: file.fileWorkflows.map((workflow) => ({
            id: workflow.id, status: workflow.status, assignedStaff: workflow.assignedStaff?.name ?? null,
            tasks: workflow.tasks.map((task) => ({
              id: task.id, status: task.status, title: task.workflowStep.title,
              assignedStaff: task.assignedStaff?.name ?? null,
              subTasks: task.subTasks.map((subTask) => ({ id: subTask.id, status: subTask.status, title: subTask.workflowSubTask.title })),
            })),
          })),
        })),
    });
  } catch (error) {
    console.error(
      "Load files error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load files.",
      },
      { status: 500 }
    );
  }
}

// ==================================================
// POST - Create File
// ==================================================

export async function POST(
  request: NextRequest
) {
  const accessDenied = await authorizeBusinessApi("/api/files", "POST");
  if (accessDenied) return accessDenied;
  try {
    const body: Record<
      string,
      unknown
    > = await request.json();

    // --------------------------------------------------
    // Basic Values
    // --------------------------------------------------

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, message: "Invalid request." }, { status: 400 });
    }
    const followUpId = body.followUpId == null ? null : validId(body.followUpId);
    const conversionActor = followUpId === null ? null : await getBusinessActor();
    const conversionUserId = followUpId === null ? null : await getSessionUserId();
    if (followUpId !== null && (!conversionActor || !conversionUserId ||
      !permits(conversionActor, "followups.view") || !permits(conversionActor, "followups.convert") ||
      !permits(conversionActor, "clients.view"))) {
      throw new FollowUpError("You do not have permission to convert this enquiry.", 403);
    }
    if (followUpId !== null && (!conversionActor || !permits(conversionActor, "followups.view")
      || !permits(conversionActor, "followups.convert") || !permits(conversionActor, "clients.view"))) {
      return NextResponse.json({ success: false, message: "You do not have permission to convert this enquiry." }, { status: 403 });
    }
    const requestedClientId = followUpId === null ? Number(body.clientId) : body.clientId == null ? null : validId(body.clientId);

    const workflowTemplateId =
      Number(
        body.workflowTemplateId
      );

    const assignedStaffId =
      body.assignedStaffId === null ||
      body.assignedStaffId ===
        undefined ||
      body.assignedStaffId === ""
        ? null
        : Number(
            body.assignedStaffId
          );

    if (assignedStaffId !== null) {
      const accessActor = await getBusinessActor();
      if (!accessActor || !permits(accessActor, "files.assign")) {
        return NextResponse.json({ success: false, message: "You cannot assign staff to this file." }, { status: 403 });
      }
    }

    const thirdPartyId =
      body.thirdPartyId === null ||
      body.thirdPartyId ===
        undefined ||
      body.thirdPartyId === ""
        ? null
        : Number(
            body.thirdPartyId
          );

    const fileNumberType =
      body.fileNumberType === "CUSTOM"
        ? "CUSTOM"
        : "SYSTEM";

    const customFileNumber =
      String(
        body.fileNumber ?? ""
      ).trim();

    const description =
      String(
        body.description ?? ""
      ).trim();

    const rawQuantity = Number(body.quantity ?? 1);

    const rawBaseAmount =
      String(body.baseAmount ?? "").trim();

    // ==================================================
    // Validate Client
    // ==================================================

    if (
      followUpId === null && (requestedClientId === null ||
      !Number.isInteger(requestedClientId) || requestedClientId <= 0)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Valid client is required.",
        },
        { status: 400 }
      );
    }

    const existingClient = followUpId === null ? await prisma.client.findUnique({
      where: { id: requestedClientId! },
    }) : null;

if (followUpId === null && !existingClient) {
  return NextResponse.json(
    {
      success: false,
      message: "Client not found.",
    },
    { status: 404 }
  );
}

if (existingClient && !existingClient.status) {
  return NextResponse.json(
    {
      success: false,
      message:
        "This client is inactive. Activate the client before creating a new file.",
    },
    { status: 400 }
  );
}

    // ==================================================
    // Validate Workflow
    // ==================================================

    if (
      !Number.isInteger(
        workflowTemplateId
      ) ||
      workflowTemplateId <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Valid service type is required.",
        },
        { status: 400 }
      );
    }

    // --------------------------------------------------
    // Load Workflow + Steps
    // --------------------------------------------------

    const workflow =
      await prisma.workflowTemplate.findFirst(
        {
          where: {
            id: workflowTemplateId,
            status: true,
          },

          include: {
            steps: {
              where: {
                status: true,
              },

              orderBy: {
                stepNumber: "asc",
              },

              include: {
                subTasks: {
                  where: {
                    status: true,
                  },

                  orderBy: {
                    subTaskNumber:
                      "asc",
                  },
                },
              },
            },
          },
        }
      );

    if (!workflow) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Service type not found or inactive.",
        },
        { status: 404 }
      );
    }

    if (
      workflow.steps.length === 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This service type does not have any active steps.",
        },
        { status: 400 }
      );
    }

    // ==================================================
    // Determine Tracking Mode
    // ==================================================

    const trackingMode = workflow.trackingMode;
    const isDocumentBased = trackingMode === "DOCUMENT_BASED";

    // Document-based services no longer use a workflow-level
    // Document Base. Documents are selected when creating
    // the client file, and each selected document gets its
    // own independent workflow chain below.

    // ==================================================
    // Document Based Preparation
    // ==================================================

    const rawDocuments: unknown[] =
      Array.isArray(body.documents)
        ? body.documents
        : [];

    const preparedDocuments: PreparedDocument[] = [];

    if (isDocumentBased) {
      if (rawDocuments.length === 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "At least one document is required for a document-based service.",
          },
          { status: 400 }
        );
      }

      const documentTypeIds: number[] =
        rawDocuments.map((item) => {
          if (
            typeof item !== "object" ||
            item === null ||
            Array.isArray(item)
          ) {
            return NaN;
          }

          return Number(
            (item as DocumentInput).documentTypeId
          );
        });

      if (
        documentTypeIds.some(
          (id) =>
            !Number.isInteger(id) ||
            id <= 0
        )
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Every document must have a valid Document Type.",
          },
          { status: 400 }
        );
      }

      const uniqueDocumentTypeIds =
        new Set(documentTypeIds);

      if (
        uniqueDocumentTypeIds.size !==
        documentTypeIds.length
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "The same Document Type cannot be added more than once to the same client file.",
          },
          { status: 400 }
        );
      }

      const documentTypes =
        await prisma.documentType.findMany({
          where: {
            id: {
              in: documentTypeIds,
            },
            status: true,
          },
          select: {
            id: true,
            name: true,
            defaultAmount: true,
            languages: {
              where: {
                language: {
                  status: true,
                },
              },
              select: {
                languageId: true,
                price: true,
                language: {
                  select: {
                    id: true,
                    name: true,
                    status: true,
                  },
                },
              },
              orderBy: {
                language: {
                  name: "asc",
                },
              },
            },
          },
        });

      if (
        documentTypes.length !==
        uniqueDocumentTypeIds.size
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "One or more selected Document Types are missing or inactive.",
          },
          { status: 400 }
        );
      }

      const documentTypeMap =
        new Map(
          documentTypes.map(
            (documentType) => [
              documentType.id,
              documentType,
            ]
          )
        );

      let sortOrder = 0;

      for (
        const item of rawDocuments
      ) {
        if (
          typeof item !== "object" ||
          item === null ||
          Array.isArray(item)
        ) {
          throw new Error(
            "INVALID_DOCUMENT_INPUT"
          );
        }

        const input =
          item as DocumentInput;

        const documentTypeId =
          Number(input.documentTypeId);

        const documentType =
          documentTypeMap.get(
            documentTypeId
          );

        if (!documentType) {
          throw new Error(
            "DOCUMENT_TYPE_NOT_FOUND"
          );
        }

        if (
          !Array.isArray(
            input.languages
          )
        ) {
          throw new Error(
            "INVALID_LANGUAGE_SELECTION"
          );
        }

        const quantitiesByIndex = input.languages.map((item: unknown) =>
          typeof item === "object" && item !== null
            ? (item as { quantity?: unknown }).quantity
            : undefined
        );

        const languageIds =
          input.languages.map(
            (languageItem: unknown) => {
              if (
                typeof languageItem !==
                  "object" ||
                languageItem === null ||
                Array.isArray(
                  languageItem
                )
              ) {
                return NaN;
              }

              return Number(
                (
                  languageItem as {
                    languageId?: unknown;
                  }
                ).languageId
              );
            }
          );

        if (
          languageIds.length === 0
        ) {
          throw new Error(
            "NO_LANGUAGE_SELECTED"
          );
        }

        if (
          languageIds.some(
            (id) =>
              !Number.isInteger(id) ||
              id <= 0
          )
        ) {
          throw new Error(
            "INVALID_LANGUAGE_SELECTION"
          );
        }

        if (
          new Set(languageIds).size !==
          languageIds.length
        ) {
          throw new Error(
            "DUPLICATE_LANGUAGE_SELECTION"
          );
        }

        for (const [languageIndex, languageId] of languageIds.entries()) {
          const configured =
            documentType.languages.find(
              (configuredLanguage) =>
                configuredLanguage.languageId ===
                languageId
            );

          if (!configured) {
            throw new Error(
              "LANGUAGE_NOT_CONFIGURED_FOR_DOCUMENT"
            );
          }

          const price =
            Number(
              configured.price
            ).toFixed(2);

          const copies = prepareTranslationCopies({
            documentTypeId,
            languageId,
            languageName: configured.language.name,
            documentName: documentType.name + " - " + configured.language.name,
            price,
          }, quantitiesByIndex[languageIndex], sortOrder);
          preparedDocuments.push(...copies);
          sortOrder += copies.length;
        }
      }

      if (
        preparedDocuments.length === 0
      ) {
        throw new Error(
          "NO_LANGUAGE_SELECTED"
        );
      }
    }

    // ==================================================
    // Quantity + Unit Price Validation
    // ==================================================

    if (!isDocumentBased) {
      if (
        !Number.isInteger(rawQuantity) ||
        rawQuantity <= 0 ||
        rawQuantity > 100000
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Quantity must be a whole number greater than 0.",
          },
          { status: 400 }
        );
      }
    }

    const quantity = isDocumentBased ? 1 : rawQuantity;

    let standardUnitAmount: string;

    if (isDocumentBased) {
      standardUnitAmount = "0.00";
    } else if (rawBaseAmount) {
      const parsedBaseAmount =
        parseMoney(rawBaseAmount);

      if (parsedBaseAmount === null) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Unit Price must be a valid non-negative amount with up to 2 decimal places.",
          },
          { status: 400 }
        );
      }

      standardUnitAmount =
        parsedBaseAmount;
    } else {
      // Backward-compatible fallback:
      // use the Service Type default when no custom price is supplied.
      standardUnitAmount = Number(
        workflow.baseAmount
      ).toFixed(2);
    }

    // ==================================================
    // Pricing
    // ==================================================

    let baseAmount: string;
    let discountAmount: string;
    let finalAmount: string;

    if (isDocumentBased) {
      const baseCents =
        preparedDocuments.reduce(
          (sum, document) =>
            sum +
            Math.round(
              Number(document.baseAmount) * 100
            ),
          0
        );

      baseAmount =
        (baseCents / 100).toFixed(2);

      const parsedDiscount =
        parseMoney(body.discountAmount);

      if (parsedDiscount === null) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Discount must be a valid non-negative amount with up to 2 decimal places.",
          },
          { status: 400 }
        );
      }

      discountAmount =
        parsedDiscount;

      const discountCents =
        Math.round(
          Number(discountAmount) * 100
        );

      if (discountCents > baseCents) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Discount cannot be greater than the total selected language amount.",
          },
          { status: 400 }
        );
      }

      finalAmount =
        (
          (baseCents - discountCents) /
          100
        ).toFixed(2);
    } else {
      const unitAmountCents = Math.round(
        Number(standardUnitAmount) * 100
      );

      const totalBaseCents =
        unitAmountCents * quantity;

      baseAmount =
        (totalBaseCents / 100).toFixed(2);

      const parsedDiscount =
        parseMoney(body.discountAmount);

      if (parsedDiscount === null) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Discount must be a valid non-negative amount with up to 2 decimal places.",
          },
          { status: 400 }
        );
      }

      discountAmount =
        parsedDiscount;

      const baseCents =
        totalBaseCents;

      const discountCents =
        Math.round(
          Number(discountAmount) * 100
        );

      if (discountCents > baseCents) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Discount cannot be greater than the base price.",
          },
          { status: 400 }
        );
      }

      finalAmount =
        (
          (baseCents - discountCents) /
          100
        ).toFixed(2);
    }

    // ==================================================
    // Resolve Main Staff
    // ==================================================

    const effectiveAssignedStaffId =
      assignedStaffId ??
      workflow.defaultStaffId ??
      null;

    if (
      effectiveAssignedStaffId !==
      null
    ) {
      if (
        !Number.isInteger(
          effectiveAssignedStaffId
        ) ||
        effectiveAssignedStaffId <=
          0
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Invalid main responsible staff.",
          },
          { status: 400 }
        );
      }

      const staff =
        await prisma.staff.findFirst({
          where: {
            id:
              effectiveAssignedStaffId,
            status: true,
          },
        });

      if (!staff) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Main responsible staff not found or inactive.",
          },
          { status: 404 }
        );
      }
    }

    // ==================================================
    // Validate Third Party
    // ==================================================

    if (
      thirdPartyId !== null
    ) {
      if (
        !Number.isInteger(
          thirdPartyId
        ) ||
        thirdPartyId <= 0
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Invalid third party.",
          },
          { status: 400 }
        );
      }

      const thirdParty =
        await prisma.thirdParty.findFirst(
          {
            where: {
              id: thirdPartyId,
              status: true,
            },
          }
        );

      if (!thirdParty) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Third party not found or inactive.",
          },
          { status: 404 }
        );
      }
    }

    // ==================================================
    // File Number
    // ==================================================

    let fileNumber = "";

    if (
      fileNumberType ===
      "CUSTOM"
    ) {
      if (
        !customFileNumber
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Custom file number is required.",
          },
          { status: 400 }
        );
      }

      fileNumber =
        customFileNumber;
    }

    // ==================================================
    // Transaction
    // ==================================================

    const result =
      await prisma.$transaction(
        async (tx) => {
          let clientId = existingClient?.id ?? 0;
          if (followUpId !== null) {
            const enquiry = await tx.followUp.findUnique({ where: { id: followUpId },
              select: { status: true, clientId: true, fileId: true, transferredAt: true, client: { select: { status: true } } } });
            if (!enquiry) throw new FollowUpError("Enquiry not found.", 404);
            if (enquiry.status !== "ACCEPTED" || enquiry.fileId || !enquiry.transferredAt || !enquiry.clientId) throw new FollowUpError("Transfer the accepted enquiry to Clients before creating its job file.", 409);
            if (!enquiry.client?.status || (requestedClientId !== null && requestedClientId !== enquiry.clientId)) {
              throw new FollowUpError("Use the active client already linked to this enquiry.", 409);
            }
            clientId = enquiry.clientId;
          }
          // ----------------------------------------------
          // Generate System File Number
          // ----------------------------------------------

          if (
            fileNumberType ===
            "SYSTEM"
          ) {
            const sequence =
              await tx.fileNumberSequence.findUnique(
                {
                  where: {
                    id: 1,
                  },
                }
              );

            const nextNumber =
              sequence?.nextNumber ??
              1;

            fileNumber =
              `AIG-${String(
                nextNumber
              ).padStart(
                6,
                "0"
              )}`;

            await tx.fileNumberSequence.upsert(
              {
                where: {
                  id: 1,
                },

                create: {
                  id: 1,
                  nextNumber:
                    nextNumber +
                    1,
                },

                update: {
                  nextNumber:
                    nextNumber +
                    1,
                },
              }
            );
          }

          // ----------------------------------------------
          // Duplicate File Number
          // ----------------------------------------------

          const existingFile =
            await tx.clientFile.findUnique(
              {
                where: {
                  fileNumber,
                },
              }
            );

          if (existingFile) {
            throw new Error(
              "FILE_NUMBER_ALREADY_EXISTS"
            );
          }

          // ----------------------------------------------
          // Create Client File
          // ----------------------------------------------

          const clientFile =
            await tx.clientFile.create(
              {
                data: {
                  clientId,

                  thirdPartyId,

                  fileNumber,

                  fileNumberType,

                  title:
                    workflow.name,

                  description:
                    description ||
                    null,

                  status:
                    "OPEN",
                },
              }
            );

          // ----------------------------------------------
          // Create File Workflow
          // ----------------------------------------------

          const fileWorkflow =
            await tx.fileWorkflow.create(
              {
                data: {
                  clientFileId:
                    clientFile.id,

                  workflowTemplateId:
                    workflow.id,

                  assignedStaffId:
                    effectiveAssignedStaffId,

                  status:
                    "NOT_STARTED",

                  baseAmount,

                  quantity,

                  discountAmount,

                  finalAmount,
                },
              }
            );

          // =================================================
          // DOCUMENT BASED
          // =================================================

          if (isDocumentBased) {
            for (
              const document of
                preparedDocuments
            ) {
              // ----------------------------------------------
              // Create Document Instance
              // ----------------------------------------------

              const fileDocument =
                await tx.fileWorkflowDocument.create(
                  {
                    data: {
                      fileWorkflowId:
                        fileWorkflow.id,

                      documentTypeId:
                        document.documentTypeId,

                      languageId:
                        document.languageId,

                      languageName:
                        document.languageName,

                      documentName:
                        document.documentName,

                      baseAmount:
                        document.baseAmount,

                      discountAmount:
                        document.discountAmount,

                      finalAmount:
                        document.finalAmount,

                      status:
                        "NOT_STARTED",

                      sortOrder:
                        document.sortOrder,
                    },
                  }
                );

              // ----------------------------------------------
              // Create Independent Workflow Chain
              // ----------------------------------------------

              for (
                let index = 0;
                index <
                workflow.steps.length;
                index++
              ) {
                const step =
                  workflow.steps[
                    index
                  ];

                const task =
                  await tx.workflowTask.create(
                    {
                      data: {
                        fileWorkflowId:
                          fileWorkflow.id,

                        fileWorkflowDocumentId:
                          fileDocument.id,

                        workflowStepId:
                          step.id,

                        // null = inherit from FileWorkflow
                        assignedStaffId:
                          null,

                        status: TaskStatus.PENDING,
                      },
                    }
                  );

                // --------------------------------------------
                // Create Subtasks
                // --------------------------------------------

                if (
                  step.subTasks
                    .length >
                  0
                ) {
                  await tx.fileWorkflowSubTask.createMany(
                    {
                      data: step.subTasks.map(
                        (
                          subTask
                        ) => ({
                          workflowTaskId:
                            task.id,

                          workflowSubTaskId:
                            subTask.id,

                          // null = inherit staff
                          assignedStaffId:
                            null,

                          status: TaskStatus.PENDING,
                        })
                      ),
                    }
                  );
                }
              }
            }
          } else {
            // =================================================
            // STANDARD WORKFLOW
            // =================================================

            for (
              let index = 0;
              index <
              workflow.steps.length;
              index++
            ) {
              const step =
                workflow.steps[
                  index
                ];

              const task =
                await tx.workflowTask.create(
                  {
                    data: {
                      fileWorkflowId:
                        fileWorkflow.id,

                      fileWorkflowDocumentId:
                        null,

                      workflowStepId:
                        step.id,

                      // null = inherit from FileWorkflow
                      assignedStaffId:
                        null,

                      status: TaskStatus.PENDING,
                    },
                  }
                );

              // --------------------------------------------
              // Create Subtasks
              // --------------------------------------------

              if (
                step.subTasks
                  .length >
                0
              ) {
                await tx.fileWorkflowSubTask.createMany(
                  {
                    data: step.subTasks.map(
                      (
                        subTask
                      ) => ({
                        workflowTaskId:
                          task.id,

                        workflowSubTaskId:
                          subTask.id,

                        // null = inherit staff
                        assignedStaffId:
                          null,

                        status: TaskStatus.PENDING,
                      })
                    ),
                  }
                );
              }
            }
          }

          if (followUpId !== null) {
            const completed = await tx.followUp.updateMany({
              where: { id: followUpId, status: "ACCEPTED", fileId: null, clientId, transferredAt: { not: null } },
              data: { status: "CONVERTED", fileId: clientFile.id, clientId, callbackOn: null },
            });
            if (completed.count !== 1) throw new FollowUpError("This enquiry has already been converted.", 409);
            await writeFollowUpAudit(tx, conversionUserId!, followUpId, "CONVERT", "Converted to job file " + fileNumber + ".", { fileId: clientFile.id, fileNumber, clientId });
            await tx.auditLog.create({ data: { userId: conversionUserId!, module: "FILES", action: "CREATE",
              entity: "CLIENT_FILE", entityId: clientFile.id, description: "Job file " + fileNumber + " created from an enquiry.",
              metadata: JSON.stringify({ followUpId, clientId, workflowTemplateId: workflow.id }) } });
          }
          return clientFile;
        },
        followUpId === null ? undefined : { isolationLevel: "Serializable" }
      );

    // ==================================================
    // Audit Log
    // ==================================================

    if (followUpId === null) await writeAuditLog({
      module: "FILES",

      action: "CREATE",

      entity: "CLIENT_FILE",

      entityId: result.id,

      description:
        `Client file ${fileNumber} created for ${existingClient!.name}.`,

      metadata: {
        fileNumber,

        clientId: result.clientId,

        workflowTemplateId:
          workflow.id,

        workflowName:
          workflow.name,

        trackingMode,

        assignedStaffId:
          effectiveAssignedStaffId,

        thirdPartyId,

        baseAmount,

        quantity,

        discountAmount,

        finalAmount,

        documents:
          isDocumentBased
            ? preparedDocuments.map(
                (
                  document
                ) => ({
                  documentTypeId:
                    document.documentTypeId,

                  documentName:
                    document.documentName,

                  language: {
                    languageId:
                      document.languageId,
                    languageName:
                      document.languageName,
                  },

                  baseAmount:
                    document.baseAmount,

                  finalAmount:
                    document.finalAmount,
                })
              )
            : [],
      },
    });

    // ==================================================
    // Response
    // ==================================================

    return NextResponse.json(
      {
        success: true,

        message:
          "File created successfully.",

        file: { id: result.id, fileNumber: result.fileNumber },
      },
      { status: 201 }
    );
  } catch (error) {
    // ==================================================
    // Known Errors
    // ==================================================

    if (error instanceof FollowUpError || (error instanceof Error && "code" in error && error.code === "P2034")) return failFollowUp(error);
    if (
      error instanceof Error
    ) {
      switch (
        error.message
      ) {
        case "FILE_NUMBER_ALREADY_EXISTS":
          return NextResponse.json(
            {
              success: false,
              message:
                "This file number already exists.",
            },
            { status: 409 }
          );

        case "DOCUMENT_TYPE_NOT_FOUND":
          return NextResponse.json(
            {
              success: false,
              message:
                "One of the selected Document Types was not found.",
            },
            { status: 400 }
          );

        case "INVALID_DOCUMENT_INPUT":
          return NextResponse.json(
            {
              success: false,
              message:
                "One of the selected documents is invalid.",
            },
            { status: 400 }
          );

        case "INVALID_TRANSLATION_QUANTITY":
          return NextResponse.json(
            { success: false, message: "Enter a whole quantity from 1 to 50 for each selected language." },
            { status: 400 },
          );

        case "TOO_MANY_TRANSLATIONS":
          return NextResponse.json(
            { success: false, message: "A job can contain up to 50 translations. Split larger orders into separate jobs." },
            { status: 400 },
          );

        case "INVALID_LANGUAGE_SELECTION":
          return NextResponse.json(
            {
              success: false,
              message:
                "One or more selected languages are invalid.",
            },
            { status: 400 }
          );

        case "NO_LANGUAGE_SELECTED":
          return NextResponse.json(
            {
              success: false,
              message:
                "At least one language must be selected for each document.",
            },
            { status: 400 }
          );

        case "DUPLICATE_LANGUAGE_SELECTION":
          return NextResponse.json(
            {
              success: false,
              message:
                "The same language cannot be selected more than once for a document.",
            },
            { status: 400 }
          );

        case "LANGUAGE_NOT_CONFIGURED_FOR_DOCUMENT":
          return NextResponse.json(
            {
              success: false,
              message:
                "One or more selected languages are not configured for the selected document type.",
            },
            { status: 400 }
          );
      }
    }

    // ==================================================
    // Unexpected Error
    // ==================================================

    console.error(
      "Create file error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to create file.",
      },
      { status: 500 }
    );
  }
}