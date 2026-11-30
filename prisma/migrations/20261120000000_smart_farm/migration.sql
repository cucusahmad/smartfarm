CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

CREATE TABLE "Session" (
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash"),
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "Session_userId_idx" ON "Session"("userId");

CREATE TABLE "Pump" (
    "id" INTEGER NOT NULL,
    "automatic" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Pump_pkey" PRIMARY KEY ("id")
);

INSERT INTO "User" ("username", "passwordHash")
VALUES ('admin', 'f81f49ccef3087759733c209ecba6c7a:3155a369e23c7e32a50123b1a72aa67d5023be86990234b6239d25266854336d0f532d2bc086dbce641b941952720f38cc62d1c6b49a5439a369f6d8b691a057');

INSERT INTO "Pump" ("id", "updatedAt") VALUES (1, CURRENT_TIMESTAMP);
