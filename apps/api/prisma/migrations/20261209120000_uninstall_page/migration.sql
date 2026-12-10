-- An extension project may name the page a browser opens after an uninstall.
ALTER TABLE "Project" ADD COLUMN "uninstallPage" TEXT;
