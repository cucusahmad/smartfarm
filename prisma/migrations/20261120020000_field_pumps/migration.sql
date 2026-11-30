CREATE TABLE "FieldPump" (
    "id" SERIAL NOT NULL,
    "fieldId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "pumpType" TEXT NOT NULL,
    "powerSource" TEXT NOT NULL,
    "power" DECIMAL(14,4) NOT NULL,
    "powerUnit" TEXT NOT NULL,
    "inlet" DECIMAL(14,4) NOT NULL,
    "outlet" DECIMAL(14,4) NOT NULL,
    "flowRate" DECIMAL(14,4) NOT NULL,
    "maxHead" DECIMAL(14,4) NOT NULL,
    "automatic" BOOLEAN NOT NULL,
    "active" BOOLEAN NOT NULL,

    CONSTRAINT "FieldPump_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FieldPump_fieldId_idx" ON "FieldPump"("fieldId");

ALTER TABLE "FieldPump" ADD CONSTRAINT "FieldPump_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "FarmField"("id") ON DELETE CASCADE ON UPDATE CASCADE;
