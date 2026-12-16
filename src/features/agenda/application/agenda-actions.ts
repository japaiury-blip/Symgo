import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import {
  createAuthClient,
  noStoreAuth,
  recoveryUser,
  requireAuthOrigin,
} from "@/lib/supabase.server";
import {
  agendaDay,
  agendaDayInput,
  bookingInput,
  registrationInput,
  slotsInput,
  vehicleLookupInput,
  type AgendaDay,
  type VehicleChoice,
  operationQueue,
  operationQueueInput,
  transitionInput,
  operationState,
  attendanceMode,
  attendanceModeInput,
  walkInInput,
  type AttendanceMode,
  type OperationQueue,
  type OperationState,
} from "../domain/agenda-input";

const unavailable = "Não foi possível concluir. Tente novamente.";
type Result<T> = { ok: true; value: T } | { ok: false; message: string };

async function staffContext(tenantId: string) {
  noStoreAuth();
  const config = requireAuthOrigin();
  const secret = process.env["SUPABASE_SECRET_KEY"];
  if (process.env["SYMGO_OPERATIONS_ENABLED"] !== "true" || !secret?.startsWith("sb_secret_")) {
    throw new Error("Operations disabled");
  }
  const client = createAuthClient();
  const { data, error } = await client.auth.getUser();
  const user = data.user;
  if (
    error ||
    !user ||
    user.is_anonymous ||
    !user.email_confirmed_at ||
    recoveryUser() === user.id
  ) {
    throw new Error("Unauthorized");
  }
  const tenant = await client.from("tenants").select("id").eq("id", tenantId).maybeSingle();
  if (tenant.error || !tenant.data) throw new Error("Unauthorized");
  const server = createClient<Database>(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return { client, server, userId: user.id };
}

export const loadAgendaDay = createServerFn({ method: "POST" })
  .inputValidator(agendaDayInput)
  .handler(async ({ data }): Promise<Result<AgendaDay>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const args = {
        p_tenant_id: data.tenantId,
        p_user_id: userId,
        ...(data.day ? { p_day: data.day } : {}),
      };
      const response = await server.rpc("read_agenda_day", args);
      const parsed = agendaDay.safeParse(response.data);
      if (response.error || !parsed.success) return { ok: false, message: unavailable };
      return { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const findVehicle = createServerFn({ method: "POST" })
  .inputValidator(vehicleLookupInput)
  .handler(async ({ data }): Promise<Result<VehicleChoice | null>> => {
    try {
      const { client } = await staffContext(data.tenantId);
      const vehicle = await client
        .from("vehicles")
        .select("id,customer_id,model,plate")
        .eq("tenant_id", data.tenantId)
        .eq("plate", data.plate)
        .maybeSingle();
      if (vehicle.error) return { ok: false, message: unavailable };
      if (!vehicle.data) return { ok: true, value: null };
      const customer = await client
        .from("customers")
        .select("name")
        .eq("tenant_id", data.tenantId)
        .eq("id", vehicle.data.customer_id)
        .single();
      if (customer.error || !customer.data) return { ok: false, message: unavailable };
      return {
        ok: true,
        value: {
          id: vehicle.data.id,
          customerId: vehicle.data.customer_id,
          name: customer.data.name,
          model: vehicle.data.model,
          plate: vehicle.data.plate,
        },
      };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const registerVehicle = createServerFn({ method: "POST" })
  .inputValidator(registrationInput)
  .handler(async ({ data }): Promise<Result<VehicleChoice>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("register_customer_vehicle", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_customer_id: data.customerId,
        p_vehicle_id: data.vehicleId,
        p_name: data.name,
        p_phone: data.phone,
        p_model: data.model,
        p_plate: data.plate,
      });
      if (result.error?.code === "23505")
        return { ok: false, message: "Placa já cadastrada. Busque o veículo novamente." };
      if (result.error || !result.data) return { ok: false, message: unavailable };
      return {
        ok: true,
        value: {
          id: result.data,
          customerId: data.customerId,
          name: data.name,
          model: data.model,
          plate: data.plate,
        },
      };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const loadAvailableSlots = createServerFn({ method: "POST" })
  .inputValidator(slotsInput)
  .handler(async ({ data }): Promise<Result<number[]>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("read_available_slots", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_vehicle_id: data.vehicleId,
        p_service_id: data.serviceId,
        p_day: data.day,
      });
      if (result.error || !result.data) return { ok: false, message: unavailable };
      return { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const createAppointment = createServerFn({ method: "POST" })
  .inputValidator(bookingInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("create_manual_appointment", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_request_id: data.requestId,
        p_customer_id: data.customerId,
        p_vehicle_id: data.vehicleId,
        p_service_id: data.serviceId,
        p_day: data.day,
        p_start_minute: data.startMinute,
      });
      if (result.error?.code === "23514")
        return { ok: false, message: "Horário indisponível. Consulte novamente." };
      if (result.error || !result.data) return { ok: false, message: unavailable };
      return { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const loadOperationQueue = createServerFn({ method: "POST" })
  .inputValidator(operationQueueInput)
  .handler(async ({ data }): Promise<Result<OperationQueue>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const response = await server.rpc("read_operation_queue", {
        p_tenant_id: data.tenantId,
        p_user_id: userId,
      });
      const parsed = operationQueue.safeParse(response.data);
      if (response.error || !parsed.success) return { ok: false, message: unavailable };
      return { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const advanceAppointment = createServerFn({ method: "POST" })
  .inputValidator(transitionInput)
  .handler(async ({ data }): Promise<Result<OperationState>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const response = await server.rpc("transition_appointment", {
        p_tenant_id: data.tenantId,
        p_user_id: userId,
        p_appointment_id: data.appointmentId,
        p_request_id: data.requestId,
        p_expected: data.expected,
        p_next: data.next,
        p_reason: data.reason,
      });
      if (response.error?.code === "23514") {
        return {
          ok: false,
          message: "Etapa indisponível. Confira a ocupação e atualize a agenda.",
        };
      }
      const parsed = operationState.safeParse(response.data);
      if (response.error || !parsed.success) return { ok: false, message: unavailable };
      return { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const receiveWalkIn = createServerFn({ method: "POST" })
  .inputValidator(walkInInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const response = await server.rpc("receive_walk_in", {
        p_tenant_id: data.tenantId,
        p_user_id: userId,
        p_request_id: data.requestId,
        p_customer_id: data.customerId,
        p_vehicle_id: data.vehicleId,
        p_service_ids: data.serviceIds,
      });
      if (response.error?.code === "23514")
        return {
          ok: false,
          message:
            "Confira o modo de atendimento e se o veículo já está na fila ou tem reserva hoje.",
        };
      if (response.error || !response.data) return { ok: false, message: unavailable };
      return { ok: true, value: response.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const changeAttendanceMode = createServerFn({ method: "POST" })
  .inputValidator(attendanceModeInput)
  .handler(async ({ data }): Promise<Result<AttendanceMode>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const response = await server.rpc("set_attendance_mode", {
        p_tenant_id: data.tenantId,
        p_user_id: userId,
        p_mode: data.mode,
      });
      const parsed = attendanceMode.safeParse(response.data);
      if (response.error || !parsed.success) return { ok: false, message: unavailable };
      return { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });
