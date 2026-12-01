import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";

// Promotion is a CLI rather than a screen, deliberately. The admin surface is
// gated by this flag, so an in-product way to grant it would mean the gate can
// open itself — a compromised operator account could mint more operators. It
// also solves the bootstrap: the first operator has to come from somewhere
// outside the product, and that somewhere is shell access to the server.
export async function setOperator(email: string, isOperator: boolean): Promise<boolean> {
    const result = await prisma.user.updateMany({
        where: { email: email.trim().toLowerCase() },
        data: { isOperator },
    });

    return result.count === 1;
}

// CLI entrypoint: pnpm --filter api promote <email>
//                 pnpm --filter api promote <email> --revoke
if (isEntrypoint(import.meta.filename)) {
    const [, , email, flag] = process.argv;

    if (!email) {
        console.error("Usage: pnpm --filter api promote <email> [--revoke]");
        process.exit(1);
    }

    const isOperator = flag !== "--revoke";
    if (await setOperator(email, isOperator)) {
        console.log(`${email} is ${isOperator ? "now an operator" : "no longer an operator"}.`);
    } else {
        console.error(`No user found for ${email}.`);
        process.exitCode = 1;
    }

    await prisma.$disconnect();
}
