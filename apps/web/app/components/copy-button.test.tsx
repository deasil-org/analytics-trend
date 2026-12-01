import { screen } from "@testing-library/react";
import { renderRoute as render } from "../lib/render.tsx";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CopyButton } from "./copy-button.tsx";

describe("CopyButton", () => {
    it("tells its caller once the value is on the clipboard, and not when copying is refused", async () => {
        const user = userEvent.setup();
        const onCopied = vi.fn();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
        render(<CopyButton value="x" label="Copy key" onCopied={onCopied} />);
        await user.click(screen.getByRole("button", { name: "Copy key" }));
        expect(onCopied).toHaveBeenCalledTimes(1);

        writeText.mockRejectedValue(new Error("denied"));
        await user.click(screen.getByRole("button", { name: "Copied" }));
        expect(onCopied).toHaveBeenCalledTimes(1);
        writeText.mockRestore();
    });
});
