import { Button, Panel, Text, TextField } from "deasil-components";
import { RouteForm } from "./route-form.tsx";
import { useT } from "../i18n/react.tsx";

// The After an uninstall panel on an extension project's Settings. The shape
// mirrors apps/api projects/uninstall-page.ts.

export type UninstallPageSetting = { uninstallPage: string | null };

export function UninstallPage({
    setting,
    canWrite,
}: {
    setting: UninstallPageSetting;
    canWrite: boolean;
}) {
    const tp = useT("projects");
    return (
        <Panel heading={tp("uninstallPageHeading")} surface="raised" className="page-panel">
            <div className="stack">
                <Text muted>{tp("uninstallPageHelp")}</Text>
                {canWrite ? (
                    <RouteForm className="stack">
                        <input type="hidden" name="intent" value="save-uninstall-page" />
                        <TextField
                            type="url"
                            label={tp("uninstallPageLabel")}
                            name="uninstallPage"
                            defaultValue={setting.uninstallPage ?? ""}
                            className="identifier-field"
                        />
                        <div>
                            <Button type="submit">{tp("save")}</Button>
                        </div>
                    </RouteForm>
                ) : (
                    <>
                        {setting.uninstallPage ? (
                            <p className="identifier">{setting.uninstallPage}</p>
                        ) : null}
                        <Text muted>{tp("uninstallPageNeedsWrite")}</Text>
                    </>
                )}
            </div>
        </Panel>
    );
}
