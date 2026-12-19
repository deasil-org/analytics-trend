import { Button, Checkbox, Panel, Text } from "deasil-components";
import { RouteForm } from "./route-form.tsx";
import { useLocale, useT } from "../i18n/react.tsx";
import { docsUrl } from "../lib/seo.ts";

// The Storage panel on a website project's Settings. The shape mirrors
// apps/api projects/storage.ts. Off, the default, stores nothing on visitors'
// devices; on keeps the random ID the web SDK stores, and with it retention.

export type StorageSetting = {
    storage: boolean;
    // The site's snippet disagrees with the setting, from the last 7 days.
    snippet?: "stores-an-id" | "stores-nothing";
};

export function StorageSettingPanel({
    setting,
    canWrite,
}: {
    setting: StorageSetting;
    canWrite: boolean;
}) {
    const tp = useT("projects");
    const locale = useLocale();
    const on = setting.storage;
    const when = <a href={docsUrl("guide/storage", locale)}>{tp("storageWhenLink")}</a>;
    return (
        <Panel heading={tp("storageHeading")} surface="raised" className="page-panel">
            <div className="stack">
                <Text>{on ? tp("storageIsOn") : tp("storageIsOff")}</Text>
                {setting.snippet ? (
                    <p role="status">
                        {setting.snippet === "stores-an-id"
                            ? tp("storageSnippetStoresId")
                            : tp("storageSnippetStoresNothing")}{" "}
                        {when}
                    </p>
                ) : null}
                {canWrite ? (
                    <RouteForm className="stack">
                        <input type="hidden" name="intent" value="save-storage" />
                        <input type="hidden" name="storage" value={on ? "off" : "on"} />
                        {/* What switching does, before it is done: a change
                          cannot be undone for the visitors already counted. */}
                        <Text muted>
                            {on ? tp("storageTurnOffEffect") : tp("storageTurnOnEffect")}{" "}
                            {on ? null : when}
                        </Text>
                        <Checkbox name="confirm" value="yes" isRequired>
                            {tp("storageConfirm")}
                        </Checkbox>
                        <div>
                            <Button type="submit" variant="outlined">
                                {on ? tp("storageTurnOff") : tp("storageTurnOn")}
                            </Button>
                        </div>
                    </RouteForm>
                ) : (
                    <Text muted>{tp("storageNeedsWrite")}</Text>
                )}
            </div>
        </Panel>
    );
}
