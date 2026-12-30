import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        projects: [
            "apps/*",
            "packages/*",
            // Checks on how the Compose stack is wired and its images built. Live at
            // the root because they are about the deployment, not any one app or package.
            {
                test: {
                    name: "compose",
                    include: ["compose.test.ts", "dockerfiles.test.ts"],
                    environment: "node",
                },
            },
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
