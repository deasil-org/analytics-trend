import type { Meta, StoryObj } from "@storybook/react";
import { ConfirmEmailView } from "../routes/confirm-email.tsx";
import { ForgotPasswordForm } from "../routes/forgot-password.tsx";
import { LoginCodeForm } from "../routes/login-code.tsx";
import { LoginForm } from "../routes/login.tsx";
import { ResetPasswordForm } from "../routes/reset-password.tsx";
import { SignupForm } from "../routes/signup.tsx";

// The account screens in their frame, drawn by the
// component library's AuthLayout: the screens
// themselves, with what each says when something went wrong.
const meta: Meta = { title: "Screens/AuthShell", parameters: { layout: "fullscreen" } };
export default meta;

type Story = StoryObj;

export const SignUp: Story = {
    render: () => <SignupForm error={null} inviteRequired />,
};

export const SignInWithAnError: Story = {
    render: () => <LoginForm error="Email or password is incorrect" />,
};

export const SignInCode: Story = {
    render: () => (
        <LoginCodeForm email="founder@acme.test" error={null} recovery={false} next={null} />
    ),
};

export const ResetLinkSent: Story = {
    render: () => <ForgotPasswordForm sent error={null} />,
};

// An answer with a link in its words, which keeps the screens' own message.
export const ResetLinkIncomplete: Story = {
    render: () => <ResetPasswordForm token={null} error={null} />,
};

// A screen with nothing to type: one answer and the way on, without the promises.
export const Message: Story = {
    render: () => <ConfirmEmailView state={{ confirmed: true }} />,
};
