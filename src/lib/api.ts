// Client API centralisé. L'URL de base vient de NEXT_PUBLIC_API_URL (.env.local).
// Le préfixe /api/v1 est ajouté ici, une seule fois.

import type {
  BulkResult,
  OrderReturn,
  OrderReturnsInfo,
  ProAccount,
  ProDocKind,
  ProRequestInput,
  ReturnActionInput,
  ReturnCreateInput,
  VinLookup,
  DashboardPeriodParam,
  DashboardResponse,
  Page,
  Part,
  PartBulkRead,
  PartCreateInput,
  PartDetail,
  PartOrderHistoryRow,
  PartStatRow,
  PaymentPriority,
  PaymentRequest,
  PaymentRequestCreateInput,
  PaymentRequestUpdateInput,
  PaymentStatus,
  PurchaseOrder,
  PurchaseOrderCreateInput,
  Supplier,
  VehicleBrand,
  VehicleModel,
  VehicleModelWithBrand,
  InventoryCount,
  InventoryCountCreateInput,
  PartInventoryHistoryRow,
  PurchaseRequest,
  PurchaseRequestCreateInput,
  BcStatus,
  CurrentUser,
  ManagedUser,
  UserCreateInput,
  UserUpdateInput,
  UserRole,
  SupplyRequest,
  SupplyRequestCreateInput,
  SupplyStatus,
  BcFromSupplyInput,
  InventoryEditImpact,
  AuditEntry,
  OrderLineInput,
  OrderInventoryImpact,
  SalesClient,
  SalesClientInput,
  SalesProduct,
  SalesProductInput,
  SalesOrder,
  SalesOrderInput,
  SalesPayment,
  SalesPaymentInput,
  ClientLedger,
  SalesDashboard,
  ProformaStatus,
  SalesProforma,
  SalesProformaInput,
  ProformaConvertInput,
  CenterStatus,
  CenterRequest,
  CenterRequestInput,
  PreparationList,
  DeliveryNote,
  DeliverableSale,
  DeliveryNoteInput,
  TariffPriceInput,
  TariffPrice,
  ArticlePricesView,
  TariffArticle,
  TariffArticleInput,
  SupplierPricesView,
  TariffSupplier,
  TariffSupplierInput,
  SaleLinesUpdateInput,
  TariffBrand,
  TariffModel,
  SalesInvoice,
  CatalogueItem,
  CatalogueItemInput,
  CatalogueItemSummary,
  CatalogueFacets,
  CatalogueListQuery,
  CataloguePhoto,
  ShopProduct,
  ShopProductDetail,
  ShopProductQuery,
  ShopFacets,
  Cart,
  CartLineInput,
  ShopOrder,
  ShopOrderAdmin,
  FulfillmentChoice,
  CatalogueDemandRow,
  MarketplaceDashboard,
  OrderReview,
  PaymentOperator,
  OrderProductReview,
  ProductReview,
  ProductReviewAdminSummary,
  ProductReviewInput,
  ProductReviewsPage,
  ReviewInput,
  ReviewSummary,
  PickupPoint,
  PickupPointInput,
  ConversationSummary,
  ConversationDetail,
  MessageReportReason,
  RegisterInput,
  ClientProfile,
  ProfileUpdate,
  ClientVehicle,
  ClientVehicleInput,
  ClientAddress,
  ClientAddressInput,
  VehicleOption,
  ShopOrderStatus,
  VinPattern,
  VinPatternPage,
  VinPatternStatus,
  SearchSynonym,
  AdminStatus,
  ShopStatus,
  StatusInput,
  AdminVideo,
  ShopVideo,
  VideoEventKind,
  VideoFeedPage,
  VideoInput,
} from "./types";

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
const BASE_URL = API_ORIGIN + "/api/v1";

// Le backend renvoie certains chemins absolus côté API (ex. « /api/v1/catalogue/photos/… ») :
// on les préfixe par l'origine de l'API pour pouvoir les utiliser dans un <img src>.
export function apiAssetUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return API_ORIGIN + (path.startsWith("/") ? path : "/" + path);
}


const convBase = (side: "client" | "admin") => (side === "client" ? "/shop/conversations" : "/conversations");

const ACCESS_KEY = "gocab_token";
const REFRESH_KEY = "gocab_refresh";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}
export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}
export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}
export function setAccessToken(access: string): void {
  localStorage.setItem(ACCESS_KEY, access);
}
export function clearToken(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

// Callback appelé quand le backend renvoie 401 (token absent/expiré/invalide).
// L'AuthProvider s'y branche pour déconnecter et rediriger vers /login.
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  status: number;
  detail: string;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

type QueryValue = string | number | boolean | null | undefined;
type Query = Record<string, QueryValue>;

function buildUrl(path: string, query?: Query): string {
  const url = new URL(BASE_URL + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

// Un seul refresh à la fois : les requêtes qui tombent en 401 pendant
// un refresh en cours attendent le même résultat au lieu d'en lancer chacune un.
let refreshPromise: Promise<string | null> | null = null;

async function doRefresh(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;
  try {
    const res = await fetch(buildUrl("/auth/refresh"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setTokens(data.access_token, data.refresh_token); // rotation : on stocke le nouveau couple
    return data.access_token as string;
  } catch {
    return null;
  }
}

// Garantit qu'un seul refresh réseau tourne à la fois.
function refreshAccess(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}


async function request<T>(
  method: string,
  path: string,
  opts: { query?: Query; body?: unknown } = {},
  _retry = false
): Promise<T> {
  // FormData (envoi de fichiers) : le navigateur pose lui-même le Content-Type multipart.
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  const headers: Record<string, string> = isForm ? {} : { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const init: RequestInit = { method, headers, cache: "no-store" };
  if (opts.body !== undefined) init.body = isForm ? (opts.body as FormData) : JSON.stringify(opts.body);

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), init);
  } catch {
    throw new ApiError(0, "Impossible de joindre l'API. Vérifiez qu'elle est démarrée.");
  }

  // 401 → on tente UN refresh puis on rejoue la requête une seule fois.
  if (res.status === 401 && !_retry) {
    const newAccess = await refreshAccess();
    if (newAccess) {
      return request<T>(method, path, opts, true); // rejoue avec le nouveau token
    }
    if (!token) throw new ApiError(401, "Connectez-vous pour continuer.");
    // Refresh échoué → vraie déconnexion.
    clearToken();
    if (onUnauthorized) onUnauthorized();
    throw new ApiError(401, "Session expirée. Veuillez vous reconnecter.");
  }
  if (res.status === 401 && _retry) {
    // Même après refresh, toujours 401 → on abandonne.
    clearToken();
    if (onUnauthorized) onUnauthorized();
    throw new ApiError(401, "Session expirée. Veuillez vous reconnecter.");
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail =
      (data && typeof data === "object" && "detail" in data && String(data.detail)) ||
      `Erreur ${res.status}`;
    throw new ApiError(res.status, detail);
  }
  return data as T;
}

// Le moteur bulk renvoie 200/201 (tout OK), 207 (succès partiel) ou 422
// (atomique échoué). Dans les trois cas le corps est une BulkResult exploitable :
// on la retourne telle quelle. Seuls un 422 SANS enveloppe (erreur de validation
// Pydantic classique, ex. batch vide) ou une panne réseau lèvent une ApiError.
async function bulkRequest<T>(
  method: string,
  path: string,
  body: unknown,
  _retry = false
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path), {
      method,
      headers,
      cache: "no-store",
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Impossible de joindre l'API. Vérifiez qu'elle est démarrée.");
  }

  // 401 → on tente UN refresh puis on rejoue, comme dans request.
  if (res.status === 401 && !_retry) {
    const newAccess = await refreshAccess();
    if (newAccess) {
      return bulkRequest<T>(method, path, body, true);
    }
    clearToken();
    if (onUnauthorized) onUnauthorized();
    throw new ApiError(401, "Session expirée. Veuillez vous reconnecter.");
  }
  if (res.status === 401 && _retry) {
    clearToken();
    if (onUnauthorized) onUnauthorized();
    throw new ApiError(401, "Session expirée. Veuillez vous reconnecter.");
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  const isEnvelope =
    data && typeof data === "object" && "summary" in data && "failed" in data;
  if (isEnvelope) {
    return data as T;
  }

  const detail =
    (data && typeof data === "object" && "detail" in data && String(data.detail)) ||
    `Erreur ${res.status}`;
  throw new ApiError(res.status, detail);
}


export const api = {
  // ---- Dashboard ----
  dashboard(query: {
    period?: DashboardPeriodParam;
    start_date?: string;
    end_date?: string;
    brand_id?: string;
    vehicle_model_id?: string;
  }): Promise<DashboardResponse> {
    return request<DashboardResponse>("GET", "/dashboard", { query });
  },

  // ---- Marques ----
  listBrands(query: { search?: string; page?: number; limit?: number } = {}): Promise<Page<VehicleBrand>> {
    return request<Page<VehicleBrand>>("GET", "/vehicle-brands", { query: { limit: 100, ...query } });
  },
  createBrand(body: { name: string }): Promise<VehicleBrand> {
    return request<VehicleBrand>("POST", "/vehicle-brands", { body });
  },
  updateBrand(id: string, body: { name: string }): Promise<VehicleBrand> {
    return request<VehicleBrand>("PATCH", `/vehicle-brands/${id}`, { body });
  },
  deleteBrand(id: string): Promise<void> {
    return request<void>("DELETE", `/vehicle-brands/${id}`);
  },
  uploadBrandLogo(id: string, file: File): Promise<VehicleBrand> {
    const form = new FormData();
    form.append("file", file);
    return request<VehicleBrand>("POST", `/vehicle-brands/${id}/logo`, { body: form });
  },
  deleteBrandLogo(id: string): Promise<VehicleBrand> {
    return request<VehicleBrand>("DELETE", `/vehicle-brands/${id}/logo`);
  },
  uploadModelPhoto(id: string, file: File): Promise<VehicleModel> {
    const form = new FormData();
    form.append("file", file);
    return request<VehicleModel>("POST", `/vehicle-models/${id}/photo`, { body: form });
  },
  deleteModelPhoto(id: string): Promise<VehicleModel> {
    return request<VehicleModel>("DELETE", `/vehicle-models/${id}/photo`);
  },
  brandModels(brandId: string): Promise<VehicleModel[]> {
    return request<VehicleModel[]>("GET", `/vehicle-brands/${brandId}/models`);
  },

  // ---- Modèles ----
  listModels(query: { brand_id?: string; search?: string; page?: number; limit?: number } = {}): Promise<Page<VehicleModel>> {
    return request<Page<VehicleModel>>("GET", "/vehicle-models", { query: { limit: 100, ...query } });
  },
  getModel(id: string): Promise<VehicleModelWithBrand> {
    return request<VehicleModelWithBrand>("GET", `/vehicle-models/${id}`);
  },
  createModel(body: { brand_id: string; name: string }): Promise<VehicleModel> {
    return request<VehicleModel>("POST", "/vehicle-models", { body });
  },
  updateModel(id: string, body: { name: string }): Promise<VehicleModel> {
    return request<VehicleModel>("PATCH", `/vehicle-models/${id}`, { body });
  },
  deleteModel(id: string): Promise<void> {
    return request<void>("DELETE", `/vehicle-models/${id}`);
  },

  // ---- Pièces ----
  listParts(query: { search?: string; brand_id?: string; vehicle_model_id?: string; universal?: boolean; page?: number; limit?: number } = {}): Promise<Page<PartDetail>> {
    return request<Page<PartDetail>>("GET", "/parts", { query: { limit: 20, ...query } });
  },
  getPart(id: string): Promise<PartDetail> {
    return request<PartDetail>("GET", `/parts/${id}`);
  },
  partOrderHistory(
    id: string,
    query: { start_date?: string; end_date?: string; supplier_id?: string } = {}
  ): Promise<PartOrderHistoryRow[]> {
    return request<PartOrderHistoryRow[]>("GET", `/parts/${id}/order-history`, { query });
  },
  createPart(body: { reference: string; designation: string; vehicle_model_ids: string[]; category?: string | null }): Promise<PartDetail> {
    return request<PartDetail>("POST", "/parts", { body });
  },
  updatePart(id: string, body: Partial<{ reference: string; designation: string; vehicle_model_ids: string[]; category: string | null }>): Promise<PartDetail> {
    return request<PartDetail>("PATCH", `/parts/${id}`, { body });
  },
  deletePart(id: string): Promise<void> {
    return request<void>("DELETE", `/parts/${id}`);
  },

  // ---- Pièces : bulk ----
  bulkCreateParts(
    atomic: boolean,
    items: PartCreateInput[]
  ): Promise<BulkResult<PartBulkRead, PartCreateInput>> {
    return bulkRequest<BulkResult<PartBulkRead, PartCreateInput>>(
      "POST",
      "/parts/bulk",
      { atomic, items }
    );
  },
  bulkDeleteParts(atomic: boolean, ids: string[]): Promise<BulkResult<string, string>> {
    return bulkRequest<BulkResult<string, string>>("POST", "/parts/bulk/delete", {
      atomic,
      items: ids,
    });
  },

  // ---- Fournisseurs ----
  listSuppliers(query: { search?: string; page?: number; limit?: number } = {}): Promise<Page<Supplier>> {
    return request<Page<Supplier>>("GET", "/suppliers", { query: { limit: 100, ...query } });
  },
  createSupplier(body: { name: string; phone?: string | null; email?: string | null }): Promise<Supplier> {
    return request<Supplier>("POST", "/suppliers", { body });
  },
  updateSupplier(id: string, body: Partial<{ name: string; phone: string | null; email: string | null }>): Promise<Supplier> {
    return request<Supplier>("PATCH", `/suppliers/${id}`, { body });
  },
  deleteSupplier(id: string): Promise<void> {
    return request<void>("DELETE", `/suppliers/${id}`);
  },

  // ---- Commandes ----
  listOrders(query: {
    search?: string;
    start_date?: string;
    end_date?: string;
    supplier_id?: string;
    part_id?: string;
    brand_id?: string;
    vehicle_model_id?: string;
    sort?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<Page<PurchaseOrder>> {
    return request<Page<PurchaseOrder>>("GET", "/purchase-orders", { query: { limit: 20, ...query } });
  },
  getOrder(id: string): Promise<PurchaseOrder> {
    return request<PurchaseOrder>("GET", `/purchase-orders/${id}`);
  },
  createOrder(body: PurchaseOrderCreateInput): Promise<PurchaseOrder> {
    return request<PurchaseOrder>("POST", "/purchase-orders", { body });
  },
  deleteOrder(id: string): Promise<void> {
    return request<void>("DELETE", `/purchase-orders/${id}`);
  },

  // ---- Statistiques ----
  partsStats(query: {
    start_date?: string;
    end_date?: string;
    part_id?: string;
    supplier_id?: string;
    brand_id?: string;
    vehicle_model_id?: string;
  } = {}): Promise<PartStatRow[]> {
    return request<PartStatRow[]>("GET", "/statistics/parts", { query });
  },

  // ---- Export ----
  exportUrl(query: {
    start_date?: string;
    end_date?: string;
    part_id?: string;
    supplier_id?: string;
    brand_id?: string;
    vehicle_model_id?: string;
  } = {}): string {
    return buildUrl("/exports/parts-orders", query);
  },

  // ---- Demandes de paiement ----
  listPaymentRequests(query: {
    search?: string;
    status?: PaymentStatus;
    priority?: PaymentPriority;
    supplier_id?: string;
    start_date?: string;
    end_date?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<Page<PaymentRequest>> {
    return request<Page<PaymentRequest>>("GET", "/payment-requests", { query: { limit: 20, ...query } });
  },
  getPaymentRequest(id: string): Promise<PaymentRequest> {
    return request<PaymentRequest>("GET", `/payment-requests/${id}`);
  },
  createPaymentRequest(body: PaymentRequestCreateInput): Promise<PaymentRequest> {
    return request<PaymentRequest>("POST", "/payment-requests", { body });
  },
  updatePaymentRequest(id: string, body: PaymentRequestUpdateInput): Promise<PaymentRequest> {
    return request<PaymentRequest>("PATCH", `/payment-requests/${id}`, { body });
  },
  markPaymentPaid(id: string): Promise<PaymentRequest> {
    return request<PaymentRequest>("POST", `/payment-requests/${id}/mark-paid`);
  },
  markPaymentUnpaid(id: string): Promise<PaymentRequest> {
    return request<PaymentRequest>("POST", `/payment-requests/${id}/mark-unpaid`);
  },
  deletePaymentRequest(id: string): Promise<void> {
    return request<void>("DELETE", `/payment-requests/${id}`);
  },
  paymentExportUrl(query: {
    search?: string;
    status?: PaymentStatus;
    priority?: PaymentPriority;
    supplier_id?: string;
    start_date?: string;
    end_date?: string;
  } = {}): string {
    return buildUrl("/payment-requests/export", query);
  },


  // ---- Inventaire ----
  listInventoryCounts(query: {
    search?: string;
    start_date?: string;
    end_date?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<Page<InventoryCount>> {
    return request<Page<InventoryCount>>("GET", "/inventory/counts", { query: { limit: 20, ...query } });
  },
  getInventoryCount(id: string): Promise<InventoryCount> {
    return request<InventoryCount>("GET", `/inventory/counts/${id}`);
  },
  createInventoryCount(body: InventoryCountCreateInput): Promise<InventoryCount> {
    return request<InventoryCount>("POST", "/inventory/counts", { body });
  },
  updateInventoryCount(
    id: string,
    body: Partial<InventoryCountCreateInput>
  ): Promise<InventoryCount> {
    return request<InventoryCount>("PATCH", `/inventory/counts/${id}`, { body });
  },
  deleteInventoryCount(id: string): Promise<void> {
    return request<void>("DELETE", `/inventory/counts/${id}`);
  },
  partInventoryHistory(partId: string): Promise<PartInventoryHistoryRow[]> {
    return request<PartInventoryHistoryRow[]>("GET", `/inventory/parts/${partId}/history`);
  },
  inventoryExportUrl(countId: string): string {
    return buildUrl(`/inventory/counts/${countId}/export`);
  },


  // ---- Bons de commande ----
  listPurchaseRequests(query: {
    search?: string;
    status?: BcStatus;
    supplier_id?: string;
    start_date?: string;
    end_date?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<Page<PurchaseRequest>> {
    return request<Page<PurchaseRequest>>("GET", "/purchase-requests", { query: { limit: 20, ...query } });
  },
  getPurchaseRequest(id: string): Promise<PurchaseRequest> {
    return request<PurchaseRequest>("GET", `/purchase-requests/${id}`);
  },
  createPurchaseRequest(body: PurchaseRequestCreateInput): Promise<PurchaseRequest> {
    return request<PurchaseRequest>("POST", "/purchase-requests", { body });
  },
  updatePurchaseRequest(id: string, body: Partial<PurchaseRequestCreateInput>): Promise<PurchaseRequest> {
    return request<PurchaseRequest>("PATCH", `/purchase-requests/${id}`, { body });
  },
  sendPurchaseRequest(id: string): Promise<PurchaseRequest> {
    return request<PurchaseRequest>("POST", `/purchase-requests/${id}/send`);
  },
  receivePurchaseRequest(id: string, purchaseOrderId?: string | null): Promise<PurchaseRequest> {
    return request<PurchaseRequest>("POST", `/purchase-requests/${id}/receive`, {
      body: { purchase_order_id: purchaseOrderId ?? null },
    });
  },
  reopenPurchaseRequest(id: string): Promise<PurchaseRequest> {
    return request<PurchaseRequest>("POST", `/purchase-requests/${id}/reopen`);
  },
  deletePurchaseRequest(id: string): Promise<void> {
    return request<void>("DELETE", `/purchase-requests/${id}`);
  },
  bcPdfUrl(id: string): string {
    return buildUrl(`/purchase-requests/${id}/pdf`);
  },
  bcExcelUrl(id: string): string {
    return buildUrl(`/purchase-requests/${id}/excel`);
  },


  // ---- Authentification ----
  async login(username: string, password: string): Promise<{ access_token: string; refresh_token: string }> {
    const body = new URLSearchParams();
    body.set("username", username);
    body.set("password", password);
    let res: Response;
    try {
      res = await fetch(buildUrl("/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
    } catch {
      throw new ApiError(0, "Impossible de joindre l'API.");
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new ApiError(res.status, data?.detail || "Identifiant ou mot de passe incorrect.");
    }
    return data;
  },


  async register(data: RegisterInput): Promise<{ access_token: string; refresh_token: string }> {
    let res: Response;
    try {
      res = await fetch(buildUrl("/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } catch {
      throw new ApiError(0, "Impossible de joindre l'API.");
    }
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const d = json?.detail;
      const msg = Array.isArray(d)
        ? d.map((x: { msg?: string }) => x.msg).filter(Boolean).join(" · ")
        : d || "Inscription impossible.";
      throw new ApiError(res.status, msg);
    }
    return json;
  },

  me(): Promise<CurrentUser> {
    return request<CurrentUser>("GET", "/auth/me");
  },

  async logout(): Promise<void> {
    const refresh = getRefreshToken();
    if (refresh) {
      try {
        await fetch(buildUrl("/auth/logout"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refresh }),
        });
      } catch {
        /* on ignore : on nettoie côté client de toute façon */
      }
    }
  },


  // ---- Utilisateurs (admin) ----
  listUsers(query: {
    search?: string;
    role?: UserRole;
    is_active?: boolean;
    page?: number;
    limit?: number;
  } = {}): Promise<Page<ManagedUser>> {
    return request<Page<ManagedUser>>("GET", "/users", { query: { limit: 20, ...query } });
  },
  createUser(body: UserCreateInput): Promise<ManagedUser> {
    return request<ManagedUser>("POST", "/users", { body });
  },
  updateUser(id: string, body: UserUpdateInput): Promise<ManagedUser> {
    return request<ManagedUser>("PATCH", `/users/${id}`, { body });
  },
  resetUserPassword(id: string, newPassword: string): Promise<void> {
    return request<void>("POST", `/users/${id}/reset-password`, {
      body: { new_password: newPassword },
    });
  },
  activateUser(id: string): Promise<ManagedUser> {
    return request<ManagedUser>("POST", `/users/${id}/activate`);
  },
  deactivateUser(id: string): Promise<ManagedUser> {
    return request<ManagedUser>("POST", `/users/${id}/deactivate`);
  },
  deleteUser(id: string): Promise<void> {
    return request<void>("DELETE", `/users/${id}`);
  },

  // ---- Besoins d'approvisionnement ----
  listSupplyRequests(query: {
    search?: string;
    status?: SupplyStatus;
    start_date?: string;
    end_date?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<Page<SupplyRequest>> {
    return request<Page<SupplyRequest>>("GET", "/supply-requests", { query: { limit: 20, ...query } });
  },
  getSupplyRequest(id: string): Promise<SupplyRequest> {
    return request<SupplyRequest>("GET", `/supply-requests/${id}`);
  },
  createSupplyRequest(body: SupplyRequestCreateInput): Promise<SupplyRequest> {
    return request<SupplyRequest>("POST", "/supply-requests", { body });
  },
  updateSupplyRequest(id: string, body: Partial<SupplyRequestCreateInput>): Promise<SupplyRequest> {
    return request<SupplyRequest>("PATCH", `/supply-requests/${id}`, { body });
  },
  markSupplyFulfilled(id: string): Promise<SupplyRequest> {
    return request<SupplyRequest>("POST", `/supply-requests/${id}/mark-fulfilled`);
  },
  reopenSupplyRequest(id: string): Promise<SupplyRequest> {
    return request<SupplyRequest>("POST", `/supply-requests/${id}/reopen`);
  },
  deleteSupplyRequest(id: string): Promise<void> {
    return request<void>("DELETE", `/supply-requests/${id}`);
  },
  supplyExportUrl(query: { status?: SupplyStatus } = {}): string {
    return buildUrl("/supply-requests/export", query);
  },
  
  // Créer un bon de commande depuis un besoin (admin, permet l'éclatement)
  createBcFromSupply(body: BcFromSupplyInput): Promise<PurchaseRequest> {
    return request<PurchaseRequest>("POST", "/purchase-requests/from-supply", { body });
  },

  // ---- Édition inventaire ----
  inventoryEditImpact(id: string): Promise<InventoryEditImpact> {
    return request<InventoryEditImpact>("GET", `/inventory/counts/${id}/edit-impact`);
  },
  inventoryCountAudit(id: string): Promise<AuditEntry[]> {
    return request<AuditEntry[]>("GET", `/inventory/counts/${id}/audit`);
  },

  // ---- Édition commande ----
  editOrderLines(id: string, items: OrderLineInput[]): Promise<PurchaseOrder> {
    return request<PurchaseOrder>("PATCH", `/purchase-orders/${id}/lines`, {
      body: { items },
    });
  },
  orderAudit(id: string): Promise<AuditEntry[]> {
    return request<AuditEntry[]>("GET", `/purchase-orders/${id}/audit`);
  },
  orderInventoryImpact(id: string): Promise<OrderInventoryImpact> {
    return request<OrderInventoryImpact>("GET", `/purchase-orders/${id}/inventory-impact`);
  },

  // ============ VENTES : Clients ============
  listSalesClients(query: { search?: string; page?: number; limit?: number } = {}): Promise<Page<SalesClient>> {
    return request<Page<SalesClient>>("GET", "/sales/clients", { query: { limit: 50, ...query } });
  },
  createSalesClient(body: SalesClientInput): Promise<SalesClient> {
    return request<SalesClient>("POST", "/sales/clients", { body });
  },
  updateSalesClient(id: string, body: Partial<SalesClientInput>): Promise<SalesClient> {
    return request<SalesClient>("PATCH", `/sales/clients/${id}`, { body });
  },
  deleteSalesClient(id: string): Promise<void> {
    return request<void>("DELETE", `/sales/clients/${id}`);
  },

  // ============ VENTES : Produits ============
  listSalesProducts(query: { search?: string; page?: number; limit?: number } = {}): Promise<Page<SalesProduct>> {
    return request<Page<SalesProduct>>("GET", "/sales/products", { query: { limit: 50, ...query } });
  },
  createSalesProduct(body: SalesProductInput): Promise<SalesProduct> {
    return request<SalesProduct>("POST", "/sales/products", { body });
  },
  updateSalesProduct(id: string, body: Partial<SalesProductInput>): Promise<SalesProduct> {
    return request<SalesProduct>("PATCH", `/sales/products/${id}`, { body });
  },
  deleteSalesProduct(id: string): Promise<void> {
    return request<void>("DELETE", `/sales/products/${id}`);
  },

  // ============ VENTES : Ventes ============
  listSalesOrders(query: { search?: string; client_id?: string; start_date?: string; end_date?: string; page?: number; limit?: number } = {}): Promise<Page<SalesOrder>> {
    return request<Page<SalesOrder>>("GET", "/sales/orders", { query: { limit: 20, ...query } });
  },
  getSalesOrder(id: string): Promise<SalesOrder> {
    return request<SalesOrder>("GET", `/sales/orders/${id}`);
  },
  createSalesOrder(body: SalesOrderInput): Promise<SalesOrder> {
    return request<SalesOrder>("POST", "/sales/orders", { body });
  },
  updateSalesOrder(id: string, body: Partial<SalesOrderInput>): Promise<SalesOrder> {
    return request<SalesOrder>("PATCH", `/sales/orders/${id}`, { body });
  },
  deleteSalesOrder(id: string): Promise<void> {
    return request<void>("DELETE", `/sales/orders/${id}`);
  },

  // ============ VENTES : Paiements ============
  listSalesPayments(query: { client_id?: string; start_date?: string; end_date?: string; page?: number; limit?: number } = {}): Promise<Page<SalesPayment>> {
    return request<Page<SalesPayment>>("GET", "/sales/payments", { query: { limit: 20, ...query } });
  },

  createSalesPayment(body: SalesPaymentInput): Promise<SalesPayment> {
    return request<SalesPayment>("POST", "/sales/payments", { body });
  },

  deleteSalesPayment(id: string): Promise<void> {
    return request<void>("DELETE", `/sales/payments/${id}`);
  },

  // ============ VENTES : Grand livre ============
  clientLedger(clientId: string): Promise<ClientLedger> {
    return request<ClientLedger>("GET", `/sales/clients/${clientId}/ledger`);
  },

  salesDashboard(months = 12): Promise<SalesDashboard> {
    return request<SalesDashboard>("GET", "/sales/dashboard", { query: { months } });
  },

  // ============ VENTES : Proformas ============
  listSalesProformas(query: { client_id?: string; status?: ProformaStatus; page?: number; limit?: number } = {}): Promise<Page<SalesProforma>> {
    return request<Page<SalesProforma>>("GET", "/sales/proformas", { query: { limit: 20, ...query } });
  },
  getSalesProforma(id: string): Promise<SalesProforma> {
    return request<SalesProforma>("GET", `/sales/proformas/${id}`);
  },
  createSalesProforma(body: SalesProformaInput): Promise<SalesProforma> {
    return request<SalesProforma>("POST", "/sales/proformas", { body });
  },
  updateSalesProforma(id: string, body: Partial<SalesProformaInput>): Promise<SalesProforma> {
    return request<SalesProforma>("PATCH", `/sales/proformas/${id}`, { body });
  },
  deleteSalesProforma(id: string): Promise<void> {
    return request<void>("DELETE", `/sales/proformas/${id}`);
  },
  convertSalesProforma(id: string, body: ProformaConvertInput): Promise<SalesProforma> {
    return request<SalesProforma>("POST", `/sales/proformas/${id}/convert`, { body });
  },
  proformaPdfUrl(id: string): string {
    return buildUrl(`/sales/proformas/${id}/pdf`);
  },

  // ============ DEMANDES INTER-CENTRES ============
  listCenterRequests(query: { status?: CenterStatus; page?: number; limit?: number } = {}): Promise<Page<CenterRequest>> {
    return request<Page<CenterRequest>>("GET", "/center-requests", { query: { limit: 20, ...query } });
  },
  getCenterRequest(id: string): Promise<CenterRequest> {
    return request<CenterRequest>("GET", `/center-requests/${id}`);
  },
  createCenterRequest(body: CenterRequestInput): Promise<CenterRequest> {
    return request<CenterRequest>("POST", "/center-requests", { body });
  },
  updateCenterRequest(id: string, body: Partial<CenterRequestInput>): Promise<CenterRequest> {
    return request<CenterRequest>("PATCH", `/center-requests/${id}`, { body });
  },
  deleteCenterRequest(id: string): Promise<void> {
    return request<void>("DELETE", `/center-requests/${id}`);
  },
  toggleCenterItem(requestId: string, itemId: string, prepared: boolean): Promise<CenterRequest> {
    return request<CenterRequest>("POST", `/center-requests/${requestId}/items/${itemId}/toggle`, { body: { prepared } });
  },
  setCenterStatus(requestId: string, status: CenterStatus): Promise<CenterRequest> {
    return request<CenterRequest>("POST", `/center-requests/${requestId}/status`, { body: { status } });
  },

  centerPreparationList(): Promise<PreparationList> {
    return request<PreparationList>("GET", "/center-requests/preparation/list");
  },

    // ============ VENTES : Bons de livraison ============
  listDeliveries(query: { client_id?: string; sales_order_id?: string; page?: number; limit?: number } = {}): Promise<Page<DeliveryNote>> {
    return request<Page<DeliveryNote>>("GET", "/sales/deliveries", { query: { limit: 20, ...query } });
  },
  getDelivery(id: string): Promise<DeliveryNote> {
    return request<DeliveryNote>("GET", `/sales/deliveries/${id}`);
  },
  deliverableSale(salesOrderId: string): Promise<DeliverableSale> {
    return request<DeliverableSale>("GET", `/sales/deliveries/deliverable/${salesOrderId}`);
  },
  createDelivery(body: DeliveryNoteInput): Promise<DeliveryNote> {
    return request<DeliveryNote>("POST", "/sales/deliveries", { body });
  },
  deleteDelivery(id: string): Promise<void> {
    return request<void>("DELETE", `/sales/deliveries/${id}`);
  },
  deliveryPdfUrl(id: string): string {
    return buildUrl(`/sales/deliveries/${id}/pdf`);
  },
  settleSale(orderId: string): Promise<SalesPayment> {
    return request<SalesPayment>("POST", `/sales/orders/${orderId}/settle`, {});
  },

  priceHint(query: { client_id: string; designation?: string; product_id?: string }): Promise<{ purchase_price: string | null; sale_price: string; last_sale_date: string; source: string } | null> {
    return request("GET", "/sales/price-hint", { query });
  },

    // ============ TARIFS : Fournisseurs ============
  listTariffSuppliers(query: { search?: string; page?: number; limit?: number } = {}): Promise<Page<TariffSupplier>> {
    return request<Page<TariffSupplier>>("GET", "/tariffs/suppliers", { query: { limit: 100, ...query } });
  },
  createTariffSupplier(body: TariffSupplierInput): Promise<TariffSupplier> {
    return request<TariffSupplier>("POST", "/tariffs/suppliers", { body });
  },
  updateTariffSupplier(id: string, body: Partial<TariffSupplierInput>): Promise<TariffSupplier> {
    return request<TariffSupplier>("PATCH", `/tariffs/suppliers/${id}`, { body });
  },
  deleteTariffSupplier(id: string): Promise<void> {
    return request<void>("DELETE", `/tariffs/suppliers/${id}`);
  },
  supplierPrices(id: string): Promise<SupplierPricesView> {
    return request<SupplierPricesView>("GET", `/tariffs/suppliers/${id}/prices`);
  },

  // ============ TARIFS : Articles ============
  listTariffArticles(query: { search?: string; page?: number; limit?: number } = {}): Promise<Page<TariffArticle>> {
    return request<Page<TariffArticle>>("GET", "/tariffs/articles", { query: { limit: 50, ...query } });
  },
  createTariffArticle(body: TariffArticleInput): Promise<TariffArticle> {
    return request<TariffArticle>("POST", "/tariffs/articles", { body });
  },
  updateTariffArticle(id: string, body: Partial<TariffArticleInput>): Promise<TariffArticle> {
    return request<TariffArticle>("PATCH", `/tariffs/articles/${id}`, { body });
  },
  deleteTariffArticle(id: string): Promise<void> {
    return request<void>("DELETE", `/tariffs/articles/${id}`);
  },
  articlePrices(id: string): Promise<ArticlePricesView> {
    return request<ArticlePricesView>("GET", `/tariffs/articles/${id}/prices`);
  },

  // Excel : tous les articles, une colonne par fournisseur
  tariffComparisonUrl(): string {
    return buildUrl("/tariffs/comparison/export");
  },

  // ============ TARIFS : Prix ============
  createTariffPrice(body: TariffPriceInput): Promise<TariffPrice> {
    return request<TariffPrice>("POST", "/tariffs/prices", { body });
  },
  deleteTariffPrice(id: string): Promise<void> {
    return request<void>("DELETE", `/tariffs/prices/${id}`);
  },

  clientLedgerPdfUrl(clientId: string): string {
    return buildUrl(`/sales/clients/${clientId}/ledger/pdf`);
  },

  closeSaleToDelivered(orderId: string): Promise<SalesOrder> {
    return request<SalesOrder>("POST", `/sales/orders/${orderId}/close-to-delivered`, {});
  },

  updateSaleLines(orderId: string, body: SaleLinesUpdateInput): Promise<SalesOrder> {
    return request<SalesOrder>("PATCH", `/sales/orders/${orderId}/lines`, { body });
  },

    // ============ TARIFS : Marques ============
  listTariffBrands(): Promise<TariffBrand[]> {
    return request<TariffBrand[]>("GET", "/tariffs/brands");
  },
  createTariffBrand(name: string): Promise<TariffBrand> {
    return request<TariffBrand>("POST", "/tariffs/brands", { body: { name } });
  },
  deleteTariffBrand(id: string): Promise<void> {
    return request<void>("DELETE", `/tariffs/brands/${id}`);
  },

  // ============ TARIFS : Modèles ============
  listTariffModels(brandId?: string): Promise<TariffModel[]> {
    return request<TariffModel[]>("GET", "/tariffs/models", { query: brandId ? { brand_id: brandId } : {} });
  },
  createTariffModel(brandId: string, name: string): Promise<TariffModel> {
    return request<TariffModel>("POST", "/tariffs/models", { body: { brand_id: brandId, name } });
  },
  deleteTariffModel(id: string): Promise<void> {
    return request<void>("DELETE", `/tariffs/models/${id}`);
  },

  createTariffModelsBulk(brandId: string, names: string[]): Promise<TariffModel[]> {
    return request<TariffModel[]>("POST", "/tariffs/models/bulk", { body: { brand_id: brandId, names } });
  },

  nextTariffArticleReference(): Promise<{ reference: string }> {
    return request<{ reference: string }>("GET", "/tariffs/articles/next-reference");
  },

  nextPartReference(): Promise<{ reference: string }> {
    return request<{ reference: string }>("GET", "/parts/next-reference");
  },

    issueInvoice(orderId: string): Promise<SalesInvoice> {
    return request<SalesInvoice>("POST", `/sales/orders/${orderId}/invoice`, {});
  },
  getOrderInvoice(orderId: string): Promise<SalesInvoice | null> {
    return request<SalesInvoice | null>("GET", `/sales/orders/${orderId}/invoice`);
  },
  invoicePdfUrl(invoiceId: string): string {
    return buildUrl(`/sales/invoices/${invoiceId}/pdf`);
  },

  // ---- Catalogue ----
  listCatalogue(query: CatalogueListQuery = {}): Promise<Page<CatalogueItemSummary>> {
    return request<Page<CatalogueItemSummary>>("GET", "/catalogue", { query: { limit: 24, ...query } });
  },
  catalogueFacets(): Promise<CatalogueFacets> {
    return request<CatalogueFacets>("GET", "/catalogue/facets");
  },
  getCatalogueItem(id: string): Promise<CatalogueItem> {
    return request<CatalogueItem>("GET", `/catalogue/${id}`);
  },
  createCatalogueItem(body: CatalogueItemInput): Promise<CatalogueItem> {
    return request<CatalogueItem>("POST", "/catalogue", { body });
  },
  updateCatalogueItem(id: string, body: Partial<CatalogueItemInput>): Promise<CatalogueItem> {
    return request<CatalogueItem>("PATCH", `/catalogue/${id}`, { body });
  },
  deleteCatalogueItem(id: string): Promise<void> {
    return request<void>("DELETE", `/catalogue/${id}`);
  },
  uploadCataloguePhotos(id: string, files: File[], caption?: string): Promise<CataloguePhoto[]> {
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    if (caption) form.append("caption", caption);
    return request<CataloguePhoto[]>("POST", `/catalogue/${id}/photos`, { body: form });
  },
  updateCataloguePhoto(
    id: string,
    photoId: string,
    body: { caption?: string | null; is_primary?: boolean; position?: number },
  ): Promise<CataloguePhoto> {
    return request<CataloguePhoto>("PATCH", `/catalogue/${id}/photos/${photoId}`, { body });
  },
  deleteCataloguePhoto(id: string, photoId: string): Promise<void> {
    return request<void>("DELETE", `/catalogue/${id}/photos/${photoId}`);
  },
  importCataloguePhotoFromUrl(id: string, url: string, caption?: string | null): Promise<CataloguePhoto> {
    return request<CataloguePhoto>("POST", `/catalogue/${id}/photos/from-url`, {
      body: { url, caption: caption || null },
    });
  },
  // Réception (+delta), sortie (−delta) ou inventaire (set_to).
  adjustCatalogueStock(id: string, body: { set_to: number } | { delta: number }): Promise<CatalogueItem> {
    return request<CatalogueItem>("POST", `/catalogue/${id}/stock`, { body });
  },

  // ---- Boutique (client) ----
  shopProducts(query: ShopProductQuery = {}): Promise<Page<ShopProduct>> {
    return request<Page<ShopProduct>>("GET", "/shop/products", { query: { limit: 24, ...query } });
  },
  shopFacets(): Promise<ShopFacets> {
    return request<ShopFacets>("GET", "/shop/facets");
  },
  shopProduct(id: string): Promise<ShopProductDetail> {
    return request<ShopProductDetail>("GET", `/shop/products/${id}`);
  },
  productReviews(
    id: string,
    query: { page?: number; limit?: number; rating?: number; sort?: "recent" | "best" | "worst" } = {},
  ): Promise<ProductReviewsPage> {
    return request<ProductReviewsPage>("GET", `/shop/products/${id}/reviews`, { query });
  },
  saveProductReview(id: string, body: ProductReviewInput): Promise<ProductReview> {
    return request<ProductReview>("PUT", `/shop/products/${id}/review`, { body });
  },

  orderProductReviews(orderId: string): Promise<OrderProductReview[]> {
    return request<OrderProductReview[]>("GET", `/shop/orders/${orderId}/product-reviews`);
  },
  getCart(): Promise<Cart> {
    return request<Cart>("GET", "/shop/cart");
  },
  addToCart(itemId: string, quantity = 1): Promise<Cart> {
    return request<Cart>("POST", "/shop/cart/items", { body: { item_id: itemId, quantity } });
  },
  setCartQuantity(itemId: string, quantity: number): Promise<Cart> {
    return request<Cart>("PUT", `/shop/cart/items/${itemId}`, { body: { quantity } });
  },
  removeFromCart(itemId: string): Promise<Cart> {
    return request<Cart>("DELETE", `/shop/cart/items/${itemId}`);
  },
  /** Panier d'un visiteur sans compte : prix, stock et totaux, sans rien enregistrer. */
  previewCart(lines: CartLineInput[]): Promise<Cart> {
    return request<Cart>("POST", "/shop/cart/preview", { body: { lines } });
  },
  /** À la connexion : le panier du visiteur rejoint celui du compte. */
  mergeCart(lines: CartLineInput[]): Promise<Cart> {
    return request<Cart>("POST", "/shop/cart/merge", { body: { lines } });
  },
  clearCart(): Promise<void> {
    return request<void>("DELETE", "/shop/cart");
  },
  checkout(notes: string | null, choice: FulfillmentChoice): Promise<ShopOrder> {
    return request<ShopOrder>("POST", "/shop/cart/checkout", {
      body: { notes: notes || null, ...choice },
    });
  },
  /** Points de retrait ouverts (carte de la boutique). */
  pickupPoints(): Promise<PickupPoint[]> {
    return request<PickupPoint[]>("GET", "/shop/pickup-points");
  },
  setOrderFulfillment(id: string, choice: FulfillmentChoice): Promise<ShopOrder> {
    return request<ShopOrder>("PUT", `/shop/orders/${id}/fulfillment`, { body: choice });
  },
  /** Démarre un paiement Mobile Money : URL de la page de paiement de l'agrégateur. */
  payOrder(id: string, operator?: PaymentOperator | null): Promise<{ payment_url: string; transaction_id: string; amount: string }> {
    return request("POST", `/shop/orders/${id}/pay`, { body: operator ? { operator } : {} });
  },
  refreshMyPayment(id: string): Promise<ShopOrder> {
    return request<ShopOrder>("POST", `/shop/orders/${id}/payment/refresh`, {});
  },
  simulationInfo(tx: string): Promise<{ transaction_id: string; amount: string; status: string; order_id: string; order_number: string; operator: PaymentOperator | null }> {
    return request("GET", `/shop/payments/${encodeURIComponent(tx)}/simulation`);
  },
  simulatePayment(tx: string, outcome: "success" | "failure" | "cancel"): Promise<ShopOrder> {
    return request<ShopOrder>("POST", `/shop/payments/${encodeURIComponent(tx)}/simulate`, { body: { outcome } });
  },

  // ---- Mon compte (client) ----
  getProfile(): Promise<ClientProfile> {
    return request<ClientProfile>("GET", "/shop/profile");
  },
  updateProfile(body: ProfileUpdate): Promise<ClientProfile> {
    return request<ClientProfile>("PUT", "/shop/profile", { body });
  },
  uploadAvatar(file: File): Promise<ClientProfile> {
    const form = new FormData();
    form.append("file", file);
    return request<ClientProfile>("POST", "/shop/profile/avatar", { body: form });
  },
  deleteAvatar(): Promise<ClientProfile> {
    return request<ClientProfile>("DELETE", "/shop/profile/avatar");
  },
  uploadVehiclePhotos(vehicleId: string, files: File[]): Promise<ClientVehicle[]> {
    const form = new FormData();
    for (const f of files) form.append("files", f);
    return request<ClientVehicle[]>("POST", `/shop/profile/vehicles/${vehicleId}/photos`, { body: form });
  },
  deleteVehiclePhoto(vehicleId: string, photoId: string): Promise<ClientVehicle[]> {
    return request<ClientVehicle[]>("DELETE", `/shop/profile/vehicles/${vehicleId}/photos/${photoId}`);
  },
  changePassword(current_password: string, new_password: string): Promise<void> {
    return request<void>("POST", "/shop/profile/password", { body: { current_password, new_password } });
  },
  vehicleOptions(): Promise<VehicleOption[]> {
    return request<VehicleOption[]>("GET", "/shop/profile/vehicle-options");
  },
  myVehicles(): Promise<ClientVehicle[]> {
    return request<ClientVehicle[]>("GET", "/shop/profile/vehicles");
  },
  saveVehicle(body: ClientVehicleInput, id?: string): Promise<ClientVehicle[]> {
    return id
      ? request<ClientVehicle[]>("PUT", `/shop/profile/vehicles/${id}`, { body })
      : request<ClientVehicle[]>("POST", "/shop/profile/vehicles", { body });
  },
  setDefaultVehicle(id: string): Promise<ClientVehicle[]> {
    return request<ClientVehicle[]>("POST", `/shop/profile/vehicles/${id}/default`, {});
  },
  deleteVehicle(id: string): Promise<ClientVehicle[]> {
    return request<ClientVehicle[]>("DELETE", `/shop/profile/vehicles/${id}`);
  },
  myAddresses(): Promise<ClientAddress[]> {
    return request<ClientAddress[]>("GET", "/shop/profile/addresses");
  },
  saveAddress(body: ClientAddressInput, id?: string): Promise<ClientAddress[]> {
    return id
      ? request<ClientAddress[]>("PUT", `/shop/profile/addresses/${id}`, { body })
      : request<ClientAddress[]>("POST", "/shop/profile/addresses", { body });
  },
  setDefaultAddress(id: string): Promise<ClientAddress[]> {
    return request<ClientAddress[]>("POST", `/shop/profile/addresses/${id}/default`, {});
  },
  deleteAddress(id: string): Promise<ClientAddress[]> {
    return request<ClientAddress[]>("DELETE", `/shop/profile/addresses/${id}`);
  },
  myOrders(query: { status?: ShopOrderStatus; page?: number; limit?: number } = {}): Promise<Page<ShopOrder>> {
    return request<Page<ShopOrder>>("GET", "/shop/orders", { query: { limit: 20, ...query } });
  },
  myOrder(id: string): Promise<ShopOrder> {
    return request<ShopOrder>("GET", `/shop/orders/${id}`);
  },
  cancelMyOrder(id: string): Promise<ShopOrder> {
    return request<ShopOrder>("POST", `/shop/orders/${id}/cancel`, {});
  },
  /** URL du PDF de la facture en vigueur de la commande (remise négociée comprise). */
  myOrderInvoiceUrl(id: string): string {
    return buildUrl(`/shop/orders/${id}/invoice/pdf`);
  },
  /** Accepte une offre de prix du vendeur : elle devient une commande (stock réservé). */
  acceptOffer(id: string, choice?: FulfillmentChoice): Promise<ShopOrder> {
    return request<ShopOrder>("POST", `/shop/orders/${id}/accept-offer`, {
      body: choice ?? { fulfillment: "delivery", payment_method: "mobile_money" },
    });
  },
  declineOffer(id: string): Promise<ShopOrder> {
    return request<ShopOrder>("POST", `/shop/orders/${id}/decline-offer`, {});
  },
  confirmOrderReceived(id: string): Promise<ShopOrder> {
    return request<ShopOrder>("POST", `/shop/orders/${id}/received`, {});
  },
  /** Dépose ou modifie l'avis du client sur une commande livrée. */
  saveMyOrderReview(id: string, body: ReviewInput): Promise<ShopOrder> {
    return request<ShopOrder>("PUT", `/shop/orders/${id}/review`, { body });
  },

  // ---- Messagerie (client) ----
  myConversations(query: { page?: number; limit?: number } = {}): Promise<Page<ConversationSummary>> {
    return request<Page<ConversationSummary>>("GET", "/shop/conversations", { query: { limit: 30, ...query } });
  },
  myUnreadMessages(): Promise<{ unread: number }> {
    return request<{ unread: number }>("GET", "/shop/conversations/unread-count");
  },
  /** La discussion du client avec le vendeur (une seule, créée au besoin). */
  myDiscussion(): Promise<ConversationDetail> {
    return request<ConversationDetail>("GET", "/shop/conversations/mine");
  },
  myConversation(id: string): Promise<ConversationDetail> {
    return request<ConversationDetail>("GET", `/shop/conversations/${id}`);
  },
  /** `orderId` : message envoyé depuis la page d'une commande (rattaché à cette commande). */
  replyMyConversation(
    id: string, body: string, itemId?: string | null, orderId?: string | null, replyToId?: string | null,
  ): Promise<ConversationDetail> {
    return request<ConversationDetail>("POST", `/shop/conversations/${id}/messages`, {
      body: { body, item_id: itemId || null, order_id: orderId || null, reply_to_id: replyToId || null },
    });
  },
  myOrderConversation(orderId: string): Promise<ConversationDetail> {
    return request<ConversationDetail>("POST", `/shop/orders/${orderId}/conversation`, {});
  },

  // ---- Messagerie (admin) ----
  listConversations(
    query: { unread?: boolean; client_id?: string; search?: string; page?: number; limit?: number } = {},
  ): Promise<Page<ConversationSummary>> {
    return request<Page<ConversationSummary>>("GET", "/conversations", { query: { limit: 30, ...query } });
  },
  adminUnreadMessages(): Promise<{ unread: number }> {
    return request<{ unread: number }>("GET", "/conversations/unread-count");
  },
  getConversation(id: string): Promise<ConversationDetail> {
    return request<ConversationDetail>("GET", `/conversations/${id}`);
  },
  replyConversation(
    id: string, body: string, itemId?: string | null, orderId?: string | null, replyToId?: string | null,
  ): Promise<ConversationDetail> {
    return request<ConversationDetail>("POST", `/conversations/${id}/messages`, {
      body: { body, item_id: itemId || null, order_id: orderId || null, reply_to_id: replyToId || null },
    });
  },
  orderConversation(orderId: string): Promise<ConversationDetail> {
    return request<ConversationDetail>("POST", `/conversations/for-order/${orderId}`, {});
  },

  // ---- Actions sur un message (client : /shop/conversations, équipe : /conversations) ----
  // `orderId` : page d'une commande, la réponse ne contient que les messages de la commande.
  setMessagePin(
    side: "client" | "admin", conversationId: string, messageId: string, on: boolean, orderId?: string | null,
  ): Promise<ConversationDetail> {
    return request<ConversationDetail>(on ? "PUT" : "DELETE", `${convBase(side)}/${conversationId}/messages/${messageId}/pin`, {
      query: { order_id: orderId || undefined },
    });
  },
  setMessageStar(
    side: "client" | "admin", conversationId: string, messageId: string, on: boolean, orderId?: string | null,
  ): Promise<ConversationDetail> {
    return request<ConversationDetail>(on ? "PUT" : "DELETE", `${convBase(side)}/${conversationId}/messages/${messageId}/star`, {
      query: { order_id: orderId || undefined },
    });
  },
  reportMessage(
    side: "client" | "admin", conversationId: string, messageId: string,
    reason: MessageReportReason, comment?: string | null, orderId?: string | null,
  ): Promise<ConversationDetail> {
    return request<ConversationDetail>("POST", `${convBase(side)}/${conversationId}/messages/${messageId}/report`, {
      body: { reason, comment: comment || null },
      query: { order_id: orderId || undefined },
    });
  },
  deleteMessage(
    side: "client" | "admin", conversationId: string, messageId: string, scope: "everyone" | "me", orderId?: string | null,
  ): Promise<ConversationDetail> {
    return request<ConversationDetail>("DELETE", `${convBase(side)}/${conversationId}/messages/${messageId}`, {
      query: { scope, order_id: orderId || undefined },
    });
  },
  /** Équipe : transférer un message vers d'autres discussions client (5 au plus). */
  forwardMessage(conversationId: string, messageId: string, conversationIds: string[]): Promise<{ forwarded: number }> {
    return request<{ forwarded: number }>("POST", `/conversations/${conversationId}/messages/${messageId}/forward`, {
      body: { conversation_ids: conversationIds },
    });
  },

  // ---- Commandes boutique (admin) ----
  listShopOrders(
    query: {
      status?: ShopOrderStatus;
      client_id?: string;
      search?: string;
      fulfillment?: "delivery" | "pickup";
      pickup_point_id?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<Page<ShopOrderAdmin>> {
    return request<Page<ShopOrderAdmin>>("GET", "/catalogue-orders", { query: { limit: 30, ...query } });
  },
  getShopOrder(id: string): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("GET", `/catalogue-orders/${id}`);
  },
  /** Remise négociée : prix unitaires accordés (TTC si TVA) → nouvelle facture annoncée au client. */
  discountShopOrder(
    id: string,
    body: { lines: { line_id: string; unit_price: string }[]; message?: string | null },
  ): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("POST", `/catalogue-orders/${id}/discount`, { body });
  },
  /** Offre de prix dans une discussion générale : pièces, quantités et prix accordés TTC. */
  createOffer(body: {
    conversation_id: string;
    lines: { item_id: string; quantity: number; unit_price: string }[];
    message?: string | null;
  }): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("POST", "/catalogue-orders/offers", { body });
  },
  // ---- Comptes pro ----
  myProAccount(): Promise<ProAccount> {
    return request<ProAccount>("GET", "/shop/profile/pro");
  },
  requestProAccount(body: ProRequestInput): Promise<ProAccount> {
    return request<ProAccount>("POST", "/shop/profile/pro", { body });
  },
  addProDocuments(kind: ProDocKind, files: File[]): Promise<ProAccount> {
    const form = new FormData();
    form.append("kind", kind);
    for (const f of files) form.append("files", f);
    return request<ProAccount>("POST", "/shop/profile/pro/documents", { body: form });
  },
  deleteProDocument(id: string): Promise<ProAccount> {
    return request<ProAccount>("DELETE", `/shop/profile/pro/documents/${id}`);
  },
  /** Contenu d'un justificatif (privé : récupéré avec le jeton, jamais par une URL publique). */
  proDocumentBlob(id: string, admin = false): Promise<Blob> {
    return fetchBlobWithAuth(
      buildUrl(admin ? `/marketplace/pro-accounts/documents/${id}/file` : `/shop/profile/pro/documents/${id}/file`),
    );
  },
  adminProAccounts(status?: "pending" | "approved" | "rejected"): Promise<{ items: ProAccount[]; counts: Record<"pending" | "approved" | "rejected", number> }> {
    return request("GET", "/marketplace/pro-accounts", { query: { status } });
  },
  decideProAccount(clientId: string, status: "approved" | "rejected" | "none", note?: string | null): Promise<ProAccount> {
    return request<ProAccount>("POST", `/marketplace/pro-accounts/${clientId}/decision`, { body: { status, note: note || null } });
  },

  // ---- Retours ----
  myOrderReturns(orderId: string): Promise<OrderReturnsInfo> {
    return request<OrderReturnsInfo>("GET", `/shop/orders/${orderId}/returns`);
  },
  createReturn(orderId: string, body: ReturnCreateInput): Promise<OrderReturn> {
    return request<OrderReturn>("POST", `/shop/orders/${orderId}/returns`, { body });
  },
  adminReturns(query: { status?: string; open_only?: boolean; page?: number; limit?: number } = {}): Promise<{
    items: OrderReturn[]; total: number; page: number; limit: number; pages: number; counts: Record<string, number>;
  }> {
    return request("GET", "/marketplace/returns", { query });
  },
  adminOrderReturns(orderId: string): Promise<OrderReturn[]> {
    return request<OrderReturn[]>("GET", `/catalogue-orders/${orderId}/returns`);
  },
  returnAction(id: string, body: ReturnActionInput): Promise<OrderReturn> {
    return request<OrderReturn>("POST", `/marketplace/returns/${id}/action`, { body });
  },

  // ---- VIN / photos dans la messagerie ----
  lookupVin(vin: string): Promise<VinLookup> {
    return request<VinLookup>("GET", `/shop/vin/${encodeURIComponent(vin)}`);
  },
  sendMyPhoto(
    conversationId: string, file: File, body?: string, orderId?: string | null, replyToId?: string | null,
  ): Promise<ConversationDetail> {
    const form = new FormData();
    form.append("file", file);
    if (body) form.append("body", body);
    if (orderId) form.append("order_id", orderId);
    if (replyToId) form.append("reply_to_id", replyToId);
    return request<ConversationDetail>("POST", `/shop/conversations/${conversationId}/photo`, { body: form });
  },
  sendAdminPhoto(
    conversationId: string, file: File, body?: string, orderId?: string | null, replyToId?: string | null,
  ): Promise<ConversationDetail> {
    const form = new FormData();
    form.append("file", file);
    if (body) form.append("body", body);
    if (orderId) form.append("order_id", orderId);
    if (replyToId) form.append("reply_to_id", replyToId);
    return request<ConversationDetail>("POST", `/conversations/${conversationId}/photo`, { body: form });
  },

  marketplaceDashboard(days: number): Promise<MarketplaceDashboard> {
    return request<MarketplaceDashboard>("GET", "/marketplace/dashboard", { query: { days } });
  },
  /** Pièces suivies par les clients, les plus attendues d'abord. */
  catalogueDemand(): Promise<CatalogueDemandRow[]> {
    return request<CatalogueDemandRow[]>("GET", "/catalogue-demand");
  },
  /** Remise au comptoir : code de retrait du client ; encaisse les espèces si la commande n'est pas payée. */
  handoverShopOrder(id: string, code: string, note?: string | null): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("POST", `/catalogue-orders/${id}/handover`, { body: { code, note: note || null } });
  },
  recordCashPayment(id: string, note?: string | null): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("POST", `/catalogue-orders/${id}/cash-payment`, { body: { note: note || null } });
  },
  refreshShopOrderPayment(id: string): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("POST", `/catalogue-orders/${id}/payment/refresh`, {});
  },
  adminReviews(
    query: { page?: number; limit?: number; rating?: number; replied?: boolean; search?: string } = {},
  ): Promise<Page<OrderReview>> {
    return request<Page<OrderReview>>("GET", "/catalogue-orders/reviews", { query });
  },
  adminReviewsSummary(): Promise<ReviewSummary> {
    return request<ReviewSummary>("GET", "/catalogue-orders/reviews/summary");
  },
  adminProductReviews(
    query: { page?: number; limit?: number; rating?: number; max_rating?: number; hidden?: boolean; replied?: boolean; search?: string; item_id?: string } = {},
  ): Promise<Page<ProductReview>> {
    return request<Page<ProductReview>>("GET", "/product-reviews", { query });
  },
  adminProductReviewsSummary(): Promise<ProductReviewAdminSummary> {
    return request<ProductReviewAdminSummary>("GET", "/product-reviews/summary");
  },
  replyProductReview(id: string, reply: string | null): Promise<ProductReview> {
    return request<ProductReview>("PUT", `/product-reviews/${id}/reply`, { body: { reply } });
  },
  // ---- Synonymes de la recherche ----
  searchSynonyms(): Promise<SearchSynonym[]> {
    return request<SearchSynonym[]>("GET", "/search-synonyms");
  },
  saveSearchSynonym(body: { words: string[]; note?: string | null }, id?: string): Promise<SearchSynonym> {
    return id
      ? request<SearchSynonym>("PUT", `/search-synonyms/${id}`, { body })
      : request<SearchSynonym>("POST", "/search-synonyms", { body });
  },
  deleteSearchSynonym(id: string): Promise<void> {
    return request<void>("DELETE", `/search-synonyms/${id}`);
  },
  // ---- Statuts de la boutique ----
  shopStatuses(): Promise<ShopStatus[]> {
    return request<ShopStatus[]>("GET", "/shop/statuses");
  },
  // Audience mesurée par client : rien à envoyer pour un visiteur sans compte.
  async recordStatusEvent(id: string, kind: "view" | "click" | "share"): Promise<void> {
    if (!getToken()) return;
    return request<void>("POST", `/shop/statuses/${id}/events`, { body: { kind } });
  },
  adminStatuses(): Promise<AdminStatus[]> {
    return request<AdminStatus[]>("GET", "/statuses");
  },
  createStatus(data: StatusInput, file: File): Promise<AdminStatus> {
    const form = new FormData();
    form.append("data", JSON.stringify(data));
    form.append("file", file);
    return request<AdminStatus>("POST", "/statuses", { body: form });
  },
  updateStatus(id: string, body: StatusInput): Promise<AdminStatus> {
    return request<AdminStatus>("PUT", `/statuses/${id}`, { body });
  },
  stopStatus(id: string): Promise<AdminStatus> {
    return request<AdminStatus>("POST", `/statuses/${id}/stop`);
  },
  deleteStatus(id: string): Promise<void> {
    return request<void>("DELETE", `/statuses/${id}`);
  },
  // ---- Vidéos de la boutique ----
  videoFeed(query: { since?: string; offset?: number; limit?: number; first?: string } = {}): Promise<VideoFeedPage> {
    return request<VideoFeedPage>("GET", "/shop/videos", { query });
  },
  async recordVideoEvent(id: string, kind: VideoEventKind): Promise<void> {
    if (!getToken()) return;
    return request<void>("POST", `/shop/videos/${id}/events`, { body: { kind } });
  },
  likeVideo(id: string, liked: boolean): Promise<Pick<ShopVideo, "liked" | "like_count">> {
    return request("PUT", `/shop/videos/${id}/like`, { body: { liked } });
  },
  adminVideos(): Promise<AdminVideo[]> {
    return request<AdminVideo[]>("GET", "/videos");
  },
  createVideo(data: VideoInput, file: File): Promise<AdminVideo> {
    const form = new FormData();
    form.append("data", JSON.stringify(data));
    form.append("file", file);
    return request<AdminVideo>("POST", "/videos", { body: form });
  },
  updateVideo(id: string, body: VideoInput): Promise<AdminVideo> {
    return request<AdminVideo>("PUT", `/videos/${id}`, { body });
  },
  deleteVideo(id: string): Promise<void> {
    return request<void>("DELETE", `/videos/${id}`);
  },
  // ---- Table VIN Kickas ----
  vinPatterns(
    query: { page?: number; limit?: number; status?: VinPatternStatus; search?: string } = {},
  ): Promise<VinPatternPage> {
    return request<VinPatternPage>("GET", "/vin-patterns", { query });
  },
  reviewVinPattern(id: string, status: VinPatternStatus): Promise<VinPattern> {
    return request<VinPattern>("PATCH", `/vin-patterns/${id}`, { body: { status } });
  },
  createVinPattern(body: { vin?: string; wmi?: string; vds?: string; vehicle_model_id: string }): Promise<VinPattern> {
    return request<VinPattern>("POST", "/vin-patterns", { body });
  },
  setProductReviewHidden(id: string, hidden: boolean): Promise<ProductReview> {
    return request<ProductReview>("PUT", `/product-reviews/${id}/visibility`, { body: { hidden } });
  },
  replyReview(orderId: string, reply: string): Promise<OrderReview> {
    return request<OrderReview>("PUT", `/catalogue-orders/${orderId}/review/reply`, { body: { reply } });
  },
  adminPickupPoints(): Promise<PickupPoint[]> {
    return request<PickupPoint[]>("GET", "/pickup-points");
  },
  savePickupPoint(body: PickupPointInput, id?: string): Promise<PickupPoint> {
    return id
      ? request<PickupPoint>("PUT", `/pickup-points/${id}`, { body })
      : request<PickupPoint>("POST", "/pickup-points", { body });
  },
  deletePickupPoint(id: string): Promise<void> {
    return request<void>("DELETE", `/pickup-points/${id}`);
  },
  shopOrderInvoiceUrl(id: string): string {
    return buildUrl(`/catalogue-orders/${id}/invoice/pdf`);
  },
  changeShopOrderStatus(
    id: string,
    body: {
      status: Exclude<ShopOrderStatus, "pending" | "offered">;
      admin_notes?: string | null;
      estimated_delivery_date?: string | null;
      carrier?: string | null;
      courier_name?: string;
      courier_phone?: string;
      courier_vehicle?: string | null;
    },
  ): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("POST", `/catalogue-orders/${id}/status`, { body });
  },
  updateShopOrderShipping(
    id: string,
    body: { carrier: string | null; courier_name: string; courier_phone: string; courier_vehicle: string | null },
  ): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("PUT", `/catalogue-orders/${id}/shipping`, { body });
  },
  convertShopOrder(id: string, vat_applicable?: boolean): Promise<ShopOrderAdmin> {
    return request<ShopOrderAdmin>("POST", `/catalogue-orders/${id}/convert`, {
      body: vat_applicable === undefined ? {} : { vat_applicable },
    });
  },
};


// Récupère un fichier protégé (envoie le token, un refresh sur 401).
export async function fetchBlobWithAuth(url: string, _retry = false): Promise<Blob> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new ApiError(0, "Téléchargement impossible.");
  }

  // 401 → on tente UN refresh puis on rejoue une fois.
  if (res.status === 401 && !_retry) {
    const newAccess = await refreshAccess();
    if (newAccess) {
      return fetchBlobWithAuth(url, true);
    }
    clearToken();
    if (onUnauthorized) onUnauthorized();
    throw new ApiError(401, "Téléchargement impossible.");
  }
  if (!res.ok) {
    if (res.status === 401) {
      clearToken();
      if (onUnauthorized) onUnauthorized();
    }
    throw new ApiError(res.status, "Téléchargement impossible.");
  }
  return res.blob();
}

// Enregistre un blob sur l'appareil sous le nom donné.
export function saveBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

// Télécharge un fichier protégé (remplace les <a href> directs qui ne passent pas l'Authorization header).
export async function downloadWithAuth(url: string, filename: string): Promise<void> {
  saveBlob(await fetchBlobWithAuth(url), filename);
}

