import { Form, type FormProps } from "deasil-components";
import type { FormEvent } from "react";
import { useNavigation, useSubmit } from "react-router";

/**
 * The library's Form, sent the way React Router's own Form sends one: to the
 * route's action without leaving the page, so a refusal comes back beside what
 * was typed. It is an ordinary form that posts, so it still sends where the
 * script has not loaded. While one send is on its way the form is busy, its
 * submit button shows it, and a second press does nothing.
 */
export function RouteForm({
    children,
    ...props
}: Omit<FormProps, "onSubmit" | "method" | "isPending">) {
    const submit = useSubmit();
    const navigation = useNavigation();
    return (
        <Form
            {...props}
            method="post"
            isPending={navigation.state === "submitting"}
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                // The button that was pressed, so its own name and value are sent too.
                const submitter = (event.nativeEvent as SubmitEvent).submitter as
                    | HTMLButtonElement
                    | HTMLInputElement
                    | null;
                void submit(submitter ?? event.currentTarget, { method: "post" });
            }}
        >
            {children}
        </Form>
    );
}
