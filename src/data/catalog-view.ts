import {
  CATALOG_PRODUCTS,
  LOW_STOCK_THRESHOLD,
  ProductEntry,
  getProductAlerts,
  isIncompleteListing,
  isLowStock,
} from "@/data/catalog";

export type FilterFieldId =
  | "attention"
  | "listing"
  | "status"
  | "stock"
  | "category"
  | "brand"
  | "tags"
  | "image"
  | "description"
  | "price";

export type FilterOperator = "is" | "is_not";
export type FilterMatchMode = "all" | "any";
// Várias regras combinam-se sempre pela condição mais restrita (todas)
export const FILTER_MATCH_MODE: FilterMatchMode = "all";

export interface FilterRule {
  id: string;
  field: FilterFieldId;
  operator: FilterOperator;
  values: string[];
}

export interface FilterOptionDef {
  value: string;
  label: string;
  tone?: "critical" | "warning" | "neutral";
}

export interface FilterFieldDef {
  id: FilterFieldId;
  label: string;
  options: FilterOptionDef[];
  /** Só disponível através de atalhos; não aparece no menu "Filtro" */
  shortcutOnly?: boolean;
  matchesOption: (product: ProductEntry, value: string) => boolean;
}

export type GroupByField = "none" | "category" | "alerts" | "stock";

export type GroupTone = "critical" | "warning" | "dark" | "neutral" | "muted";

export interface ProductGroup {
  id: string;
  title: string;
  subtitle: string;
  tone: GroupTone;
  compact?: boolean;
  items: ProductEntry[];
}

export interface GroupByOptionDef {
  id: GroupByField;
  label: string;
  shortLabel: string;
  description: string;
}

const DISTINCT_CATEGORIES = Array.from(
  new Set(CATALOG_PRODUCTS.map((p) => p.category).filter((c): c is string => Boolean(c))),
).sort();

const DISTINCT_BRANDS = Array.from(
  new Set(CATALOG_PRODUCTS.map((p) => p.brand).filter((b): b is string => Boolean(b))),
).sort();

const DISTINCT_TAGS = Array.from(new Set(CATALOG_PRODUCTS.flatMap((p) => p.tags))).sort((a, b) =>
  a.localeCompare(b, "pt-PT"),
);

export const FILTER_FIELDS: FilterFieldDef[] = [
  {
    id: "attention",
    label: "Atenção",
    shortcutOnly: true,
    options: [{ value: "needs_attention", label: "Requer atenção", tone: "warning" }],
    // Sem stock, baixo stock ou ficha incompleta (qualquer um)
    matchesOption: (product) =>
      product.stock === 0 || isLowStock(product) || isIncompleteListing(product),
  },
  {
    id: "listing",
    label: "Alertas de ficha",
    options: [
      { value: "incomplete_listing", label: "Ficha incompleta", tone: "warning" },
      { value: "missing_image", label: "Sem imagem", tone: "warning" },
      { value: "missing_description", label: "Sem descrição", tone: "warning" },
      { value: "missing_category", label: "Sem categoria", tone: "warning" },
      { value: "missing_brand", label: "Sem marca", tone: "warning" },
      { value: "missing_tags", label: "Sem tags", tone: "neutral" },
      { value: "complete_listing", label: "Ficha completa", tone: "neutral" },
    ],
    matchesOption: (product, value) => {
      if (value === "incomplete_listing") return isIncompleteListing(product);
      if (value === "complete_listing") return !isIncompleteListing(product);
      return getProductAlerts(product).some((alert) => alert.type === value);
    },
  },
  {
    id: "status",
    label: "Estado",
    options: [
      { value: "Ativo", label: "Ativo" },
      { value: "Rascunho", label: "Rascunho", tone: "warning" },
      { value: "Inativo", label: "Inativo" },
    ],
    matchesOption: (product, value) => product.status === value,
  },
  {
    id: "stock",
    label: "Stock",
    options: [
      { value: "out", label: "Sem stock (0 un.)", tone: "critical" },
      { value: "low", label: `Baixo stock (1–${LOW_STOCK_THRESHOLD} un.)`, tone: "warning" },
      { value: "regular", label: `Stock regular (> ${LOW_STOCK_THRESHOLD} un.)` },
    ],
    matchesOption: (product, value) => {
      if (value === "out") return product.stock === 0;
      if (value === "low") return product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
      if (value === "regular") return product.stock > LOW_STOCK_THRESHOLD;
      return false;
    },
  },
  {
    id: "category",
    label: "Categoria",
    options: [
      { value: "__none__", label: "Sem categoria", tone: "warning" },
      ...DISTINCT_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
    ],
    matchesOption: (product, value) =>
      value === "__none__" ? product.category === null : product.category === value,
  },
  {
    id: "brand",
    label: "Marca",
    options: [
      { value: "__none__", label: "Sem marca", tone: "warning" },
      ...DISTINCT_BRANDS.map((brand) => ({ value: brand, label: brand })),
    ],
    matchesOption: (product, value) =>
      value === "__none__" ? product.brand === null : product.brand === value,
  },
  {
    id: "tags",
    label: "Tags",
    options: [
      { value: "__none__", label: "Sem tags", tone: "neutral" },
      ...DISTINCT_TAGS.map((tag) => ({ value: tag, label: tag })),
    ],
    matchesOption: (product, value) =>
      value === "__none__" ? product.tags.length === 0 : product.tags.includes(value),
  },
  {
    id: "image",
    label: "Imagem",
    options: [
      { value: "missing", label: "Sem imagem", tone: "warning" },
      { value: "present", label: "Com imagem" },
    ],
    matchesOption: (product, value) => (value === "missing" ? !product.hasImage : product.hasImage),
  },
  {
    id: "description",
    label: "Descrição",
    options: [
      { value: "missing", label: "Sem descrição", tone: "warning" },
      { value: "present", label: "Com descrição" },
    ],
    matchesOption: (product, value) =>
      value === "missing" ? !product.hasDescription : product.hasDescription,
  },
  {
    id: "price",
    label: "Preço",
    options: [
      { value: "under_25", label: "Até 25,00 €" },
      { value: "25_to_50", label: "25,01 € – 50,00 €" },
      { value: "over_50", label: "Acima de 50,00 €" },
    ],
    matchesOption: (product, value) => {
      if (value === "under_25") return product.price <= 25;
      if (value === "25_to_50") return product.price > 25 && product.price <= 50;
      if (value === "over_50") return product.price > 50;
      return false;
    },
  },
];

// Campos disponíveis no menu "Filtro"
export const MENU_FILTER_FIELDS = FILTER_FIELDS.filter((f) => !f.shortcutOnly);

export function getFilterFieldDef(fieldId: FilterFieldId): FilterFieldDef {
  return FILTER_FIELDS.find((f) => f.id === fieldId) ?? FILTER_FIELDS[0];
}

export function getOperatorLabel(operator: FilterOperator, valueCount: number): string {
  if (operator === "is") {
    return valueCount > 1 ? "é um de" : "é";
  }
  return valueCount > 1 ? "não é nenhum de" : "não é";
}

export function formatFilterRuleValues(rule: FilterRule): string {
  const fieldDef = getFilterFieldDef(rule.field);
  const labels = rule.values.map(
    (val) => fieldDef.options.find((opt) => opt.value === val)?.label ?? val,
  );
  if (labels.length <= 2) {
    return labels.join(", ");
  }
  return `${labels[0]} +${labels.length - 1}`;
}

export function matchesFilterRule(product: ProductEntry, rule: FilterRule): boolean {
  if (rule.values.length === 0) return true;
  const fieldDef = getFilterFieldDef(rule.field);
  const matchesAnySelected = rule.values.some((val) => fieldDef.matchesOption(product, val));
  return rule.operator === "is" ? matchesAnySelected : !matchesAnySelected;
}

export function applyCatalogFilters(
  products: ProductEntry[],
  rules: FilterRule[],
  matchMode: FilterMatchMode = "all",
  textQuery: string = "",
): ProductEntry[] {
  const activeRules = rules.filter((r) => r.values.length > 0);
  const normalizedText = textQuery.trim().toLowerCase();

  if (activeRules.length === 0 && !normalizedText) return products;

  return products.filter((product) => {
    if (normalizedText) {
      const searchable = [
        product.id,
        product.referenceCode,
        product.name,
        product.brand ?? "sem marca",
        product.category ?? "sem categoria",
        product.status,
        ...product.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!searchable.includes(normalizedText)) {
        return false;
      }
    }

    if (activeRules.length === 0) return true;

    return matchMode === "all"
      ? activeRules.every((rule) => matchesFilterRule(product, rule))
      : activeRules.some((rule) => matchesFilterRule(product, rule));
  });
}

export function countProductsForOption(
  products: ProductEntry[],
  fieldId: FilterFieldId,
  value: string,
): number {
  const fieldDef = getFilterFieldDef(fieldId);
  return products.filter((p) => fieldDef.matchesOption(p, value)).length;
}

export const GROUP_BY_OPTIONS: GroupByOptionDef[] = [
  {
    id: "none",
    label: "Sem agrupamento",
    shortLabel: "Nenhum",
    description: "Lista contínua sem divisões de grupo",
  },
  {
    id: "category",
    label: "Categoria",
    shortLabel: "Categoria",
    description: "Agrupa por categoria e isola itens sem categoria no topo",
  },
  {
    id: "alerts",
    label: "Alertas de ficha",
    shortLabel: "Alertas de ficha",
    description: "Agrupa por Sem stock, Baixo stock, Ficha incompleta e Sem alertas",
  },
  {
    id: "stock",
    label: "Stock",
    shortLabel: "Stock",
    description: "Divide em Sem stock, Baixo stock e Stock regular",
  },
];

export function getGroupByOptionDef(groupBy: GroupByField): GroupByOptionDef {
  return GROUP_BY_OPTIONS.find((g) => g.id === groupBy) ?? GROUP_BY_OPTIONS[0];
}

export function groupCatalogProducts(
  products: ProductEntry[],
  groupBy: GroupByField,
): ProductGroup[] {
  if (products.length === 0) return [];

  let rawGroups: ProductGroup[] = [];

  switch (groupBy) {
    case "none": {
      rawGroups = [
        {
          id: "all",
          title: "Todos os produtos",
          subtitle: "Sem agrupamento ativo",
          tone: "neutral",
          items: products,
        },
      ];
      break;
    }

    case "category": {
      const categories = Array.from(
        new Set(products.map((p) => p.category).filter((c): c is string => Boolean(c))),
      ).sort();
      rawGroups = [
        {
          id: "__uncategorized__",
          title: "Sem categoria atribuída",
          subtitle: "Produtos sem classificação no catálogo",
          tone: "warning",
          items: products.filter((p) => !p.category),
        },
        ...categories.map((cat) => ({
          id: `cat-${cat}`,
          title: cat,
          subtitle: "Categoria atribuída",
          tone: "neutral" as const,
          items: products.filter((p) => p.category === cat),
        })),
      ];
      break;
    }

    case "alerts": {
      rawGroups = [
        {
          id: "alert-out-of-stock",
          title: "Sem stock",
          subtitle: "Ruptura imediata (0 em stock)",
          tone: "critical",
          items: products.filter((p) => p.stock === 0),
        },
        {
          id: "alert-low-stock",
          title: "Baixo stock",
          subtitle: `1 a ${LOW_STOCK_THRESHOLD} unidades em armazém`,
          tone: "warning",
          items: products.filter((p) => isLowStock(p)),
        },
        {
          id: "alert-incomplete",
          title: "Ficha incompleta",
          subtitle: "Stock regular, mas faltam atributos de catálogo",
          tone: "dark",
          items: products.filter((p) => p.stock > LOW_STOCK_THRESHOLD && isIncompleteListing(p)),
        },
        {
          id: "alert-none",
          title: "Sem alertas",
          subtitle: "Ficha completa e com stock disponível",
          tone: "muted",
          compact: true,
          items: products.filter((p) => getProductAlerts(p).length === 0),
        },
      ];
      break;
    }

    case "stock": {
      rawGroups = [
        {
          id: "stock-out",
          title: "Sem stock",
          subtitle: "0 unidades disponíveis",
          tone: "critical",
          items: products.filter((p) => p.stock === 0),
        },
        {
          id: "stock-low",
          title: "Baixo stock",
          subtitle: `1 a ${LOW_STOCK_THRESHOLD} unidades em armazém`,
          tone: "warning",
          items: products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD),
        },
        {
          id: "stock-regular",
          title: "Stock regular",
          subtitle: `Mais de ${LOW_STOCK_THRESHOLD} unidades disponíveis`,
          tone: "neutral",
          items: products.filter((p) => p.stock > LOW_STOCK_THRESHOLD),
        },
      ];
      break;
    }
  }

  return rawGroups.filter((group) => group.items.length > 0);
}
