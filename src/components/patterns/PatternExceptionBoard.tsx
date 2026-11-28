import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { UIEventHandler, WheelEventHandler } from "react";
import { createPortal } from "react-dom";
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
import { useTuning } from "@/dev/tuning";

interface PatternProps {
  products: ProductEntry[];
  groupBy: GroupByField;
  selectedIds: Set<string>;
  onToggleOne: (id: string) => void;
  onToggleMany: (ids: string[]) => void;
  onSelectRange: (fromId: string, toId: string, orderedIds: string[]) => void;
  onBodyScroll?: UIEventHandler<HTMLDivElement>;
  onBodyWheel?: WheelEventHandler<HTMLDivElement>;
  /** Produtos a sair: as linhas desvanecem e colapsam antes de serem removidas. */
  exitingIds?: Set<string>;
}

const TABLE_GRID_CLASS =
  "grid grid-cols-[16px_minmax(0,1fr)_88px] sm:grid-cols-[16px_minmax(240px,1fr)_88px_100px_72px] lg:grid-cols-[16px_minmax(240px,1.5fr)_90px_104px_minmax(90px,1fr)_minmax(80px,120px)_72px] xl:grid-cols-[16px_minmax(240px,1.6fr)_92px_108px_minmax(100px,1fr)_minmax(110px,1.1fr)_minmax(90px,120px)_72px] items-center gap-2 px-3 sm:gap-3 sm:px-4";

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
  onBodyScroll,
  onBodyWheel,
  exitingIds,
}: PatternProps) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);

  // Ordem das linhas a sair (para o desfasamento); só conta as que estão em saída
  const exitOrder = useMemo(() => {
    const order = new Map<string, number>();
    if (!exitingIds || exitingIds.size === 0) return order;
    let i = 0;
    for (const p of products) if (exitingIds.has(p.id)) order.set(p.id, i++);
    return order;
  }, [products, exitingIds]);

  // Atraso de cada linha a sair: distribuído de forma contínua por uma janela fixa (no máximo
  // rowWindowMs), em vez de limitar por índice. Com limite por
  // índice, todas as linhas depois da 9.ª colapsavam ao mesmo tempo, o que se via como um salto
  // no fim da animação.
  const { rowStaggerMs, rowWindowMs } = useTuning();
  const exitDelay = (id: string): number | undefined => {
    const order = exitOrder.get(id);
    if (order === undefined) return undefined;
    const n = exitOrder.size;
    if (n < 2) return 0;
    const window = Math.min((n - 1) * rowStaggerMs, rowWindowMs);
    return (order / (n - 1)) * window;
  };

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
    <div className="flex h-full min-h-0 w-full flex-col">
      {/* Cabeçalho fixo: fora da área com scroll, por isso nunca se move */}
      <div className="shrink-0 overflow-y-hidden border-b border-stone-200/80 bg-stone-50 [scrollbar-gutter:stable]">
        <div
          className={cn(
            TABLE_GRID_CLASS,
            "h-8.5 text-[11.5px] font-medium text-stone-500 select-none",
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
      </div>

      {/* Corpo com scroll próprio */}
      <div
        onScroll={onBodyScroll}
        onWheel={onBodyWheel}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
      >
        {/* Corpo: lista contínua (sem agrupamento) ou pistas com cabeçalhos flutuantes */}
        {isUngrouped ? (
          <div>
            {products.map((product) => (
              <RowShell key={product.id} delay={exitDelay(product.id)}>
                <ProductRow
                  product={product}
                  isSelected={selectedIds.has(product.id)}
                  onRowClick={handleRowClick}
                />
              </RowShell>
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
                  <div className="sticky top-0 z-10 flex min-h-8.5 items-center justify-between gap-2 border-b border-stone-200/75 bg-stone-100/95 backdrop-blur-xs px-3 py-1.5 transition-colors sm:gap-3 sm:px-4">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <div className="flex w-4 shrink-0 items-center">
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
                            <ChevronRight
                              className="h-3.5 w-3.5 rtl:rotate-180"
                              strokeWidth={1.75}
                            />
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
                    <div>
                      {lane.items.map((product) => (
                        <RowShell key={product.id} delay={exitDelay(product.id)}>
                          <ProductRow
                            product={product}
                            compact={lane.compact}
                            isSelected={selectedIds.has(product.id)}
                            onRowClick={handleRowClick}
                          />
                        </RowShell>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** Casca de cada linha: ao sair (delay definido) reduz de escala, desvanece e colapsa a altura;
 *  as linhas de baixo sobem linearmente para ocupar o espaço. Saídas desfasadas. */
function RowShell({ delay, children }: { delay?: number; children: React.ReactNode }) {
  const exiting = delay !== undefined;
  return (
    <div
      className="row-shell"
      data-exiting={exiting || undefined}
      style={exiting ? ({ "--row-delay": `${delay}ms` } as React.CSSProperties) : undefined}
      aria-hidden={exiting || undefined}
      inert={exiting || undefined}
    >
      <div className="row-shell-inner">{children}</div>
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
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <ImagePlaceholder hasImage={product.hasImage} size="sm" />
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium tracking-[-0.005em] text-stone-900">
            {product.name}
          </div>
          <div className="hidden truncate font-mono text-[11px] text-stone-400 sm:block">
            {product.referenceCode}
          </div>
          <div className="truncate text-[10px] text-stone-500 sm:hidden">
            {product.status} · {formatPrice(product.price)}
          </div>
          <div className="truncate text-[10px] text-stone-500 lg:hidden">
            {product.brand ?? "Sem marca"} · {product.category ?? "Sem categoria"}
          </div>
          <div className="hidden truncate text-[10px] text-stone-400 sm:block xl:hidden">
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
      <div className="hidden min-w-0 xl:block">
        <TagsCell tags={product.tags} />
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

const TAG_CLASS =
  "rounded-[5px] border border-transparent bg-stone-900/[0.05] px-1.5 py-0.5 text-[11px] font-medium leading-4 text-stone-600 shadow-[inset_0_0_0_1px_oklch(0.22_0.012_75_/_0.06)]";
const TAG_GAP = 4;

// Mostra as tags que cabem na largura disponível; as restantes ficam num chip "+x" com popover ao passar o rato
function TagsCell({ tags }: { tags: string[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const plusRef = useRef<HTMLSpanElement>(null);
  const [visibleCount, setVisibleCount] = useState(tags.length);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const closeTimer = useRef<number>(0);
  const openTimer = useRef<number>(0);

  useEffect(
    () => () => {
      window.clearTimeout(openTimer.current);
      window.clearTimeout(closeTimer.current);
    },
    [],
  );

  useLayoutEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    const plus = plusRef.current;
    if (!container || !measure || !plus) return;

    const compute = () => {
      const available = container.clientWidth;
      const widths = Array.from(measure.children).map((el) => (el as HTMLElement).offsetWidth);
      const plusWidth = plus.offsetWidth;
      let used = 0;
      let count = 0;
      for (let i = 0; i < widths.length; i++) {
        used += widths[i] + (i > 0 ? TAG_GAP : 0);
        const remaining = widths.length - (i + 1);
        const needed = used + (remaining > 0 ? TAG_GAP + plusWidth : 0);
        if (needed > available) break;
        count = i + 1;
      }
      setVisibleCount(Math.max(1, count));
    };

    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(container);
    return () => observer.disconnect();
  }, [tags]);

  if (tags.length === 0) {
    return <span className="text-[12.5px] text-stone-300">—</span>;
  }

  const hidden = tags.slice(visibleCount);

  // Montado enquanto visível ou a sair; a opacidade/transform fazem a transição (retarget se interrompida)
  // Pequeno atraso na abertura (intenção de hover) para não disparar ao passar o rato pela tabela
  const openPopover = (el: HTMLElement) => {
    window.clearTimeout(closeTimer.current);
    window.clearTimeout(openTimer.current);
    const rect = el.getBoundingClientRect();
    // Se já estiver visível (ex.: voltou ao chip durante a saída), reabre de imediato
    const delay = popoverPos ? 0 : 150;
    openTimer.current = window.setTimeout(() => {
      setPopoverPos({ top: rect.bottom + 6, left: rect.left });
      requestAnimationFrame(() => setPopoverOpen(true));
    }, delay);
  };

  const closePopover = () => {
    window.clearTimeout(openTimer.current);
    setPopoverOpen(false);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setPopoverPos(null), 120);
  };

  return (
    <div ref={containerRef} className="relative flex min-w-0 items-center gap-1 overflow-hidden">
      {tags.slice(0, visibleCount).map((tag) => (
        <span key={tag} className={cn(TAG_CLASS, "min-w-0 truncate")}>
          {tag}
        </span>
      ))}

      {hidden.length > 0 && (
        <span
          onMouseEnter={(e) => openPopover(e.currentTarget)}
          onMouseLeave={closePopover}
          className={cn(
            TAG_CLASS,
            "shrink-0 cursor-default tabular-nums hover:bg-stone-900/[0.09]",
          )}
        >
          +{hidden.length}
        </span>
      )}

      {popoverPos &&
        hidden.length > 0 &&
        createPortal(
          <div
            style={{ top: popoverPos.top, left: popoverPos.left }}
            data-open={popoverOpen}
            className="tags-popover pointer-events-none fixed z-50 flex max-w-64 flex-wrap gap-1 rounded-lg bg-white p-2"
          >
            {hidden.map((tag) => (
              <span key={tag} className={TAG_CLASS}>
                {tag}
              </span>
            ))}
          </div>,
          document.body,
        )}

      {/* Camada invisível usada apenas para medir a largura natural das tags */}
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute left-0 top-0 flex gap-1 whitespace-nowrap"
      >
        {tags.map((tag) => (
          <span key={tag} className={TAG_CLASS}>
            {tag}
          </span>
        ))}
      </div>
      <span
        ref={plusRef}
        aria-hidden
        className={cn(
          TAG_CLASS,
          "pointer-events-none invisible absolute left-0 top-0 tabular-nums",
        )}
      >
        +{Math.max(tags.length - 1, 1)}
      </span>
    </div>
  );
}
