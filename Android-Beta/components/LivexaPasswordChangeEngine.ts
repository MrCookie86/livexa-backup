import { supabase } from '../supabaseClient';

// Enable only after server-side current password
// enforcement has been activated and tested.
export const LIVEXA_PASSWORD_CHANGE_ENABLED = true;

export type PasswordChangeInput = {
  expectedUserId: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type PasswordChangeResult =
  | { success: true }
  | { success: false; message: string };

let passwordChangeInProgress = false;

export function validateLivexaPasswordChange(
  input: PasswordChangeInput
): string | null {
  if (!input.expectedUserId) {
    return 'Authentication required.';
  }

  if (!input.currentPassword) {
    return 'Enter your current password.';
  }

  if (input.newPassword.length < 8) {
    return 'New password must contain at least 8 characters.';
  }

  if (input.newPassword === input.currentPassword) {
    return 'Choose a password different from your current password.';
  }

  if (input.newPassword !== input.confirmPassword) {
    return 'New passwords do not match.';
  }

  return null;
}

export async function changeLivexaPassword(
  input: PasswordChangeInput
): Promise<PasswordChangeResult> {
  if (!LIVEXA_PASSWORD_CHANGE_ENABLED) {
    return {
      success: false,
      message: 'Password change is currently unavailable.',
    };
  }

  if (passwordChangeInProgress) {
    return {
      success: false,
      message: 'A password change is already in progress.',
    };
  }

  const validationError = validateLivexaPasswordChange(input);

  if (validationError) {
    return {
      success: false,
      message: validationError,
    };
  }

  passwordChangeInProgress = true;

  try {
    const { data: initial, error: initialError } =
      await supabase.auth.getSession();

    if (
      initialError ||
      initial.session?.user.id !== input.expectedUserId
    ) {
      return {
        success: false,
        message: 'Your account session has changed.',
      };
    }

    const { data: verified, error: verificationError } =
      await supabase.auth.getUser();

    if (
      verificationError ||
      verified.user?.id !== input.expectedUserId
    ) {
      return {
        success: false,
        message: 'Unable to verify your account.',
      };
    }

    const { data: current, error: currentError } =
      await supabase.auth.getSession();

    if (
      currentError ||
      current.session?.user.id !== input.expectedUserId
    ) {
      return {
        success: false,
        message: 'Your account session has changed.',
      };
    }

    const { data, error } =
      await supabase.auth.updateUser({
        current_password: input.currentPassword,
        password: input.newPassword,
      });

    if (error) {
      return {
        success: false,
        message:
          'Unable to change password. Check your current password and try again.',
      };
    }

    if (data.user?.id !== input.expectedUserId) {
      return {
        success: false,
        message: 'Unable to confirm the password change.',
      };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      message:
        'Unable to confirm the password change. Please try again.',
    };
  } finally {
    passwordChangeInProgress = false;
  }
}