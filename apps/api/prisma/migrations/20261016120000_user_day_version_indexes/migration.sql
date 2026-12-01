-- CreateIndex
CREATE INDEX "UserDay_projectId_appVersion_day_idx" ON "UserDay"("projectId", "appVersion", "day");

-- CreateIndex
CREATE INDEX "UserDay_appVersionAt_idx" ON "UserDay"("appVersionAt");
