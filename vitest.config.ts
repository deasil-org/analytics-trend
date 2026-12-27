import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        projects: [
            "apps/*",
            "packages/*",
            // Checks on how the Compose stack is wired. Lives at the root because it
            // is about the deployment, not about any one app or package.
            { test: { name: "compose", include: ["compose.test.ts"], environment: "node" } },
            // What a public repository may say, across every file git tracks.
            {
                test: {
                    name: "publication",
                    include: ["publication.test.ts"],
                    environment: "node",
                },
            },
        ],
    },
});
