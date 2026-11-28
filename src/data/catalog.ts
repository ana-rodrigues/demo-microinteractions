import rawProducts from "./produtos.json";

export type ProductStatus = "Ativo" | "Rascunho" | "Inativo";

export type ProductAlertType =
  | "out_of_stock"
  | "low_stock"
  | "missing_image"
  | "missing_description"
  | "missing_category"
  | "missing_brand"
  | "missing_tags";

export interface ProductEntry {
  id: string;
  referenceCode: string;
  name: string;
  brand: string | null;
  status: ProductStatus;
  category: string | null;
  tags: string[];
  price: number;
  stock: number;
  description: string | null;
  hasImage: boolean;
  hasDescription: boolean;
}

export interface ProductAlert {
  type: ProductAlertType;
  label: string;
  shortLabel: string;
  severity: "critical" | "warning" | "missing";
}

export const LOW_STOCK_THRESHOLD = 5;

const STATUS_MAP: Record<string, ProductStatus> = {
  ativo: "Ativo",
  rascunho: "Rascunho",
  arquivado: "Inativo",
  active: "Ativo",
  draft: "Rascunho",
  archived: "Inativo",
};

export const CATALOG_PRODUCTS: ProductEntry[] = rawProducts.map((item) => ({
  id: item.id,
  referenceCode: item.id,
  name: item.name,
  brand: item.brand,
  status: STATUS_MAP[item.status] ?? "Inativo",
  category: item.category,
  tags: item.tags,
  price: item.price,
  stock: item.stock,
  description: item.description,
  hasImage: Boolean(item.imagePath),
  hasDescription: Boolean(item.description),
}));

export function isLowStock(product: ProductEntry): boolean {
  return product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
}

// Alertas de produto (baixo stock desacoplado dos restantes alertas)
export function getProductAlerts(product: ProductEntry): ProductAlert[] {
  const alerts: ProductAlert[] = [];

  if (product.stock === 0) {
    alerts.push({
      type: "out_of_stock",
      label: "Sem stock",
      shortLabel: "Stock 0",
      severity: "critical",
    });
  }

  if (isLowStock(product)) {
    alerts.push({
      type: "low_stock",
      label: "Baixo stock",
      shortLabel: "Baixo stock",
      severity: "warning",
    });
  }

  if (!product.hasImage) {
    alerts.push({
      type: "missing_image",
      label: "Sem imagem",
      shortLabel: "Imagem",
      severity: "missing",
    });
  }

  if (!product.hasDescription) {
    alerts.push({
      type: "missing_description",
      label: "Sem descrição",
      shortLabel: "Descrição",
      severity: "missing",
    });
  }

  if (!product.category) {
    alerts.push({
      type: "missing_category",
      label: "Sem categoria",
      shortLabel: "Categoria",
      severity: "missing",
    });
  }

  if (!product.brand) {
    alerts.push({
      type: "missing_brand",
      label: "Sem marca",
      shortLabel: "Marca",
      severity: "missing",
    });
  }

  if (product.tags.length === 0) {
    alerts.push({
      type: "missing_tags",
      label: "Sem tags",
      shortLabel: "Tags",
      severity: "missing",
    });
  }

  return alerts;
}

export function formatPrice(value: number): string {
  return `${value.toFixed(2).replace(".", ",")} €`;
}

export function getCompletenessScore(product: ProductEntry): {
  filled: number;
  total: number;
} {
  const checks = [
    product.hasImage,
    product.hasDescription,
    Boolean(product.category),
    Boolean(product.brand),
    product.tags.length > 0,
  ];
  return {
    filled: checks.filter(Boolean).length,
    total: checks.length,
  };
}

// Ficha incompleta: falta pelo menos um dos campos de conteúdo (imagem, descrição, categoria, marca, tags)
export function isIncompleteListing(product: ProductEntry): boolean {
  const { filled, total } = getCompletenessScore(product);
  return filled < total;
}
