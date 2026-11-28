import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Home,
  Tag,
  Menu,
  X,
  SearchX,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import {
  CATALOG_PRODUCTS,
  getProductAlerts,
  isIncompleteListing,
  isLowStock,
} from "@/data/catalog";
import {
  FilterFieldId,
  FILTER_MATCH_MODE,
  FilterRule,
  GroupByField,
  applyCatalogFilters,
} from "@/data/catalog-view";
import { BulkActionBay } from "@/components/BulkActionBay";
import { CatalogFilterBar } from "@/components/CatalogFilterBar";
import { PatternExceptionBoard } from "@/components/patterns/PatternExceptionBoard";
import { useTuning } from "@/dev/tuning";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NavItem = "home" | "products";

// Janela deslizante de 3 páginas centrada na atual (anterior, atual, seguinte)
function pageItems(current: number, total: number): number[] {
  const size = Math.min(3, total);
  const start = Math.min(Math.max(1, current - 1), total - size + 1);
  return Array.from({ length: size }, (_, i) => start + i);
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavItem>("products");
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [removingIds, setRemovingIds] = useState<Set<string>>(() => new Set());
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
  // Simulação da resposta (normal, falhada, demorada) e tempos da saída das linhas: vêm do
  // painel de controlo (⌘ + .). A ref dá a versão atual ao callback estável abaixo.
  const tuning = useTuning();
  const tuningRef = useRef(tuning);
  tuningRef.current = tuning;
  const catalog = useMemo(
    () => CATALOG_PRODUCTS.filter((p) => !removedIds.has(p.id)),
    [removedIds],
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isTopCollapsed, setIsTopCollapsed] = useState(false);
  const lastScrollTop = useRef(0);
  const collapsedAtRef = useRef(0);

  const handleTableScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const currentScrollTop = e.currentTarget.scrollTop;
    const delta = currentScrollTop - lastScrollTop.current;

    if (currentScrollTop <= 0) {
      if (Date.now() - collapsedAtRef.current > 320) {
        setIsTopCollapsed(false);
      }
    } else if (delta > 0) {
      // Colapsa logo no início da rolagem para baixo
      collapsedAtRef.current = Date.now();
      setIsTopCollapsed(true);
    } else if (delta < -15 || currentScrollTop <= 5) {
      // Ao rolar para cima ou regressar ao topo, expande
      setIsTopCollapsed(false);
    }

    lastScrollTop.current = currentScrollTop;
  };

  const handleTableWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const canScroll = el.scrollHeight > el.clientHeight + 1;
    if (!canScroll && !isTopCollapsed) return;

    if (e.deltaY > 0) {
      // Roda do rato ou gesto de trackpad para baixo: colapsa imediatamente
      collapsedAtRef.current = Date.now();
      setIsTopCollapsed(true);
    } else if (e.deltaY < -10 && lastScrollTop.current <= 15) {
      // Roda do rato para cima junto ao topo: expande
      setIsTopCollapsed(false);
    }
  };

  // Estado de filtros (estilo Linear/Notion) e agrupamento por critério
  const [textQuery, setTextQuery] = useState("");
  const [filters, setFilters] = useState<FilterRule[]>([]);
  const [groupBy, setGroupBy] = useState<GroupByField>("none");

  const filteredProducts = useMemo(
    () => applyCatalogFilters(catalog, filters, FILTER_MATCH_MODE, textQuery),
    [catalog, filters, textQuery],
  );
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const rangeStart = filteredProducts.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, filteredProducts.length);
  const pageProducts = useMemo(
    () => filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredProducts, currentPage],
  );

  // Novos filtros ou pesquisa voltam à primeira página
  useEffect(() => {
    setPage(1);
  }, [filters, textQuery]);
  const isFiltered = filters.length > 0 || textQuery.trim().length > 0;

  // Resumo rápido de triagem inspirado na faixa superior do Shopify
  const summaryMetrics = useMemo(() => {
    const withAlerts = catalog.filter((p) => getProductAlerts(p).length > 0).length;
    const lowStock = catalog.filter((p) => isLowStock(p)).length;
    const outOfStock = catalog.filter((p) => p.stock === 0).length;
    const incomplete = catalog.filter((p) => isIncompleteListing(p)).length;
    return { withAlerts, lowStock, outOfStock, incomplete };
  }, [catalog]);

  const addOrUpdateFilterRule = (rule: FilterRule) => {
    setFilters((prev) => {
      const idx = prev.findIndex((r) => r.id === rule.id);
      if (idx === -1) return [...prev, rule];
      const next = [...prev];
      next[idx] = rule;
      return next;
    });
  };

  const removeFilterRule = (ruleId: string) => {
    setFilters((prev) => prev.filter((r) => r.id !== ruleId));
  };

  const clearFilters = () => {
    setFilters([]);
    setTextQuery("");
  };

  const isQuickPresetActive = (field: FilterFieldId, values: string[]) =>
    filters.length === 1 &&
    filters[0].field === field &&
    filters[0].operator === "is" &&
    filters[0].values.length === values.length &&
    values.every((v) => filters[0].values.includes(v));

  const toggleQuickPreset = (field: FilterFieldId, values: string[]) => {
    if (isQuickPresetActive(field, values)) {
      setFilters([]);
    } else {
      setFilters([
        {
          id: `preset-${field}-${values.join("-")}`,
          field,
          operator: "is",
          values,
        },
      ]);
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleMany = (ids: string[]) => {
    if (ids.length === 0) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allIncluded = ids.every((id) => next.has(id));
      if (allIncluded) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const selectRange = (fromId: string, toId: string, orderedIds: string[]) => {
    const fromIdx = orderedIds.indexOf(fromId);
    const toIdx = orderedIds.indexOf(toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [start, end] = fromIdx < toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
    const rangeIds = orderedIds.slice(start, end + 1);

    setSelectedIds((prev) => {
      const next = new Set(prev);
      rangeIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  // Chamada simulada ao servidor
  const removeProducts = useCallback(async (ids: string[]) => {
    const t = tuningRef.current;
    await new Promise((r) => setTimeout(r, t.latencyMs));
    if (t.responseMode === "falhada") throw new Error("Falha simulada");
    // O botão passa a "sucesso" já; as linhas animam a saída e só depois são removidas de vez
    setRemovingIds(new Set(ids));
    const total =
      t.rowExitMs + Math.min(Math.max(ids.length - 1, 0) * t.rowStaggerMs, t.rowWindowMs) + 60;
    window.setTimeout(() => {
      setRemovedIds((prev) => new Set([...prev, ...ids]));
      setRemovingIds(new Set());
      setSelectedIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    }, total);
  }, []);

  return (
    <div className="h-dvh overflow-hidden flex flex-col md:flex-row bg-stone-100 text-stone-950">
      {/* Barra superior apenas para mobile */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-stone-200/85 bg-stone-100 px-3 sm:px-4 md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-5.5 w-5.5 items-center justify-center rounded-[6px] bg-stone-800 text-stone-50 shadow-2xs font-semibold text-[11px] shrink-0">
            C
          </div>
          <span className="text-[13px] font-semibold text-stone-900 tracking-[-0.01em]">
            Catálogo SaaS
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Abrir navegação"
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <Menu className="h-4 w-4" strokeWidth={1.75} />
          )}
        </Button>
      </header>

      {/* Navegação lateral unificada estilo Linear / Notion */}
      <aside
        className={cn(
          "w-full md:w-56 shrink-0 border-b border-stone-200/85 md:border-b-0 bg-stone-100 text-stone-900 md:h-full md:flex md:flex-col select-none",
          mobileMenuOpen ? "block" : "hidden md:flex",
        )}
      >
        <div className="hidden md:flex mt-[11px] h-12 pb-px shrink-0 items-center gap-2.5 px-3.5">
          <div className="flex h-5.5 w-5.5 items-center justify-center rounded-[6px] bg-stone-800 text-stone-50 shadow-2xs font-semibold text-[11px] shrink-0">
            C
          </div>
          <span className="text-[13px] font-semibold tracking-[-0.01em] text-stone-900">
            Catálogo SaaS
          </span>
        </div>

        <nav aria-label="Navegação principal" className="px-2.5 py-2 space-y-0.5">
          <button
            type="button"
            onClick={() => {
              setActiveNav("home");
              setMobileMenuOpen(false);
            }}
            className={cn(
              "flex h-8 w-full items-center gap-2 rounded-[6px] pl-2 pr-2.5 text-[13px] font-medium transition-colors cursor-pointer",
              activeNav === "home"
                ? "bg-stone-900/[0.07] text-stone-950"
                : "text-stone-600 hover:bg-stone-900/[0.04] hover:text-stone-900",
            )}
          >
            <Home
              className={cn(
                "h-4 w-4 shrink-0",
                activeNav === "home" ? "text-stone-900" : "text-stone-500",
              )}
              strokeWidth={1.75}
            />
            Home
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveNav("products");
              setMobileMenuOpen(false);
            }}
            className={cn(
              "flex h-8 w-full items-center justify-between rounded-[6px] pl-2 pr-2.5 text-[13px] font-medium transition-colors cursor-pointer",
              activeNav === "products"
                ? "bg-stone-900/[0.07] text-stone-950"
                : "text-stone-600 hover:bg-stone-900/[0.04] hover:text-stone-900",
            )}
          >
            <span className="flex items-center gap-2">
              <Tag
                className={cn(
                  "h-4 w-4 shrink-0",
                  activeNav === "products" ? "text-stone-900" : "text-stone-500",
                )}
                strokeWidth={1.75}
              />
              Produtos
            </span>
            <span
              className={cn(
                "text-[11.5px] tabular-nums",
                activeNav === "products" ? "text-stone-600" : "text-stone-400",
              )}
            >
              {catalog.length}
            </span>
          </button>
        </nav>
      </aside>

      {/* Moldura com espaçamento vertical idêntico em cima e em baixo e folga à esquerda */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col p-2 md:py-2.5 md:pr-2.5 md:pl-1.5">
        <main className="relative z-10 min-w-0 min-h-0 flex-1 flex flex-col rounded-[20px] border border-stone-200/90 bg-white shadow-xs">
          {activeNav === "home" ? (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
              <div className="mx-auto max-w-2xl py-8 sm:py-16">
                <div className="rounded-[10px] border border-stone-200/85 bg-white p-6 text-center shadow-xs sm:p-8">
                  <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-[8px] bg-stone-900/[0.045] text-stone-600">
                    <Home className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                  <h1 className="text-sm font-semibold tracking-[-0.01em] text-stone-900">
                    Home (Placeholder)
                  </h1>
                  <p className="mt-1 text-sm text-stone-500">
                    Esta exploração foca-se exclusivamente na vista de gestão de catálogo.
                  </p>
                  <Button
                    variant="default"
                    size="sm"
                    className="mt-4"
                    onClick={() => setActiveNav("products")}
                  >
                    Ir para Produtos
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col min-w-0">
              {/* Cabeçalho fixo no topo do contentor branco */}
              <header className="flex h-12 shrink-0 items-center justify-between rounded-t-[20px] border-b border-stone-200/80 bg-white px-3 sm:px-4 md:px-5">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-stone-500" strokeWidth={1.75} />
                  <h1 className="text-[13.5px] font-semibold tracking-[-0.01em] text-stone-900">
                    Produtos
                  </h1>
                  <span className="rounded-[5px] bg-stone-900/[0.055] px-1.5 py-0.5 text-[11.5px] font-medium tabular-nums text-stone-600">
                    {isFiltered
                      ? `${filteredProducts.length} de ${catalog.length}`
                      : catalog.length}
                  </span>
                </div>
              </header>

              <div className="relative flex-1 min-h-0 flex flex-col px-4 pt-4 pb-0 min-w-0">
                {/* Secção colapsável: métricas de controlo e barra de filtros */}
                <div
                  className={cn(
                    "relative z-30 shrink-0 transition-[max-height,opacity,margin] duration-300 ease-in-out",
                    isTopCollapsed
                      ? "max-h-0 overflow-hidden opacity-0 pointer-events-none mb-0"
                      : "max-h-[600px] overflow-visible opacity-100 mb-4",
                  )}
                >
                  {/* Faixa rápida de triagem estilo Linear Insights / Notion */}
                  <div className="mb-4 grid grid-cols-2 divide-x divide-y lg:divide-y-0 divide-stone-200/80 overflow-hidden rounded-[10px] border border-stone-200/85 bg-white shadow-2xs lg:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => toggleQuickPreset("attention", ["needs_attention"])}
                      className={cn(
                        "flex h-[54px] min-w-0 flex-col items-start justify-center gap-0.5 bg-white px-3.5 py-2 text-left transition-colors hover:bg-stone-900/[0.025] cursor-pointer sm:px-4",
                        isQuickPresetActive("attention", ["needs_attention"]) &&
                          "bg-stone-900/[0.05] hover:bg-stone-900/[0.07]",
                      )}
                    >
                      <span className="flex h-4.5 w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-500">Requer atenção</span>
                        {isQuickPresetActive("attention", ["needs_attention"]) && (
                          <span className="inline-flex h-4.5 items-center rounded-[4px] bg-stone-900/[0.08] px-1.5 text-[10px] font-medium leading-none text-stone-800">
                            Filtro ativo
                          </span>
                        )}
                      </span>
                      <span className="flex items-baseline gap-1.5 leading-none text-stone-900">
                        <span className="text-[13px] font-semibold tracking-[-0.01em] tabular-nums">
                          {summaryMetrics.withAlerts}
                        </span>
                        <span className="text-xs">produtos</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleQuickPreset("stock", ["out"])}
                      className={cn(
                        "flex h-[54px] min-w-0 flex-col items-start justify-center gap-0.5 bg-white px-3.5 py-2 text-left transition-colors hover:bg-stone-900/[0.025] cursor-pointer sm:px-4",
                        isQuickPresetActive("stock", ["out"]) &&
                          "bg-red-600/[0.05] hover:bg-red-600/[0.07]",
                      )}
                    >
                      <span className="flex h-4.5 w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-500">Sem stock</span>
                        {isQuickPresetActive("stock", ["out"]) && (
                          <span className="inline-flex h-4.5 items-center rounded-[4px] bg-red-600/12 px-1.5 text-[10px] font-medium leading-none text-red-800">
                            Filtro ativo
                          </span>
                        )}
                      </span>
                      <span className="flex items-baseline gap-1.5 leading-none text-red-700">
                        <span className="text-[13px] font-semibold tracking-[-0.01em] tabular-nums">
                          {summaryMetrics.outOfStock}
                        </span>
                        <span className="text-xs">produtos</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleQuickPreset("stock", ["low"])}
                      className={cn(
                        "flex h-[54px] min-w-0 flex-col items-start justify-center gap-0.5 bg-white px-3.5 py-2 text-left transition-colors hover:bg-stone-900/[0.025] cursor-pointer sm:px-4",
                        isQuickPresetActive("stock", ["low"]) &&
                          "bg-amber-500/[0.06] hover:bg-amber-500/[0.08]",
                      )}
                    >
                      <span className="flex h-4.5 w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-500">Baixo stock</span>
                        {isQuickPresetActive("stock", ["low"]) && (
                          <span className="inline-flex h-4.5 items-center rounded-[4px] bg-amber-500/15 px-1.5 text-[10px] font-medium leading-none text-amber-800">
                            Filtro ativo
                          </span>
                        )}
                      </span>
                      <span className="flex items-baseline gap-1.5 leading-none text-amber-700">
                        <span className="text-[13px] font-semibold tracking-[-0.01em] tabular-nums">
                          {summaryMetrics.lowStock}
                        </span>
                        <span className="text-xs">produtos</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleQuickPreset("listing", ["incomplete_listing"])}
                      className={cn(
                        "flex h-[54px] min-w-0 flex-col items-start justify-center gap-0.5 bg-white px-3.5 py-2 text-left transition-colors hover:bg-stone-900/[0.025] cursor-pointer sm:px-4",
                        isQuickPresetActive("listing", ["incomplete_listing"]) &&
                          "bg-stone-900/[0.05] hover:bg-stone-900/[0.07]",
                      )}
                    >
                      <span className="flex h-4.5 w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-500">Alertas de ficha</span>
                        {isQuickPresetActive("listing", ["incomplete_listing"]) && (
                          <span className="inline-flex h-4.5 items-center rounded-[4px] bg-stone-900/[0.08] px-1.5 text-[10px] font-medium leading-none text-stone-800">
                            Filtro ativo
                          </span>
                        )}
                      </span>
                      <span className="flex items-baseline gap-1.5 leading-none text-stone-900">
                        <span className="text-[13px] font-semibold tracking-[-0.01em] tabular-nums">
                          {summaryMetrics.incomplete}
                        </span>
                        <span className="text-xs">produtos</span>
                      </span>
                    </button>
                  </div>

                  {/* Barra de pesquisa, filtros e agrupamento numa superfície independente */}
                  <CatalogFilterBar
                    allProducts={catalog}
                    textQuery={textQuery}
                    onChangeTextQuery={setTextQuery}
                    filters={filters}
                    onAddOrUpdateRule={addOrUpdateFilterRule}
                    onRemoveRule={removeFilterRule}
                    onClearFilters={clearFilters}
                    activeGroupBy={groupBy}
                    onSelectGroupBy={setGroupBy}
                    collapsed={isTopCollapsed}
                  />
                </div>

                {/* Tabela num cartão com scroll interno contido */}
                <div className="isolate flex-1 min-h-0 flex flex-col overflow-hidden rounded-[10px] border border-stone-200/85 bg-white shadow-2xs">
                  {filteredProducts.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-12 text-center">
                      <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-stone-900/[0.045] text-stone-400">
                        <SearchX className="h-4.5 w-4.5" strokeWidth={1.5} />
                      </div>
                      <h2 className="mt-2.5 text-sm font-semibold text-stone-900">
                        Nenhum produto corresponde aos filtros ativos
                      </h2>
                      <p className="mt-1 max-w-md text-xs text-stone-500">
                        Experimente remover um dos critérios selecionados, inverter o operador (é /
                        não é) ou limpar os filtros.
                      </p>
                      <Button variant="outline" size="xs" className="mt-4" onClick={clearFilters}>
                        Limpar filtros
                      </Button>
                    </div>
                  ) : (
                    <PatternExceptionBoard
                      products={pageProducts}
                      groupBy={groupBy}
                      selectedIds={selectedIds}
                      onToggleOne={toggleOne}
                      onToggleMany={toggleMany}
                      onSelectRange={selectRange}
                      onBodyScroll={handleTableScroll}
                      onBodyWheel={handleTableWheel}
                      exitingIds={removingIds}
                    />
                  )}
                </div>

                {/* Paginação centrada verticalmente no espaço sob a tabela */}
                <div className="flex h-12 shrink-0 items-center justify-between gap-4 text-xs text-stone-500">
                  <span className="text-[11px] tabular-nums">
                    {rangeStart}–{rangeEnd} de {filteredProducts.length}
                  </span>
                  <nav aria-label="Paginação" className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Primeira página"
                      disabled={currentPage <= 1}
                      onClick={() => setPage(1)}
                    >
                      <ChevronsLeft className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Página anterior"
                      disabled={currentPage <= 1}
                      onClick={() => setPage(Math.max(1, currentPage - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                    {pageItems(currentPage, totalPages).map((item) => (
                      <Button
                        key={item}
                        variant={item === currentPage ? "secondary" : "ghost"}
                        size="icon"
                        className={cn(
                          "h-7 min-w-7 w-auto px-1.5 text-xs tabular-nums",
                          item === currentPage && "text-stone-950",
                        )}
                        aria-label={`Página ${item}`}
                        aria-current={item === currentPage ? "page" : undefined}
                        onClick={() => setPage(item)}
                      >
                        {item}
                      </Button>
                    ))}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Página seguinte"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Última página"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage(totalPages)}
                    >
                      <ChevronsRight className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                  </nav>
                </div>

                <BulkActionBay
                  selectedIds={[...selectedIds]}
                  onRemove={removeProducts}
                  onClearSelection={clearSelection}
                />
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
