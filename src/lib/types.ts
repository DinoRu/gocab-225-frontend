// Types miroir des schémas Pydantic du backend Parts Orders API.

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

// --- Marques ---
export interface VehicleBrand {
  id: string;
  name: string;
  logo_url?: string | null;
  created_at: string;
  updated_at: string;
}

// --- Modèles ---
export interface VehicleModel {
  id: string;
  brand_id: string;
  name: string;
  photo_url?: string | null;
  thumbnail_url?: string | null;
  /** Auteur et licence de la photo quand elle vient d'une source libre (Wikimedia Commons). */
  photo_credit?: string | null;
  photo_source_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface VehicleModelWithBrand extends VehicleModel {
  brand: VehicleBrand;
}

// --- Pièces ---
// Une pièce est liée à 0, 1 ou N modèles (many-to-many).
// 0 modèle = pièce universelle (huile moteur, etc.).
export interface ModelRef {
  id: string;
  name: string;
  brand_id: string;
  brand_name: string;
}

export interface Part {
  id: string;
  reference: string;
  designation: string;
  category: string | null;
  vehicle_models: ModelRef[];
  is_universal: boolean;
  created_at: string;
  updated_at: string;
}

// Le backend renvoie la même forme pour Part et PartDetail désormais.
export type PartDetail = Part;

export interface PartCreateInput {
  reference: string | null;
  designation: string;
  vehicle_model_ids: string[];
  category?: string | null;
}

// --- Fournisseurs ---
export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
}

// --- Commandes ---
export interface PurchaseOrderItem {
  id: string;
  part_id: string;
  reference: string;
  designation: string;
  quantity: number;
  unit_price: string | null;
  line_total: string | null;
}

export interface PurchaseOrder {
  id: string;
  order_number: string;
  order_date: string;
  supplier_id: string;
  supplier_name: string;
  notes: string | null;
  items: PurchaseOrderItem[];
  total_amount: string | null;
  created_at: string;
}

export interface PurchaseOrderItemInput {
  part_id: string;
  quantity: number;
  unit_price?: string | null;
}

export interface PurchaseOrderCreateInput {
  supplier_id: string;
  order_date: string;
  notes?: string | null;
  items: PurchaseOrderItemInput[];
}

// --- Statistiques ---
export interface PartStatRow {
  part_id: string;
  reference: string;
  designation: string;
  models_label: string; // "Bestune B70, Bestune T55" ou "Universel"
  is_universal: boolean;
  total_quantity_ordered: number;
}

export interface PartOrderHistoryRow {
  order_date: string;
  order_number: string;
  supplier_name: string;
  quantity: number;
  unit_price: string | null;
  line_total: string | null;
}

// --- Dashboard ---
export interface DashboardPeriod {
  start_date: string | null;
  end_date: string | null;
}

export interface TopPartRow {
  part_id: string;
  reference: string;
  designation: string;
  models_label: string;
  total_quantity: number;
}

export interface TopSupplierRow {
  supplier_id: string;
  name: string;
  order_count: number;
  total_quantity: number;
}

export interface MonthlyQuantity {
  month: string;
  total_quantity: number;
}

export interface BrandQuantity {
  brand_id: string | null; // null = bucket "Universel"
  name: string;
  total_quantity: number;
}

export interface ModelQuantity {
  model_id: string | null; // null = bucket "Universel"
  name: string;
  brand: string;
  total_quantity: number;
}

export interface DashboardResponse {
  period: DashboardPeriod;
  total_orders: number;
  total_quantity: number;
  total_amount: string | null;
  distinct_references: number;
  top_parts: TopPartRow[];
  top_suppliers: TopSupplierRow[];
  quantity_by_month: MonthlyQuantity[];
  quantity_by_brand: BrandQuantity[];
  quantity_by_model: ModelQuantity[];
}

export type DashboardPeriodParam = "3m" | "6m" | "12m";

// --- Bulk (moteur générique du backend) ---
export interface BulkError {
  type: "not_found" | "conflict" | "business_rule" | "error";
  message: string;
}

export interface BulkFailure<TIn> {
  index: number;
  input: TIn;
  error: BulkError;
}

export interface BulkSummary {
  total: number;
  succeeded: number;
  failed: number;
  atomic: boolean;
  committed: boolean;
}

export interface BulkResult<TOut, TIn> {
  summary: BulkSummary;
  succeeded: TOut[];
  failed: BulkFailure<TIn>[];
}

// PartCreateInput est défini plus haut (section Pièces).

export interface PartBulkRead {
  id: string;
  reference: string;
  designation: string;
  category: string | null;
  is_universal: boolean;
}

// --- Demandes de paiement fournisseur ---
export type PaymentPriority = "low" | "normal" | "high" | "urgent";
export type PaymentStatus = "to_pay" | "paid";

export interface PaymentSupplierRef {
  id: string;
  name: string;
}

export interface PaymentRequest {
  id: string;
  request_number: string;
  title: string;
  amount: string;
  request_date: string;
  link: string | null;
  odoo_reference: string | null;
  priority: PaymentPriority;
  status: PaymentStatus;
  supplier: PaymentSupplierRef;
  notes: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface PaymentRequestCreateInput {
  title: string;
  amount: string;
  request_date: string;
  supplier_id: string;
  link?: string | null;
  odoo_reference?: string | null;
  priority?: PaymentPriority;
  notes?: string | null;
}

export interface PaymentRequestUpdateInput {
  title?: string;
  amount?: string;
  request_date?: string;
  link?: string | null;
  odoo_reference?: string | null;
  priority?: PaymentPriority;
  notes?: string | null;
}



// --- Inventaire (comptage tournant) ---
// sorties = stock_précédent + entrées(commandes) − stock_compté
export interface InventoryCountItemRead {
  id: string;
  part_id: string;
  reference: string;
  designation: string;
  counted_quantity: number;
  previous_quantity: number | null;   // null = premier comptage de la pièce
  previous_count_date: string | null;
  entries_between: number;
  outflow: number | null;             // null si premier comptage
  anomaly: boolean;                   // true si outflow < 0
}

export interface InventoryCount {
  id: string;
  count_number: string;
  count_date: string;
  notes: string | null;
  items: InventoryCountItemRead[];
  created_at: string;
}

export interface InventoryCountItemInput {
  part_id: string;
  counted_quantity: number;
}

export interface InventoryCountCreateInput {
  count_date: string;
  notes?: string | null;
  items: InventoryCountItemInput[];
}

export interface PartInventoryHistoryRow {
  count_number: string;
  count_date: string;
  counted_quantity: number;
  previous_quantity: number | null;
  entries_between: number;
  outflow: number | null;
  anomaly: boolean;
}


// --- Bons de commande (approvisionnement fournisseur) ---
export type BcStatus = "draft" | "sent" | "received";

export interface BcSupplierRef {
  id: string;
  name: string;
}

export interface PurchaseRequestItemRead {
  id: string;
  part_id: string;
  reference: string;
  designation: string;
  quantity: number;
  unit_price: string | null;
  line_total: string | null;
}

export interface PurchaseRequest {
  id: string;
  bc_number: string;
  supplier: BcSupplierRef;
  request_date: string;
  expected_date: string | null;
  status: BcStatus;
  purchase_order_id: string | null;
  supply_request_id?: string | null; 
  order_number: string | null;
  notes: string | null;
  items: PurchaseRequestItemRead[];
  total_amount: string | null; // null si aucun prix renseigné
  sent_at: string | null;
  received_at: string | null;
  created_at: string;
}

export interface PurchaseRequestItemInput {
  part_id: string;
  quantity: number;
  unit_price?: string | null;
}

export interface PurchaseRequestCreateInput {
  supplier_id: string;
  request_date: string;
  expected_date?: string | null;
  notes?: string | null;
  items: PurchaseRequestItemInput[];
}


// --- Authentification ---
export type UserRole = "admin" | "magazinier" | "centre" | "client";

export interface CurrentUser {
  id: string;
  username: string;
  full_name: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  avatar_url?: string | null; // photo de profil (comptes client)
}

// Pour la gestion des utilisateurs (admin)
export interface ManagedUser extends CurrentUser {
  client_id: string | null; // compte « client » (boutique) : fiche client rattachée
  updated_at: string;
}

export interface UserCreateInput {
  username: string;
  password: string;
  full_name?: string | null;
  role: UserRole;
  client_id?: string | null;
}

export interface UserUpdateInput {
  full_name?: string | null;
  role?: UserRole;
  client_id?: string | null;
}

export interface PasswordResetInput {
  new_password: string;
}

// --- Besoins d'approvisionnement ---
export type SupplyStatus = "open" | "in_progress" | "fulfilled";

export interface SupplyRequestItemRead {
  id: string;
  part_id: string;
  reference: string;
  designation: string;
  quantity: number;
}

export interface LinkedBc {
  id: string;
  bc_number: string;
  supplier_name: string | null;
  status: string;
}

export interface SupplyRequest {
  id: string;
  sr_number: string;
  request_date: string;
  status: SupplyStatus;
  notes: string | null;
  created_by: string | null;
  created_by_name: string | null;
  items: SupplyRequestItem[];
  linked_bcs: LinkedBc[];
  created_at: string;
}

export interface SupplyRequestItemInput {
  part_id: string;
  quantity: number;
}

export interface SupplyRequestCreateInput {
  request_date: string;
  notes?: string | null;
  items: SupplyRequestItemInput[];
}

// Création d'un bon depuis un besoin (admin)
// Ligne de besoin enrichie du suivi de consommation
export interface SupplyRequestItem {
  id: string;
  part_id: string;
  reference: string;
  designation: string;
  quantity: number;              // demandé
  ordered_quantity: number;      // déjà parti en bon
  remaining_quantity: number;    // reste à commander
}

// Entrée d'une ligne lors de la création d'un bon depuis un besoin
export interface BcFromSupplyItemInput {
  supply_request_item_id: string;
  quantity: number;
  unit_price?: string | null;
}

export interface BcFromSupplyInput {
  supply_request_id: string;
  supplier_id: string;
  request_date: string;
  expected_date?: string | null;
  notes?: string | null;
  items: BcFromSupplyItemInput[];
}


// --- Trace d'audit (commandes & comptages, même forme) ---
export interface AuditEntry {
  id: string;
  username: string | null;
  changes: string[];
  created_at: string;
}

// --- Impact d'édition d'un comptage ---
export interface PosteriorCount {
  id: string;
  count_number: string;
  count_date: string;
}

export interface InventoryEditImpact {
  is_leaf: boolean;
  editable_by_magazinier: boolean;
  posterior: PosteriorCount[];
}

// --- Édition de commande ---
export interface OrderLineInput {
  part_id: string;
  quantity: number;
  unit_price?: string | null;
}

export interface OrderInventoryImpact {
  used_by_inventory: boolean;
}

// ===================== MODULE VENTES =====================

// --- Clients ---
export interface SalesClient {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  ncc: string | null; // numéro de compte contribuable
  address: string | null;
  notes: string | null;
  created_at: string;
}
export interface SalesClientInput {
  name: string;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  ncc?: string | null;
  address?: string | null;
  notes?: string | null;
}

// --- Produits (catalogue) ---
export interface SalesProduct {
  id: string;
  reference: string | null;
  designation: string;
  default_purchase_price: string | null;
  default_sale_price: string | null;
  default_unit: string | null;   
  notes: string | null;
  created_at: string;
}
export interface SalesProductInput {
  reference?: string | null;
  designation: string;
  default_purchase_price?: string | null;
  default_sale_price?: string | null;
  default_unit?: string | null;
  notes?: string | null;
}

// --- Ventes ---
export type SalePaymentStatus = "impayee" | "partiellement_payee" | "payee";

export interface SalesOrderItem {
  id: string;
  product_id: string | null;
  designation: string;
  quantity: number;
  unit: string;        
  purchase_price: string;
  sale_price: string;
  line_total: string;
  line_margin: string;
}

export interface SalesOrderItemInput {
  product_id?: string | null;
  designation: string;
  quantity: number;
  unit: string;
  purchase_price: string;
  sale_price: string;
}

export interface SalesOrder {
  id: string;
  sale_number: string;
  invoice_id: string | null;      
  invoice_number: string | null;
  client_id: string;
  client_name: string;
  sale_date: string;
  notes: string | null;
  vat_applicable: boolean;  
  items: SalesOrderItem[];
  total_sale: string;
  total_purchase: string;
  total_margin: string;
  vat_rate: string;        // "0.18"
  vat_amount: string;      // TVA
  total_ttc: string;       // TTC
  delivery_status: DeliveryStatus
  payment_status: SalePaymentStatus;
  amount_paid: string;
  amount_due: string;  
  created_at: string;
}

export interface SalesOrderInput {
  client_id: string;
  sale_date: string;
  notes?: string | null;
  vat_applicable?: boolean;  
  items: SalesOrderItemInput[];
}

// --- Paiements ---
export interface PaymentAllocation {
  sales_order_id: string;
  sale_number: string;
  amount: string;
}

export interface SalesPayment {
  id: string;
  payment_number: string;
  client_id: string;
  client_name: string;
  payment_date: string;
  amount: string;
  method: string | null;
  notes: string | null;
  allocations: PaymentAllocation[];
  created_at: string;
}

export interface SalesPaymentInput {
  client_id: string;
  payment_date: string;
  amount: string;
  method?: string | null;
  notes?: string | null;
}

// --- Grand livre ---
export interface LedgerSaleRow {
  id: string;
  sale_number: string;
  sale_date: string;
  total_sale: string;
  paid: string;
  remaining: string;
}

export interface LedgerEntry {
  date: string;
  kind: "sale" | "payment";
  ref: string;
  debit: string | null;
  credit: string | null;
  running_balance: string;
}

export interface ClientLedger {
  client_id: string;
  client_name: string;
  total_sold: string;
  total_paid: string;
  balance: string;
  unpaid_sales: LedgerSaleRow[];
  entries: LedgerEntry[];
}

export interface SalesMonthly { month: string; ca: string; benefice: string; }
export interface SalesTopClient { client_id: string; name: string; ca: string; }
export interface SalesDashboard {
  period: { start_date: string; end_date: string };
  ca: string;
  tva_collectee: string;   // ← nouveau
  depenses: string;
  benefice: string;
  creances: string;
  by_month: SalesMonthly[];
  top_clients: SalesTopClient[];
}

// --- Proformas ---
export type ProformaStatus = "en_cours" | "convertie";

export interface ProformaItem {
  id: string;
  product_id: string | null;
  designation: string;
  quantity: number;
  unit: string;    
  sale_price: string;
  line_total: string;
}

export interface ProformaItemInput {
  product_id?: string | null;
  designation: string;
  quantity: number;
  unit: string;  
  sale_price: string;
  add_to_catalog?: boolean; 
}

export interface SalesProforma {
  id: string;
  proforma_number: string;
  client_id: string;
  client_name: string;
  client_ncc?: string | null;
  client_address?: string | null;
  client_phone?: string | null;
  client_email?: string | null;
  proforma_date: string;
  status: ProformaStatus;
  notes: string | null;
  vat_applicable: boolean;
  converted_sale_id: string | null;
  converted_sale_number: string | null;
  items: ProformaItem[];
  total: string;
  created_at: string;
}
export interface SalesProformaInput {
  client_id: string;
  proforma_date: string;
  notes?: string | null;
  vat_applicable?: boolean;
  items: ProformaItemInput[];
}
export interface ProformaConvertItemInput {
  proforma_item_id: string;
  purchase_price: string;
}
export interface ProformaConvertInput {
  sale_date: string;
  items: ProformaConvertItemInput[];
}

// ===================== MODULE DEMANDES INTER-CENTRES =====================
export type CenterStatus = "nouvelle" | "preparee" | "envoyee";

export interface CenterItem {
  id: string;
  part_id: string | null;
  designation: string;
  quantity: number;
  note: string | null;
  prepared: boolean;
  from_catalog: boolean;
}
export interface CenterItemInput {
  part_id?: string | null;
  designation: string;
  quantity: number;
  note?: string | null;
}
export interface CenterRequest {
  id: string;
  request_number: string;
  vehicle_brand: string;
  vehicle_model: string;
  plate_number: string | null;
  request_date: string;
  status: CenterStatus;
  notes: string | null;
  created_by: string | null;
  created_by_name: string | null;
  items: CenterItem[];
  prepared_count: number;
  total_items: number;
  created_at: string;
}
export interface CenterRequestInput {
  vehicle_brand: string;
  vehicle_model: string;
  plate_number?: string | null;
  request_date: string;
  notes?: string | null;
  items: CenterItemInput[];
}

export interface PrepSource {
  request_number: string;
  vehicle: string;
  plate_number: string | null;
  quantity: number;
  note: string | null;
}


export interface PrepItem {
  designation: string;
  from_catalog: boolean;
  total_quantity: number;
  sources: PrepSource[];
}

export interface PreparationList {
  generated_at: string;
  request_count: number;
  distinct_parts: number;
  items: PrepItem[];
}

// --- Bons de livraison ---
export type DeliveryStatus = "non_livree" | "partiellement_livree" | "livree";


export interface DeliveryItem {
  id: string;
  sales_order_item_id: string | null;
  designation: string;
  quantity: number;
  unit: string;
  sale_price: string;
  line_total: string;
}


export interface DeliveryItemInput {
  sales_order_item_id?: string | null;
  designation: string;
  quantity: number;
  unit: string;
  sale_price: string;
}


export interface DeliveryNote {
  id: string;
  delivery_number: string;
  sales_order_id: string;
  sale_number: string;
  client_id: string;
  client_name: string;
  client_ncc?: string | null;
  client_address?: string | null;
  client_phone?: string | null;
  client_email?: string | null;
  delivery_date: string;
  notes: string | null;
  items: DeliveryItem[];
  total: string;
  created_at: string;
}


export interface DeliveryNoteInput {
  sales_order_id: string;
  delivery_date: string;
  notes?: string | null;
  items: DeliveryItemInput[];
}


export interface DeliverableLine {
  sales_order_item_id: string;
  designation: string;
  unit: string;
  sale_price: string;
  quantity_ordered: number;
  quantity_delivered: number;
  quantity_remaining: number;
}


export interface DeliverableSale {
  sales_order_id: string;
  sale_number: string;
  client_id: string;
  client_name: string;
  lines: DeliverableLine[];
}


// ===================== MODULE TARIFS FOURNISSEURS =====================
export interface TariffSupplier {
  id: string;
  name: string;
  phone: string | null;
  contact_name: string | null;
  notes: string | null;
  created_at: string;
}
export interface TariffSupplierInput {
  name: string;
  phone?: string | null;
  contact_name?: string | null;
  notes?: string | null;
}

export interface TariffArticle {
  id: string;
  reference: string | null;
  designation: string;
  is_universal: boolean;
  models: TariffModel[];
  vehicle: string; // « Suzuki Dzire, Swift · Toyota Yaris » ou « Universel »
  notes: string | null;
  supplier_count: number;
  best_price: string | null;
  created_at: string;
}


export interface TariffArticleInput {
  reference?: string | null;
  designation: string;
  model_ids: string[]; // vide = pièce universelle
  notes?: string | null;
}

export interface TariffPrice {
  id: string;
  article_id: string;
  supplier_id: string;
  supplier_name: string;
  price: string;
  effective_date: string;
  notes: string | null;
  created_at: string;
}
export interface TariffPriceInput {
  article_id: string;
  supplier_id: string;
  price: string;
  effective_date: string;
  notes?: string | null;
}

// Vue par article
export interface SupplierPriceRow {
  supplier_id: string;
  supplier_name: string;
  last_price: string;
  last_date: string;
  history: TariffPrice[];
}
export interface ArticlePricesView {
  article_id: string;
  designation: string;
  reference: string | null;
  vehicle: string;
  suppliers: SupplierPriceRow[];
}

// Vue par fournisseur
export interface ArticlePriceRow {
  article_id: string;
  designation: string;
  reference: string | null;
  last_price: string;
  last_date: string;
}
export interface SupplierPricesView {
  supplier_id: string;
  supplier_name: string;
  articles: ArticlePriceRow[];
}

export interface SalesOrderItem {
  id: string;
  product_id: string | null;
  designation: string;
  quantity: number;
  unit: string;
  purchase_price: string;
  sale_price: string;
  line_total: string;
  line_margin: string;
  delivered_quantity: number;      // ← ajoute
}

export interface SaleLineEditInput {
  id?: string | null;              // présent = ligne existante ; absent = nouvelle
  product_id?: string | null;
  designation: string;
  quantity: number;
  unit: string;
  purchase_price: string;
  sale_price: string;
}
export interface SaleLinesUpdateInput {
  items: SaleLineEditInput[];
  returned_item_ids: string[];
}

// --- Marques et modèles (Tarifs) ---
export interface TariffBrand {
  id: string;
  name: string;
}


export interface TariffModel {
  id: string;
  brand_id: string;
  brand_name: string;
  name: string;
}

// --- Factures ---
export interface InvoiceItem {
  id: string;
  designation: string;
  quantity: number;
  unit: string;
  sale_price: string;
  line_total: string;
}


export interface SalesInvoice {
  id: string;
  invoice_number: string;
  sales_order_id: string | null;
  sale_number: string | null;
  client_id: string;
  client_name: string;
  invoice_date: string;
  vat_applicable: boolean;
  total_ht: string;
  vat_amount: string;
  total_ttc: string;
  notes: string | null;
  items: InvoiceItem[];
  diverged: boolean;
  created_at: string;
}
// --- Catalogue (fiches pièces de référence, indépendantes du stock) ---
export type CrossRefKind = "oem" | "aftermarket" | "equivalent";

export interface CatalogueFitmentInput {
  vehicle_model_id: string;
  year_from?: number | null;
  year_to?: number | null;
  engine?: string | null;
  notes?: string | null;
}

export interface CatalogueCrossReferenceInput {
  brand: string;
  reference: string;
  kind: CrossRefKind;
  notes?: string | null;
}

/** Caractéristique technique libre (ex. « Diamètre » : « 280 mm »). */
export interface CatalogueSpec {
  label: string;
  value: string;
}

/** État de la pièce : neuve, d'occasion (casse) ou reconditionnée. */
export type PartCondition = "new" | "used" | "refurbished";
/** Grade d'une pièce d'occasion : A très bon état, B bon état, C état d'usage. */
export type ConditionGrade = "A" | "B" | "C";

/** Palier de prix pro (HT) à partir d'une quantité. */
export interface PriceTierInput {
  min_qty: number;
  price: string;
}

export interface PriceTier {
  min_qty: number;
  max_qty: number | null;
  price: string;
  price_ttc: string;
}

export interface CatalogueItemInput {
  reference: string;
  designation: string;
  manufacturer?: string | null;
  category?: string | null;
  description?: string | null;
  notes?: string | null;
  price?: string | null; // prix de vente HT (FCFA) ; vide = non commandable
  purchase_price?: string | null;
  stock_quantity?: number; // à la création uniquement ; ensuite via l'ajustement de stock
  delivery_days?: number | null;
  is_published?: boolean;
  part_id?: string | null;
  condition?: PartCondition;
  condition_grade?: ConditionGrade | null;
  condition_notes?: string | null;
  warranty_days?: number | null;
  price_tiers?: PriceTierInput[];
  specs?: CatalogueSpec[];
  fitments: CatalogueFitmentInput[];
  cross_references: CatalogueCrossReferenceInput[];
}

export interface CatalogueFitment {
  id: string;
  vehicle_model_id: string;
  vehicle_model_name: string;
  brand_id: string;
  brand_name: string | null;
  year_from: number | null;
  year_to: number | null;
  engine: string | null;
  notes: string | null;
}

export interface CatalogueCrossReference {
  id: string;
  brand: string;
  reference: string;
  kind: CrossRefKind;
  notes: string | null;
}

export interface CataloguePhoto {
  id: string;
  caption: string | null;
  is_primary: boolean;
  position: number;
  content_type: string;
  width: number;
  height: number;
  size_bytes: number;
  url: string; // chemin relatif à l'origine de l'API (/api/v1/…), redirige vers S3
  thumbnail_url: string;
  source: "upload" | "url";
  source_url: string | null;
  created_at: string;
}

export interface CatalogueItemSummary {
  id: string;
  reference: string;
  designation: string;
  manufacturer: string | null;
  category: string | null;
  brands: string[];
  fitment_count: number;
  cross_reference_count: number;
  is_universal: boolean;
  thumbnail_url: string | null;
  price: string | null;
  stock_quantity: number;
  delivery_days: number | null;
  is_published: boolean;
  condition?: PartCondition;
  condition_grade?: ConditionGrade | null;
  updated_at: string;
}

export interface CatalogueItem {
  id: string;
  reference: string;
  designation: string;
  manufacturer: string | null;
  category: string | null;
  description: string | null;
  notes: string | null;
  part: { id: string; reference: string; designation: string } | null;
  specs: CatalogueSpec[];
  fitments: CatalogueFitment[];
  cross_references: CatalogueCrossReference[];
  photos: CataloguePhoto[];
  is_universal: boolean;
  price: string | null;
  purchase_price: string | null;
  stock_quantity: number;
  delivery_days: number | null;
  is_published: boolean;
  condition: PartCondition;
  condition_grade: ConditionGrade | null;
  condition_notes: string | null;
  warranty_days: number | null;
  price_tiers: PriceTier[];
  created_at: string;
  updated_at: string;
}

export interface CatalogueFacets {
  categories: string[];
  manufacturers: string[];
}

export interface CatalogueListQuery {
  search?: string;
  brand_id?: string;
  vehicle_model_id?: string;
  year?: number;
  category?: string;
  manufacturer?: string;
  universal?: boolean;
  published?: boolean;
  in_stock?: boolean;
  condition?: PartCondition;
  page?: number;
  limit?: number;
}

// --- Boutique (comptes « client ») ---
export type ShopOrderStatus = "offered" | "pending" | "confirmed" | "shipped" | "ready" | "delivered" | "cancelled";

export interface ShopProduct {
  id: string;
  reference: string;
  designation: string;
  manufacturer: string | null;
  category: string | null;
  brands: string[];
  is_universal: boolean;
  thumbnail_url: string | null;
  price: string | null; // HT
  price_ttc: string | null;
  stock_quantity: number;
  delivery_days: number | null;
  orderable: boolean;
  rating_avg?: string | null; // note moyenne des avis clients
  rating_count?: number;
  condition?: PartCondition;
  condition_grade?: ConditionGrade | null;
  warranty_days?: number | null;
  /** Meilleur prix pro TTC (incitation « Prix pro dès … »). */
  pro_price_from_ttc?: string | null;
  /** Grille de prix par quantité : comptes pro uniquement. */
  price_tiers?: PriceTier[] | null;
  /** Remises pro en % par palier (visibles de tous, sans les montants). */
  pro_discounts?: ProDiscount[];
  pro_max_discount_pct?: number | null;
  viewer_is_pro?: boolean;
  /** Recherche par n° de pièce : la référence d'origine ou équivalente retrouvée sur cette pièce. */
  matched_reference?: { brand: string; reference: string; kind: "oem" | "equivalent" | "aftermarket" } | null;
}

export interface ProDiscount {
  min_qty: number;
  max_qty: number | null;
  discount_pct: number;
}

export interface ShopProductDetail extends ShopProduct {
  condition_notes?: string | null;
  description: string | null;
  specs: CatalogueSpec[];
  fitments: CatalogueFitment[];
  cross_references: CatalogueCrossReference[];
  photos: CataloguePhoto[];
}

export interface ShopFacetModel {
  id: string;
  name: string;
  photo_url: string | null;
  thumbnail_url: string | null;
  photo_credit?: string | null;
  photo_source_url?: string | null;
  product_count: number;
}

export interface ShopFacetBrand {
  id: string;
  name: string;
  logo_url: string | null;
  product_count: number;
  models: ShopFacetModel[];
}

export interface ShopFacets {
  categories: string[];
  manufacturers: string[];
  brands: ShopFacetBrand[]; // toutes les marques / tous les modèles du référentiel
  universal_count: number; // pièces publiées sans compatibilité (toutes marques)
  total_count: number;
  conditions?: Record<PartCondition, number>;
}

export interface ShopProductQuery {
  search?: string;
  brand_id?: string;
  vehicle_model_id?: string;
  year?: number;
  category?: string;
  manufacturer?: string;
  universal?: boolean;
  in_stock?: boolean;
  condition?: PartCondition;
  page?: number;
  limit?: number;
}

export interface CartLine {
  item_id: string;
  reference: string;
  designation: string;
  thumbnail_url: string | null;
  unit_price: string | null;
  quantity: number;
  line_total: string | null;
  stock_quantity: number;
  delivery_days: number | null;
  available: boolean;
  issue: string | null;
  /** Pré-commande : pièces au-delà du stock, commandées chez le fournisseur. */
  backorder_quantity?: number;
  /** Prix public HT quand un prix pro s'applique. */
  list_unit_price?: string | null;
  /** Prochain palier pro : en commander davantage fait baisser le prix. */
  next_tier?: { min_qty: number; price: string; price_ttc: string } | null;
  condition?: PartCondition;
  condition_grade?: ConditionGrade | null;
}

/** Ligne du panier d'un visiteur, gardée dans le navigateur. */
export interface CartLineInput {
  item_id: string;
  quantity: number;
}

export interface Cart {
  is_pro?: boolean;
  pro_savings_ttc?: string;
  lines: CartLine[];
  item_count: number;
  total_ht: string;
  vat: string;
  total_ttc: string;
  estimated_delivery_days: number | null;
  can_checkout: boolean;
  has_preorder?: boolean;
}

export interface ShopOrderLine {
  id: string;
  item_id: string | null;
  reference: string;
  designation: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  delivery_days: number | null;
  /** Pré-commande : pièces à commander chez le fournisseur pour ce client (hors stock). */
  backorder_quantity?: number;
  /** Prix unitaire HT avant remise négociée (null si aucune remise sur la ligne). */
  list_unit_price?: string | null;
  /** Prix d'achat HT (admin uniquement). */
  purchase_price?: string | null;
  condition?: PartCondition | null;
  condition_grade?: ConditionGrade | null;
  warranty_days?: number | null;
}

export interface ShopOrder {
  id: string;
  order_number: string;
  /** Au moins une pièce commandée chez le fournisseur (rupture au moment de la commande). */
  is_preorder?: boolean;
  status: ShopOrderStatus;
  order_date: string;
  estimated_delivery_date: string | null;
  carrier: string | null;
  tracking_number: string | null; // généré à l'expédition (GC-AAMMJJ-XXXXX)
  courier_name: string | null;
  courier_phone: string | null;
  courier_vehicle: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  received_by_client: boolean;
  /** Mobile Money non payé : date d'annulation automatique. */
  payment_due_at?: string | null;
  /** Retrait : passage « prête au retrait », date limite (non payée) et code (client uniquement). */
  ready_at?: string | null;
  pickup_deadline?: string | null;
  pickup_code?: string | null;
  /** QR code de retrait (client, commande prête) : contenu et grille à dessiner. */
  pickup_qr?: { payload: string; modules: string[] } | null;
  client_received_at?: string | null; // confirmation de réception par le client
  review?: OrderReview | null;
  can_review?: boolean; // commande livrée : l'avis est possible
  delivery_address: string | null; // adresse figée au moment de la commande
  delivery_phone: string | null;
  client: { id: string; name: string };
  placed_by: string | null;
  notes: string | null;
  lines: ShopOrderLine[];
  total_ht: string;
  vat: string;
  total_ttc: string;
  /** Remise négociée avec le vendeur (TTC si TVA), "0.00" sinon. */
  discount: string;
  /** Facture en vigueur : FAC-AAAA-0001, puis -R1, -R2… à chaque remise accordée. */
  invoice_number: string;
  invoice_revision: number;
  /** Commande passée aux prix pro (prix par quantité). */
  pro_pricing?: boolean;
  invoice_revised_at: string | null;
  vat_applicable: boolean;
  /** Livraison à l'adresse du client ou retrait en point de retrait. */
  fulfillment: Fulfillment;
  pickup_point: PickupPoint | null;
  payment_method: PaymentMethod | null;
  payment_operator?: PaymentOperator | null;
  payment_status: OrderPaymentStatus;
  paid_at: string | null;
  paid_amount: string | null;
  payments: OrderPayment[];
  created_at: string;
  updated_at: string;
}

export type Fulfillment = "delivery" | "pickup";
export type PaymentMethod = "mobile_money" | "cash";
export type OrderPaymentStatus = "unpaid" | "pending" | "paid" | "refunded";

export interface PickupPoint {
  id: string;
  name: string;
  city: string;
  area: string | null;
  address: string | null;
  phone: string | null;
  opening_hours: string | null;
  latitude: number;
  longitude: number;
  accepts_cash: boolean;
  is_active: boolean;
  /** Admin : nombre de commandes liées. */
  order_count?: number | null;
}

export type PickupPointInput = Omit<PickupPoint, "id" | "order_count">;

export interface OrderPayment {
  id: string;
  provider: "cinetpay" | "simulation" | "cash" | string;
  transaction_id: string;
  amount: string;
  currency: string;
  status: "pending" | "accepted" | "refused" | "cancelled";
  operator: string | null;
  operator_reference: string | null;
  message?: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentOperator = "wave" | "orange";

export interface FulfillmentChoice {
  fulfillment: Fulfillment;
  pickup_point_id?: string | null;
  payment_method: PaymentMethod;
  payment_operator?: PaymentOperator | null; // opérateur Mobile Money choisi
  address_id?: string | null;
}

export interface ShopOrderAdmin extends ShopOrder {
  admin_notes: string | null;
  converted_sale_id: string | null;
}

// ---- Messagerie client ↔ vendeur ----
export type MessageSenderRole = "client" | "admin";

/** Fiche produit jointe à un message (carte produit dans la conversation). */
export interface MessageItemCard {
  id: string;
  reference: string;
  designation: string;
  manufacturer: string | null;
  thumbnail_url: string | null;
  price_ttc: string | null;
  is_published: boolean;
}

export interface OfferCard {
  id: string;
  order_number: string;
  status: ShopOrderStatus;
  invoice_number: string;
  total_ttc: string;
  discount: string;
  lines: number;
}

export interface ConversationMessage {
  id: string;
  body: string;
  sender_role: MessageSenderRole;
  sender_name: string | null;
  sender_avatar_url?: string | null;
  item: MessageItemCard | null;
  /** "invoice" : nouvelle facture après une remise ; "offer" : offre de prix du vendeur. */
  kind?: "text" | "invoice" | "offer" | "photo";
  /** Offre : commande proposée, avec son statut à jour (offered → pending si acceptée…). */
  order?: OfferCard | null;
  /** Commande à laquelle le message se rapporte (suivi, facture, question depuis la commande…). */
  context_order?: { id: string; order_number: string } | null;
  /** Photo jointe (carte grise, pièce…). */
  photo_url?: string | null;
  photo_thumbnail_url?: string | null;
  /** Message auquel celui-ci répond (citation affichée au-dessus, comme sur WhatsApp). */
  reply_to?: MessageReplyPreview | null;
  /** Épinglé en haut de la discussion (visible des deux côtés). */
  pinned?: boolean;
  /** Marqué important par la personne connectée (personnel). */
  starred?: boolean;
  /** Supprimé pour tous : contenu masqué. */
  deleted?: boolean;
  forwarded?: boolean;
  /** La personne connectée peut le supprimer pour tous (son message, texte ou photo, moins de 48 h). */
  can_delete?: boolean;
  /** Signalé par la personne connectée. */
  reported?: boolean;
  /** Équipe : signalements reçus. */
  reports?: { reason: MessageReportReason; reporter_role: MessageSenderRole; comment: string | null; created_at: string }[];
  created_at: string;
}

export type MessageReportReason = "inappropriate" | "scam" | "harassment" | "spam" | "other";

/** Aperçu d'un message cité. */
export interface MessageReplyPreview {
  id: string;
  sender_role: MessageSenderRole;
  sender_name: string | null;
  body: string;
  kind?: string;
  photo_thumbnail_url?: string | null;
  item_designation?: string | null;
}

export interface ConversationSummary {
  id: string;
  subject: string;
  client: { id: string; name: string; avatar_url?: string | null; phone?: string | null };
  order: { id: string; order_number: string } | null;
  last_message_at: string;
  last_message_preview: string | null;
  last_sender_role: MessageSenderRole | null;
  last_item: MessageItemCard | null;
  unread_count: number;
  created_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ConversationMessage[];
  /** Page d'une commande : seuls les messages de cette commande sont renvoyés. */
  focus_order?: { id: string; order_number: string } | null;
  /** Messages épinglés, le plus récent d'abord. */
  pinned_messages?: MessageReplyPreview[];
}

export interface RegisterInput {
  name: string;
  phone: string;
  email?: string | null;
  username: string;
  password: string;
}

// ---- Mon compte (clients boutique) ----
export interface ProfileStats {
  orders_total: number;
  orders_in_progress: number;
  orders_delivered: number;
  total_spent: string;
  unread_messages: number;
  vehicles: number;
  addresses: number;
  last_order_at: string | null;
}

export interface ClientProfile {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  member_since: string;
  client: {
    id: string;
    name: string;
    contact_name: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    ncc: string | null;
  };
  stats: ProfileStats;
  pro?: ProAccount | null;
}

// --- Compte pro (garages, flottes) ---
export type ProStatus = "none" | "pending" | "approved" | "rejected";
export type ProType = "garage" | "fleet_vtc" | "fleet_taxi" | "company" | "reseller";

export interface ProAccount {
  status: ProStatus;
  status_label: string;
  type: ProType | null;
  type_label: string | null;
  company: string | null;
  rccm: string | null;
  city: string | null;
  fleet_size: number | null;
  message: string | null;
  requested_at: string | null;
  reviewed_at: string | null;
  admin_note: string | null;
  /** Vérification : emplacement du local. */
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  documents?: ProDocument[];
  verification?: ProVerification;
  client?: { id: string; name: string; phone: string | null; email: string | null };
}

export type ProDocKind = "id_card" | "premises";

/** Justificatif privé (pièce d'identité du gérant, photo du local / de la flotte). */
export interface ProDocument {
  id: string;
  kind: ProDocKind;
  kind_label: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
}

export interface ProVerification {
  id_card: number;
  premises: number;
  location: boolean;
  complete: boolean;
}

export interface ProRequestInput {
  type: ProType;
  company: string;
  rccm?: string | null;
  city?: string | null;
  fleet_size?: number | null;
  message?: string | null;
  address: string;
  latitude: number;
  longitude: number;
}

// --- Retours et garantie ---
export type ReturnReason = "incompatible" | "defective" | "wrong_item" | "damaged" | "other";
export type ReturnStatus = "requested" | "approved" | "rejected" | "received" | "resolved";

export interface ReturnEligibilityLine {
  order_item_id: string;
  reference: string;
  designation: string;
  quantity: number;
  returnable_qty: number;
  compatibility_guarantee: boolean;
  warranty_days: number | null;
  warranty_until: string | null;
  condition: PartCondition | null;
}

export interface OrderReturn {
  id: string;
  return_number: string;
  order_id: string;
  order_number: string | null;
  reason: ReturnReason;
  reason_label: string;
  vehicle: string | null;
  description: string | null;
  status: ReturnStatus;
  status_label: string;
  guarantee: boolean;
  resolution: "refund" | "exchange" | null;
  refund_amount: string | null;
  restocked: boolean;
  admin_note: string | null;
  value_ttc: string;
  lines: { order_item_id: string; item_id: string | null; reference: string; designation: string; quantity: number; unit_price: string; condition: PartCondition | null }[];
  created_at: string;
  decided_at: string | null;
  received_at: string | null;
  resolved_at: string | null;
  client?: { id: string; name: string; phone: string | null };
}

export interface OrderReturnsInfo {
  eligibility: {
    can_return: boolean;
    reason: string | null;
    deadline: string | null;
    window_days?: number;
    lines: ReturnEligibilityLine[];
  };
  returns: OrderReturn[];
}

export interface ReturnCreateInput {
  reason: ReturnReason;
  lines: { order_item_id: string; quantity: number }[];
  vehicle?: string | null;
  description?: string | null;
}

export interface ReturnActionInput {
  action: "approve" | "reject" | "receive" | "resolve";
  note?: string | null;
  guarantee?: boolean | null;
  restock?: boolean;
  resolution?: "refund" | "exchange" | null;
  refund_amount?: number | null;
}

// --- Recherche par VIN ---
export interface VinLookup {
  vin: string;
  valid: boolean;
  error: string | null;
  wmi?: string;
  brand_name?: string | null;
  manufacturer?: string | null;
  country?: string | null;
  years?: number[];
  checksum_ok?: boolean | null;
  brand: { id: string; name: string; logo_url: string | null } | null;
  models: { id: string; name: string; thumbnail_url: string | null; product_count: number }[];
}

export interface ProfileUpdate {
  full_name?: string | null;
  company_name?: string;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  ncc?: string | null;
  address?: string | null;
}

export interface ClientVehicleInput {
  // Modèle du référentiel, ou marque + modèle en saisie libre s'ils ne sont pas dans la liste.
  vehicle_model_id: string | null;
  custom_brand?: string | null;
  custom_model?: string | null;
  year?: number | null;
  engine?: string | null;
  vin?: string | null;
  plate?: string | null;
  nickname?: string | null;
  is_default?: boolean;
}

export interface ClientVehicle {
  id: string;
  vehicle_model_id: string | null; // null : véhicule saisi librement (hors référentiel)
  model_name: string;
  brand_id: string | null;
  brand_name: string | null;
  is_custom: boolean;
  year: number | null;
  engine: string | null;
  vin: string | null;
  plate: string | null;
  nickname: string | null;
  is_default: boolean;
  created_at: string;
  photos: VehiclePhoto[];
}

export interface VehiclePhoto {
  id: string;
  url: string;
  thumbnail_url: string;
}

export interface ClientAddressInput {
  label: string;
  recipient: string;
  phone: string;
  city: string;
  area: string;
  details?: string | null;
  is_default?: boolean;
}

export interface ClientAddress extends ClientAddressInput {
  id: string;
  details: string | null;
  is_default: boolean;
  created_at: string;
}

export interface VehicleOption {
  id: string;
  name: string;
  models: { id: string; name: string }[];
}

// ---- Tableau de bord du marketplace (admin) ----
export interface MarketplaceDashboard {
  days: number;
  kpis: {
    sales: number; sales_change: number | null;
    collected: number; collected_change: number | null;
    orders: number; orders_change: number | null;
    average_order: number; average_order_change: number | null;
    cancelled: number;
    buyers: number;
    new_clients: number; new_clients_change: number | null;
  };
  todo: {
    to_confirm: number; to_ship: number; in_transit: number; offers_waiting: number;
    /** Livraison confirmée en attente du paiement ; retrait à préparer / prêt / prêt depuis longtemps. */
    awaiting_payment: number; to_prepare: number; awaiting_pickup: number; late_pickups: number;
    /** Espèces à encaisser sur les commandes prêtes au retrait. */
    cash_ready: number;
    /** Retours à traiter (demandés ou reçus) et demandes de compte pro. */
    returns_open?: number;
    pro_requests?: number;
    payments_pending: number; unpaid_confirmed: number;
    to_collect: number; cash_at_pickup: number;
    unread_messages: number; low_stock: number;
  };
  series: { date: string; orders: number; sales: number; collected: number }[];
  status_breakdown: { status: ShopOrderStatus; count: number }[];
  fulfillment: { delivery: number; pickup: number };
  payments_by_method: { label: string; count: number; amount: number }[];
  top_products: { item_id: string | null; reference: string; designation: string; quantity: number; sales_ht: number }[];
  top_clients: { client_id: string; name: string; orders: number; sales: number }[];
  pickup_usage: { id: string; name: string; orders: number }[];
  low_stock_items: { id: string; reference: string; designation: string; stock: number }[];
  recent_orders: {
    id: string; order_number: string; client: string; status: ShopOrderStatus;
    payment_status: OrderPaymentStatus; total_ttc: number; created_at: string; fulfillment: Fulfillment;
  }[];
}

// ---------- Avis clients (commandes livrées) ----------
export interface OrderReview {
  id: string;
  order_id: string;
  order_number: string;
  client: { id: string; name: string };
  fulfillment: string;
  rating: number; // note globale 1–5
  delivery_rating: number | null; // livraison / retrait
  product_rating: number | null; // pièces conformes
  comment: string | null;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
  editable: boolean; // le client peut encore le modifier
}

export interface ReviewInput {
  rating: number;
  delivery_rating: number | null;
  product_rating: number | null;
  comment: string | null;
}

export interface ReviewSummary {
  count: number;
  average: number | null;
  delivery_average: number | null;
  product_average: number | null;
  distribution: Record<string, number>;
  unanswered: number;
  unanswered_low: number;
  response_rate: number | null; // % de commandes livrées ayant reçu un avis
}

// ---------- Avis produits (achats vérifiés) ----------
export interface ProductReview {
  id: string;
  item_id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  vehicle: string | null;
  author: string;
  verified: boolean;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
  mine: boolean;
  is_hidden?: boolean | null;
  client?: { id: string; name: string } | null; // admin
  item?: { id: string; reference: string; designation: string } | null; // admin
  order_number?: string | null;
  order_id?: string | null;
}

export interface ProductReviewInput {
  rating: number;
  title: string | null;
  comment: string | null;
  vehicle: string | null;
}

export interface ProductReviewsPage {
  summary: { count: number; average: number | null; distribution: Record<string, number> };
  items: ProductReview[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  my_review: ProductReview | null;
  can_review: boolean;
}

export interface OrderProductReview {
  item_id: string;
  reference: string;
  designation: string;
  can_review: boolean;
  review: ProductReview | null;
}

export interface ProductReviewAdminSummary {
  count: number;
  average: number | null;
  hidden: number;
  unanswered_low: number;
  products_rated: number;
}

// --- Table VIN Kickas (WMI + VDS → modèle, appris des clients puis validé) ---
export type VinPatternStatus = "learned" | "verified" | "rejected";

export interface VinPattern {
  id: string;
  wmi: string;
  vds: string;
  code: string;
  manufacturer: string | null;
  vehicle_model_id: string;
  model_name: string | null;
  brand_name: string | null;
  vins: number;
  year_min: number | null;
  year_max: number | null;
  status: VinPatternStatus;
  /** Autres modèles encore proposés pour le même code (code ambigu). */
  competing: number;
  reviewed_at: string | null;
  updated_at: string;
}

export interface VinPatternPage extends Page<VinPattern> {
  counts: Record<VinPatternStatus, number>;
  /** VIN différents dont le modèle est connu. */
  observations: number;
}

// --- Synonymes de la recherche boutique ---
export interface SearchSynonym {
  id: string;
  words: string[];
  note: string | null;
  updated_at: string;
}

// ---- Statuts de la boutique (bulles de l'accueil) ----
export type StatusAction = "none" | "product" | "cart" | "chat";

interface StatusMedia {
  id: string;
  title: string;
  caption: string | null;
  media_type: "photo" | "video";
  media_url: string;
  poster_url: string;
  thumbnail_url: string;
  width: number;
  height: number;
  duration_ms: number | null;
  size_bytes: number;
  starts_at: string;
  ends_at: string;
  action: StatusAction;
}

export interface ShopStatus extends StatusMedia {
  product: ShopProduct | null;
  seen: boolean;
}

export interface AdminStatus extends StatusMedia {
  phase: "active" | "scheduled" | "expired";
  created_at: string;
  item: {
    id: string;
    reference: string;
    designation: string;
    thumbnail_url: string | null;
    is_published: boolean;
  } | null;
  /** Clients distincts ; `orders` : commandes de la pièce dans les 7 jours après un clic. */
  stats: { views: number; clicks: number; shares: number; orders: number };
}

export interface StatusInput {
  title: string;
  caption: string | null;
  action: StatusAction;
  item_id: string | null;
  /** Vide à la création : tout de suite, pour 24 h. */
  starts_at: string | null;
  ends_at: string | null;
}

// ---- Vidéos de la boutique (fil vertical) ----
interface VideoMedia {
  id: string;
  title: string;
  caption: string | null;
  media_url: string;
  poster_url: string;
  thumbnail_url: string;
  width: number;
  height: number;
  duration_ms: number;
  size_bytes: number;
}

export type VideoEventKind = "view" | "complete" | "click" | "share";

export interface ShopVideo extends VideoMedia {
  product: ShopProduct | null;
  /** La pièce va à un véhicule du garage du client. */
  for_my_vehicle: boolean;
  liked: boolean;
  like_count: number;
}

/** `since` fige l'ordre du fil d'une page à l'autre ; `next_offset` est nul à la fin. */
export interface VideoFeedPage {
  items: ShopVideo[];
  since: string;
  next_offset: number | null;
}

export interface AdminVideo extends VideoMedia {
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  item: AdminStatus["item"];
  /** Clients distincts ; `orders` : commandes de la pièce dans les 7 jours après un clic. */
  stats: { views: number; completed: number; likes: number; clicks: number; shares: number; orders: number };
}

export interface VideoInput {
  title: string;
  caption: string | null;
  item_id: string | null;
  is_published: boolean;
}

export interface CatalogueDemandRow {
  item_id: string;
  reference: string;
  designation: string;
  stock_quantity: number;
  waiting: number; // clients « Prévenez-moi »
  favorites: number;
}
