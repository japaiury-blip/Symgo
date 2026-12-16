import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import {
  trackingSubject,
  trackingReadInput,
  trackingIssueResult,
  trackingProjection,
  type TrackingShare,
  type TrackingProjection,
} from "@/features/tracking/domain/tracking-input";
import {
  newTrackingToken,
  hashTrackingToken,
} from "@/features/tracking/application/tracking-crypto.server";
import {
  saleAccessInput,
  createSaleInput,
  readSaleInput,
  paymentInput,
  reversePaymentInput,
  voidSaleInput,
  saleProjection,
  saleCatalog,
  type SaleProjection,
  type SaleCatalog,
} from "@/features/sales/domain/sale-input";
import {
  financeMonthInput,
  financeEntryInput,
  financeReverseInput,
  financeMonth,
  type FinanceMonth,
} from "@/features/finance/domain/finance-input";
import {
  stockListInput,
  stockCreateInput,
  stockMoveInput,
  stockHistoryInput,
  stockList,
  stockHistory,
  type StockList,
  type StockHistory,
} from "@/features/stock/domain/stock-input";
import type { Database } from "@/lib/database.types";
import {
  createAuthClient,
  noStoreAuth,
  recoveryUser,
  requireAuthOrigin,
} from "@/lib/supabase.server";
import {
  searchCustomersInput,
  customerProfileInput,
  attachVehicleInput,
  customerList,
  customerProfile,
  type CustomerList,
  type CustomerProfile,
} from "@/features/customers/domain/customer-input";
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
  serviceAttendanceMode,
  serviceAttendanceModeInput,
  type ServiceAttendanceMode,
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
      const { client, server, userId } = await staffContext(data.tenantId);
      const args = {
        p_tenant_id: data.tenantId,
        p_user_id: userId,
        ...(data.day ? { p_day: data.day } : {}),
      };
      const [response, modes] = await Promise.all([
        server.rpc("read_agenda_day", args),
        client
          .from("services")
          .select("id,attendance_mode")
          .eq("tenant_id", data.tenantId)
          .eq("active", true),
      ]);
      const parsed = agendaDay.safeParse(response.data);
      if (response.error || modes.error || !parsed.success)
        return { ok: false, message: unavailable };
      const values = new Map(modes.data.map((row) => [row.id, row.attendance_mode]));
      const merged = agendaDay.safeParse({
        ...parsed.data,
        services: parsed.data.services.map((service) => ({
          ...service,
          attendance_mode: values.get(service.id) ?? "inherit",
        })),
      });
      return merged.success
        ? { ok: true, value: merged.data }
        : { ok: false, message: unavailable };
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
      const result = await server.rpc("read_multi_service_slots", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_vehicle_id: data.vehicleId,
        p_service_ids: data.serviceIds,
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
      const result = await server.rpc("create_multi_service_appointment", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_request_id: data.requestId,
        p_customer_id: data.customerId,
        p_vehicle_id: data.vehicleId,
        p_service_ids: data.serviceIds,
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

export const searchCustomers = createServerFn({ method: "POST" })
  .inputValidator(searchCustomersInput)
  .handler(async ({ data }): Promise<Result<CustomerList>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("search_customers", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_query: data.query,
      });
      const parsed = customerList.safeParse(result.data);
      return result.error || !parsed.success
        ? { ok: false, message: unavailable }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const loadCustomerProfile = createServerFn({ method: "POST" })
  .inputValidator(customerProfileInput)
  .handler(async ({ data }): Promise<Result<CustomerProfile>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("read_customer_profile", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_customer_id: data.customerId,
      });
      const parsed = customerProfile.safeParse(result.data);
      return result.error || !parsed.success
        ? { ok: false, message: unavailable }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const attachVehicle = createServerFn({ method: "POST" })
  .inputValidator(attachVehicleInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("attach_customer_vehicle", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_customer_id: data.customerId,
        p_vehicle_id: data.vehicleId,
        p_model: data.model,
        p_plate: data.plate,
      });
      if (result.error?.code === "23505")
        return {
          ok: false,
          message: "Placa já cadastrada. Consulte o veículo antes de alterar o vínculo.",
        };
      return result.error || !result.data
        ? { ok: false, message: unavailable }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const changeServiceAttendanceMode = createServerFn({ method: "POST" })
  .inputValidator(serviceAttendanceModeInput)
  .handler(async ({ data }): Promise<Result<ServiceAttendanceMode>> => {
    try {
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("set_service_attendance_mode", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_service_id: data.serviceId,
        p_mode: data.mode,
      });
      const parsed = serviceAttendanceMode.safeParse(result.data);
      return result.error || !parsed.success
        ? {
            ok: false,
            message: "Confira se o modelo do serviço é compatível com o estabelecimento.",
          }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const issueTrackingLink = createServerFn({ method: "POST" })
  .inputValidator(trackingSubject)
  .handler(async ({ data }): Promise<Result<TrackingShare>> => {
    try {
      if (process.env["SYMGO_TRACKING_ENABLED"] !== "true")
        return { ok: false, message: "Acompanhamento ainda indisponível." };
      const config = requireAuthOrigin();
      const { server, userId } = await staffContext(data.tenantId);
      const token = newTrackingToken();
      const result = await server.rpc("issue_tracking_link", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_subject_id: data.subjectId,
        p_token_hash: await hashTrackingToken(token),
      });
      const parsed = trackingIssueResult.safeParse(result.data);
      if (result.error || !parsed.success) return { ok: false, message: unavailable };
      return {
        ok: true,
        value: {
          url: config.origin + "/?track=1#" + token,
          phone: parsed.data.phone,
          expiresAt: parsed.data.expires_at,
        },
      };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const revokeTrackingLink = createServerFn({ method: "POST" })
  .inputValidator(trackingSubject)
  .handler(async ({ data }): Promise<Result<boolean>> => {
    try {
      if (process.env["SYMGO_TRACKING_ENABLED"] !== "true")
        return { ok: false, message: "Acompanhamento ainda indisponível." };
      const { server, userId } = await staffContext(data.tenantId);
      const result = await server.rpc("revoke_tracking_link", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_subject_id: data.subjectId,
      });
      return result.error || result.data !== true
        ? { ok: false, message: unavailable }
        : { ok: true, value: true };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const readTrackingLink = createServerFn({ method: "POST" })
  .inputValidator(trackingReadInput)
  .handler(async ({ data }): Promise<Result<TrackingProjection>> => {
    noStoreAuth();
    const invalid = "Link indisponível. Solicite um novo link ao estabelecimento.";
    try {
      const config = requireAuthOrigin();
      const secret = process.env["SUPABASE_SECRET_KEY"];
      if (process.env["SYMGO_TRACKING_ENABLED"] !== "true" || !secret?.startsWith("sb_secret_"))
        return { ok: false, message: invalid };
      const server = createClient<Database>(config.url, secret, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const result = await server.rpc("read_tracking_link", {
        p_token_hash: await hashTrackingToken(data.token),
      });
      const parsed = trackingProjection.safeParse(result.data);
      return result.error || !parsed.success
        ? { ok: false, message: invalid }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: invalid };
    }
  });

async function salesContext(tenantId: string) {
  if (process.env["SYMGO_SALES_ENABLED"] !== "true") throw new Error("Sales disabled");
  const context = await staffContext(tenantId);
  const member = await context.client
    .from("tenant_memberships")
    .select("role,can_receive_payments")
    .eq("tenant_id", tenantId)
    .eq("user_id", context.userId)
    .eq("status", "active")
    .single();
  if (member.error || (member.data.role !== "owner" && !member.data.can_receive_payments))
    throw new Error("Sales unauthorized");
  return { ...context, isOwner: member.data.role === "owner" };
}

export const loadSaleCatalog = createServerFn({ method: "POST" })
  .inputValidator(saleAccessInput)
  .handler(async ({ data }): Promise<Result<SaleCatalog>> => {
    try {
      const { client } = await salesContext(data.tenantId);
      const result = await client
        .from("services")
        .select("id,name,price_cents")
        .eq("tenant_id", data.tenantId)
        .eq("active", true)
        .order("name")
        .limit(200);
      const parsed = saleCatalog.safeParse(result.data);
      return result.error || !parsed.success
        ? { ok: false, message: unavailable }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: "Vendas indisponíveis ou acesso não autorizado." };
    }
  });

export const createSale = createServerFn({ method: "POST" })
  .inputValidator(createSaleInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId } = await salesContext(data.tenantId);
      const result = await server.rpc("create_service_sale", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_request_id: data.requestId,
        ...(data.source === "order"
          ? { p_work_order_id: data.orderId }
          : { p_service_ids: data.serviceIds }),
      });
      return result.error || !result.data
        ? { ok: false, message: unavailable }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const readSale = createServerFn({ method: "POST" })
  .inputValidator(readSaleInput)
  .handler(async ({ data }): Promise<Result<SaleProjection | null>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      const result = await server.rpc("read_service_sale", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        ...(data.source === "order"
          ? { p_work_order_id: data.orderId }
          : { p_sale_id: data.saleId }),
      });
      if (result.error) return { ok: false, message: unavailable };
      if (result.data === null) return { ok: true, value: null };
      const parsed = saleProjection.safeParse(result.data);
      return parsed.success
        ? { ok: true, value: { ...parsed.data, can_manage: isOwner } }
        : { ok: false, message: unavailable };
    } catch {
      return { ok: false, message: "Vendas indisponíveis ou acesso não autorizado." };
    }
  });

export const recordSalePayment = createServerFn({ method: "POST" })
  .inputValidator(paymentInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId } = await salesContext(data.tenantId);
      const result = await server.rpc("record_manual_payment", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_sale_id: data.saleId,
        p_request_id: data.requestId,
        p_method: data.method,
        p_amount_cents: data.amountCents,
      });
      if (result.error?.code === "23514")
        return { ok: false, message: "Confira o saldo em aberto e atualize a comanda." };
      return result.error || !result.data
        ? { ok: false, message: unavailable }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const reverseSalePayment = createServerFn({ method: "POST" })
  .inputValidator(reversePaymentInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("reverse_manual_payment", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_sale_id: data.saleId,
        p_payment_id: data.paymentId,
        p_request_id: data.requestId,
        p_reason: data.reason,
      });
      return result.error || !result.data
        ? { ok: false, message: "Confira o histórico antes de repetir o estorno." }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const voidSale = createServerFn({ method: "POST" })
  .inputValidator(voidSaleInput)
  .handler(async ({ data }): Promise<Result<boolean>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("void_service_sale", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_sale_id: data.saleId,
        p_reason: data.reason,
      });
      return result.error || result.data !== true
        ? { ok: false, message: "Confira a comanda e estorne os recebimentos antes de cancelar." }
        : { ok: true, value: true };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const loadFinanceMonth = createServerFn({ method: "POST" })
  .inputValidator(financeMonthInput)
  .handler(async ({ data }): Promise<Result<FinanceMonth>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("read_finance_month", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_offset: data.offset,
        ...(data.month ? { p_month: data.month } : {}),
      });
      const parsed = financeMonth.safeParse(result.data);
      return result.error || !parsed.success
        ? { ok: false, message: unavailable }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: "Financeiro indisponível ou acesso não autorizado." };
    }
  });

export const addFinanceEntry = createServerFn({ method: "POST" })
  .inputValidator(financeEntryInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("add_finance_entry", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_request_id: data.requestId,
        p_direction: data.direction,
        p_category: data.category,
        p_description: data.description,
        p_amount_cents: data.amountCents,
        p_day: data.day,
      });
      return result.error || !result.data
        ? { ok: false, message: unavailable }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const reverseFinanceEntry = createServerFn({ method: "POST" })
  .inputValidator(financeReverseInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("reverse_finance_entry", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_entry_id: data.entryId,
        p_request_id: data.requestId,
        p_reason: data.reason,
      });
      return result.error || !result.data
        ? { ok: false, message: unavailable }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const loadStockItems = createServerFn({ method: "POST" })
  .inputValidator(stockListInput)
  .handler(async ({ data }): Promise<Result<StockList>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("read_stock_items", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_offset: data.offset,
      });
      const parsed = stockList.safeParse(result.data);
      return result.error || !parsed.success
        ? { ok: false, message: unavailable }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const createStockItem = createServerFn({ method: "POST" })
  .inputValidator(stockCreateInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("create_stock_item", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_request_id: data.requestId,
        p_name: data.name,
        p_purpose: data.purpose,
        p_unit: data.unit,
        p_minimum_qty: data.minimumQty,
        ...(data.priceCents !== undefined ? { p_sale_price_cents: data.priceCents } : {}),
      });
      if (result.error?.code === "23505")
        return { ok: false, message: "Já existe um item com esse nome." };
      return result.error || !result.data
        ? { ok: false, message: unavailable }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const moveStockItem = createServerFn({ method: "POST" })
  .inputValidator(stockMoveInput)
  .handler(async ({ data }): Promise<Result<string>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("move_stock_item", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_request_id: data.requestId,
        p_item_id: data.itemId,
        p_delta_qty: data.delta,
        p_reason: data.reason,
      });
      if (result.error?.code === "23514")
        return { ok: false, message: "Quantidade incompatível com o saldo disponível." };
      return result.error || !result.data
        ? { ok: false, message: unavailable }
        : { ok: true, value: result.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });

export const loadStockHistory = createServerFn({ method: "POST" })
  .inputValidator(stockHistoryInput)
  .handler(async ({ data }): Promise<Result<StockHistory>> => {
    try {
      const { server, userId, isOwner } = await salesContext(data.tenantId);
      if (!isOwner) return { ok: false, message: "Acesso não autorizado." };
      const result = await server.rpc("read_stock_movements", {
        p_user_id: userId,
        p_tenant_id: data.tenantId,
        p_item_id: data.itemId,
        p_offset: data.offset,
      });
      const parsed = stockHistory.safeParse(result.data);
      return result.error || !parsed.success
        ? { ok: false, message: unavailable }
        : { ok: true, value: parsed.data };
    } catch {
      return { ok: false, message: unavailable };
    }
  });
