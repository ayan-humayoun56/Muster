/**
 * Public interface for the authentication feature.
 *
 * The three pages import from here. Actions, schemas and the error classifier
 * stay internal so a change to how credentials are validated cannot ripple into
 * a component that only needed a form.
 */

export { AuthShell } from "./components/auth-shell";
export { AuthField, AuthFormError } from "./components/auth-field";
export { AuthSubmitButton } from "./components/auth-submit-button";
export { LoginForm } from "./components/login-form";
export { ForgotPasswordForm } from "./components/forgot-password-form";
export { ResetPasswordForm } from "./components/reset-password-form";
export { PasswordInput } from "./components/password-input";

export { forgotPasswordAction, resetPasswordAction } from "./actions/password";
export { loginAction, logoutAction } from "./actions/login";

export { classifyAuthError, toUserMessage } from "./lib/errors";
export type { AuthErrorKind } from "./lib/errors";

export {
  emailSchema,
  forgotPasswordSchema,
  loginSchema,
  MIN_PASSWORD_LENGTH,
  passwordSchema,
  resetPasswordSchema,
} from "./lib/schemas";
export type { AuthActionState } from "./lib/schemas";
