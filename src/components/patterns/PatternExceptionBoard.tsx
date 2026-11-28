import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileWarning,
  Layers,
  PackageX,
} from "lucide-react";
import { ProductEntry, formatPrice, LOW_STOCK_THRESHOLD } from "@/data/catalog";
import { GroupByField, GroupTone, groupCatalogProducts } from "@/data/catalog-view";
import { Checkbox } from "@/components/ui/checkbox";
import { ImagePlaceholder, StatusPill } from "./SharedPrimitives";
import { cn } from "@/lib/utils";

interface PatternProps {
  products: ProductEntry[];
  groupBy: GroupByField;
  selectedIds: Set<string>;
  onToggleOne: (id: string) => void;
  onToggleMany: (ids: string[]) => void;
  onSelectRange: (fromId: string, toId: string, orderedIds: string[]) => void;
}

const TABLE_GRID_CLASS =
  "grid grid-cols-[28px_minmax(0,1fr)_88px] sm:grid-cols-[28px_minmax(0,1fr)_88px_100px_76px] lg:grid-cols-[28px_minmax(160px,1.5fr)_90px_104px_minmax(90px,1fr)_minmax(80px,0.9fr)_80px] xl:grid-cols-[28px_minmax(180px,1.6fr)_92px_108px_minmax(100px,1fr)_minmax(110px,1.1fr)_minmax(90px,0.9fr)_86px] items-center gap-2 px-3 sm:gap-3 sm:px-4";

interface LaneHeaderTheme {
  icon: typeof PackageX;
  iconClass: string;
  countClass: string;
}

const LANE_HEADER_THEMES: Record<GroupTone, LaneHeaderTheme> = {
  critical: {
    icon: PackageX,
    iconClass: "text-red-700",
    countClass: "bg-red-600/[0.1] text-red-800",
  },
  warning: {
    icon: AlertTriangle,
    iconClass: "text-amber-600",
    countClass: "bg-amber-500/[0.12] text-amber-800",
  },
  dark: {
    icon: FileWarning,
    iconClass: "text-stone-600",
    countClass: "bg-stone-900/[0.065] text-stone-700",
  },
  neutral: {
    icon: Layers,
    iconClass: "text-stone-500",
    countClass: "bg-stone-900/[0.065] text-stone-700",
  },
  muted: {
    icon: CheckCircle2,
    iconClass: "text-emerald-600",
    countClass: "bg-emerald-500/[0.1] text-emerald-800",
  },
};

export function PatternExceptionBoard({
  products,
  groupBy,
  selectedIds,
  onToggleOne,
  onToggleMany,
  onSelectRange,
}: PatternProps) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);

  const groups = useMemo(() => groupCatalogProducts(products, groupBy), [products, groupBy]);
  const isUngrouped = groupBy === "none";

  const orderedVisibleIds = useMemo(() => {
    if (isUngrouped) return products.map((p) => p.id);
    return groups
      .filter((g) => !collapsedIds.has(`${groupBy}:${g.id}`))
      .flatMap((g) => g.items.map((p) => p.id));
  }, [collapsedIds, groupBy, groups, isUngrouped, products]);

  const allIds = products.map((p) => p.id);
  const selectedTotal = allIds.filter((id) => selectedIds.has(id)).length;
  const allSelected = allIds.length > 0 && selectedTotal === allIds.length;
  const someSelected = selectedTotal > 0 && !allSelected;

  const toggleCollapse = (groupId: string) => {
    const scopedKey = `${groupBy}:${groupId}`;
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(scopedKey)) {
        next.delete(scopedKey);
      } else {
        next.add(scopedKey);
      }
      return next;
    });
  };

  const handleRowClick = (id: string, shiftKey: boolean) => {
    if (shiftKey && lastClickedId && lastClickedId !== id) {
      onSelectRange(lastClickedId, id, orderedVisibleIds);
    } else {
      onToggleOne(id);
    }
    setLastClickedId(id);
  };

  return (
    <div className="w-full">
      {/* Cabeçalho da tabela fixo no topo do container com overflow */}
      <div
        className={cn(
          TABLE_GRID_CLASS,
          "sticky top-0 z-20 h-8.5 border-b border-stone-200/80 bg-stone-50/95 backdrop-blur-xs text-[11.5px] font-medium text-stone-500 select-none",
        )}
      >
        <div className="flex items-center">
          <Checkbox
            aria-label="Selecionar todos os produtos visíveis"
            checked={allSelected ? true : someSelected ? "indeterminate" : false}
            onCheckedChange={() => onToggleMany(allIds)}
          />
        </div>
        <div>Produto</div>
        <div className="hidden sm:block">Estado</div>
        <div>Inventário</div>
        <div className="hidden lg:block">Categoria</div>
        <div className="hidden xl:block">Tags</div>
        <div className="hidden lg:block">Marca</div>
        <div className="hidden text-right sm:block">Preço</div>
      </div>

      {/* Corpo: lista contínua (sem agrupamento) ou pistas com cabeçalhos flutuantes */}
      {isUngrouped ? (
        <div className="divide-y divide-stone-200/55">
          {products.map((product) => (
            <ProductRow
              key={product.id}
              product={product}
              isSelected={selectedIds.has(product.id)}
              onRowClick={handleRowClick}
            />
          ))}
        </div>
      ) : (
        <div>
          {groups.map((lane, groupIndex) => {
            const laneIds = lane.items.map((item) => item.id);
            const selectedCount = laneIds.filter((id) => selectedIds.has(id)).length;
            const laneAllSelected = laneIds.length > 0 && selectedCount === laneIds.length;
            const laneSomeSelected = selectedCount > 0 && !laneAllSelected;
            const theme = LANE_HEADER_THEMES[lane.tone];
            const Icon = theme.icon;
            const isCollapsed = collapsedIds.has(`${groupBy}:${lane.id}`);

            return (
              <section
                key={lane.id}
                className={cn(groupIndex > 0 && "border-t border-stone-200/80")}
              >
                {/* Cabeçalho da pista flutuante logo abaixo do cabeçalho da tabela */}
                <div className="sticky top-8.5 z-10 flex min-h-8.5 items-center justify-between gap-2 border-b border-stone-200/75 bg-stone-100/95 backdrop-blur-xs px-3 py-1.5 transition-colors sm:gap-3 sm:px-4">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <div className="flex w-7 shrink-0 items-center">
                      <Checkbox
                        aria-label={`Selecionar pista ${lane.title}`}
                        checked={
                          laneAllSelected ? true : laneSomeSelected ? "indeterminate" : false
                        }
                        onCheckedChange={() => onToggleMany(laneIds)}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCollapse(lane.id)}
                      className="group inline-flex min-w-0 items-center gap-1.5 text-left cursor-pointer sm:gap-2"
                    >
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-stone-400 transition-colors group-hover:bg-stone-900/[0.055] group-hover:text-stone-800">
                        {isCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={1.75} />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )}
                      </span>
                      <Icon
                        className={cn("h-3.5 w-3.5 shrink-0", theme.iconClass)}
                        strokeWidth={1.75}
                      />
                      <span className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-stone-900">
                        {lane.title}
                      </span>
                      <span className="hidden sm:inline text-xs text-stone-500 truncate">
                        · {lane.subtitle}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {selectedCount > 0 && (
                      <span className="hidden text-[11px] font-medium text-stone-600 tabular-nums sm:inline">
                        {selectedCount} sel.
                      </span>
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums leading-none",
                        theme.countClass,
                      )}
                    >
                      {lane.items.length}
                    </span>
                  </div>
                </div>

                {/* Linhas de produtos da pista */}
                {!isCollapsed && (
                  <div className="divide-y divide-stone-200/55">
                    {lane.items.map((product) => (
                      <ProductRow
                        key={product.id}
                        product={product}
                        compact={lane.compact}
                        isSelected={selectedIds.has(product.id)}
                        onRowClick={handleRowClick}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProductRow({
  product,
  compact,
  isSelected,
  onRowClick,
}: {
  product: ProductEntry;
  compact?: boolean;
  isSelected: boolean;
  onRowClick: (id: string, shiftKey: boolean) => void;
}) {
  return (
    <div
      onClick={(e) => onRowClick(product.id, e.shiftKey)}
      className={cn(
        TABLE_GRID_CLASS,
        "cursor-pointer select-none bg-white transition-colors hover:bg-stone-900/[0.025]",
        compact ? "py-1.5" : "py-2",
        isSelected && "bg-stone-900/[0.055] hover:bg-stone-900/[0.08]",
      )}
    >
      {/* Checkbox */}
      <div onClick={(e) => e.stopPropagation()} className="flex items-center">
        <Checkbox
          checked={isSelected}
          onCheckedChange={() => onRowClick(product.id, false)}
          aria-label={`Selecionar ${product.name}`}
        />
      </div>

      {/* Produto (Miniatura + Nome) */}
      <div className="flex max-w-[160px] min-w-0 items-center gap-2.5 sm:gap-3">
        <ImagePlaceholder hasImage={product.hasImage} size="sm" />
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="truncate text-[13px] font-medium tracking-[-0.005em] text-stone-900">
              {product.name}
            </span>
            <span className="hidden shrink-0 font-mono text-[11px] text-stone-400 sm:inline">
              {product.referenceCode}
            </span>
          </div>
          <div className="truncate text-[10px] text-stone-500 sm:hidden">
            {product.status} · {formatPrice(product.price)}
          </div>
          <div className="truncate text-[10px] text-stone-500 lg:hidden">
            {product.brand ?? "Sem marca"} · {product.category ?? "Sem categoria"}
          </div>
          <div className="truncate text-[10px] text-stone-400 xl:hidden">
            {product.tags.length > 0 ? product.tags.join(", ") : "Sem tags"}
          </div>
        </div>
      </div>

      {/* Estado (pill estilo Linear / Notion) */}
      <div className="hidden sm:block">
        <StatusPill status={product.status} />
      </div>

      {/* Inventário / Stock */}
      <div
        className={cn(
          "text-[12.5px] tabular-nums",
          product.stock === 0
            ? "font-medium text-red-700"
            : product.stock <= LOW_STOCK_THRESHOLD
              ? "font-medium text-amber-700"
              : "text-stone-600",
        )}
      >
        {product.stock} em stock
      </div>

      {/* Categoria */}
      <div className="hidden truncate text-[12.5px] text-stone-600 lg:block">
        {product.category ?? <span className="text-stone-300">—</span>}
      </div>

      {/* Tags */}
      <div className="hidden min-w-0 flex-wrap items-center gap-1 xl:flex">
        {product.tags.length > 0 ? (
          product.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-[5px] border border-transparent bg-stone-900/[0.05] px-1.5 py-0.5 text-[11px] font-medium text-stone-600 shadow-[inset_0_0_0_1px_oklch(0.22_0.012_75_/_0.06)]"
            >
              {tag}
            </span>
          ))
        ) : (
          <span className="text-[12.5px] text-stone-300">—</span>
        )}
      </div>

      {/* Marca (Vendor) */}
      <div className="hidden truncate text-[12.5px] text-stone-600 lg:block">
        {product.brand ?? <span className="text-stone-300">—</span>}
      </div>

      {/* Preço */}
      <div className="hidden text-right text-[12.5px] font-medium tabular-nums text-stone-800 sm:block">
        {formatPrice(product.price)}
      </div>
    </div>
  );
}
