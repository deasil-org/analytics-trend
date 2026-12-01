import { Button, CodeField, Panel, Text } from "deasil-components";
import { RouteForm } from "./route-form.tsx";
import { useLocale, useT } from "../i18n/react.tsx";
import {} from "react-router";
import { formatDate } from "../lib/dates.ts";
import "../styles/auth-actions.css";
import "../styles/two-factor.css";

// The person's own two-factor sign-in, on Account → General: for their login, in every account. Required for everyone, so there is
// no way to turn it off.

export type TwoFactorStatus = {
    enabledAt: string;
    recoveryCodesLeft: number;
    waitingReset: { dueAt: string } | null;
};
export type MoveSetup = { key: string; uri: string; qrSvg: string };
export type TwoFactorResult =
    | { error: string }
    | { notice: string }
    | { recoveryCodes: string[] }
    | { move: MoveSetup }
    | null;

function Codes({ codes }: { codes: string[] }) {
    const ta = useT("account");
    return (
        <>
            <p>{ta("newCodes")}</p>
            <ul className="auth-codes" aria-label={ta("recoveryCodes")}>
                {codes.map((code) => (
                    <li key={code}>{code}</li>
                ))}
            </ul>
        </>
    );
}

export function TwoFactorPanel({
    status,
    result,
    timeZone,
}: {
    status: TwoFactorStatus;
    result: TwoFactorResult;
    timeZone: string;
}) {
    const locale = useLocale();
    const ta = useT("account");
    const moving = result && "move" in result ? result.move : null;
    // One send at a time, shared by the panel's forms: each code is good once.
    return (
        <Panel heading={ta("twoFactorTitle")} surface="raised" className="page-panel">
            <div className="stack">
                <p>
                    {ta("twoFactorOnSince", {
                        day: formatDate(status.enabledAt, timeZone, locale),
                    })}
                </p>
                <Text muted>{ta("codesLeft", { count: status.recoveryCodesLeft })}</Text>
                {result && "error" in result ? <p role="alert">{result.error}</p> : null}
                {result && "notice" in result ? <p role="status">{result.notice}</p> : null}
                {result && "recoveryCodes" in result ? (
                    <Codes codes={result.recoveryCodes} />
                ) : null}

                {moving ? (
                    <RouteForm className="stack">
                        <input type="hidden" name="intent" value="two-factor-move-confirm" />
                        <p>{ta("scanNew")}</p>
                        <div className="auth-qr-row">
                            <div
                                className="auth-qr"
                                role="img"
                                aria-label={ta("qrNew")}
                                dangerouslySetInnerHTML={{ __html: moving.qrSvg }}
                            />
                            <div className="auth-key">
                                <code>{moving.key}</code>
                            </div>
                        </div>
                        <CodeField name="code" label={ta("codeFromNew")} />
                        <div>
                            <Button type="submit">{ta("confirmNew")}</Button>
                        </div>
                    </RouteForm>
                ) : (
                    <RouteForm className="stack">
                        <Text muted>{ta("bothAskCode")}</Text>
                        <CodeField name="code" label={ta("currentCode")} />
                        <div className="auth-actions">
                            <Button
                                type="submit"
                                variant="outlined"
                                name="intent"
                                value="two-factor-codes"
                            >
                                {ta("newRecoveryCodes")}
                            </Button>
                            <Button
                                type="submit"
                                variant="outlined"
                                name="intent"
                                value="two-factor-move"
                            >
                                {ta("moveAuthenticator")}
                            </Button>
                        </div>
                    </RouteForm>
                )}

                <RouteForm className="stack">
                    <input type="hidden" name="intent" value="two-factor-forget" />
                    <Text muted>{ta("trustedSkips")}</Text>
                    <div>
                        <Button type="submit" variant="plain">
                            {ta("forgetBrowsers")}
                        </Button>
                    </div>
                </RouteForm>
            </div>
        </Panel>
    );
}
