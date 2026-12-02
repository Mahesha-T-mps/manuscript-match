-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "user_type" TEXT NOT NULL DEFAULT 'SPRINGER',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "msxpert_access" BOOLEAN NOT NULL DEFAULT false,
    "comparexpert_access" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT,
    "phone" TEXT,
    "department" TEXT,
    "bio" TEXT,
    "profile_image" TEXT,
    "blocked_at" DATETIME,
    "blocked_by" TEXT,
    "invited_by" TEXT,
    "invitation_token" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "users_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "users_blocked_by_fkey" FOREIGN KEY ("blocked_by") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_users" ("bio", "blocked_at", "blocked_by", "created_at", "department", "email", "id", "invitation_token", "invited_by", "msxpert_access", "name", "password_hash", "phone", "profile_image", "role", "status", "updated_at", "user_type") SELECT "bio", "blocked_at", "blocked_by", "created_at", "department", "email", "id", "invitation_token", "invited_by", "msxpert_access", "name", "password_hash", "phone", "profile_image", "role", "status", "updated_at", "user_type" FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
