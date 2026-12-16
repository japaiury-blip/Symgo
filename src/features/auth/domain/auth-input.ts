import { z } from "zod";

const email = z.string().trim().email().max(254);
const currentPassword = z.string().min(1).max(128);
const newPassword = z.string().min(12).max(128);

export const authInput = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("login"), email, password: currentPassword }),
  z.object({ mode: z.literal("signup"), email, password: newPassword }),
  z.object({ mode: z.literal("reset"), email }),
  z.object({ mode: z.literal("new-password"), password: newPassword }),
]);

export const callbackInput = z.object({ code: z.string().min(1).max(2048) });

export type AuthInput = z.infer<typeof authInput>;

export type AuthState =
  | { kind: "unconfigured" }
  | { kind: "signed-out"; google: boolean }
  | { kind: "recovery" }
  | {
      kind: "signed-in";
      onboarding: boolean;
      tenants: {
        id: string;
        name: string;
        slug: string;
        role: string;
        canReceivePayments?: boolean;
        completedSteps: string[] | null;
        attendanceMode?: "queue" | "booking" | "hybrid";
      }[];
    }
  | { kind: "error" };

export type AuthResult =
  | { ok: true; next: "refresh" | "check-email" | "reset-email" | "password-updated" }
  | { ok: false; message: string };
