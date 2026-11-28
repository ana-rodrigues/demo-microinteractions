import { useMemo, useRef, useState } from "react";
import { Home, Tag, Menu, X, SearchX } from "lucide-react";
import { CATALOG_PRODUCTS, getProductAlerts, isLowStock } from "@/data/catalog";
import {
  FilterFieldId,
  FilterMatchMode,
  FilterRule,
  GroupByField,
  applyCatalogFilters,
} from "@/data/catalog-view";
import { CatalogFilterBar } from "@/components/CatalogFilterBar";
import { PatternExceptionBoard } from "@/components/patterns/PatternExceptionBoard";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NavItem = "home" | "products";

export default function App() {
  const [activeNav, setActiveNav] = useState<NavItem>("products");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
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
  const [matchMode, setMatchMode] = useState<FilterMatchMode>("all");
  const [groupBy, setGroupBy] = useState<GroupByField>("none");

  const filteredProducts = useMemo(
    () => applyCatalogFilters(CATALOG_PRODUCTS, filters, matchMode, textQuery),
    [filters, matchMode, textQuery],
  );
  const isFiltered = filters.length > 0 || textQuery.trim().length > 0;

  // Resumo rápido de triagem inspirado na faixa superior do Shopify
  const summaryMetrics = useMemo(() => {
    const withAlerts = CATALOG_PRODUCTS.filter((p) => getProductAlerts(p).length > 0).length;
    const lowStock = CATALOG_PRODUCTS.filter((p) => isLowStock(p)).length;
    const outOfStock = CATALOG_PRODUCTS.filter((p) => p.stock === 0).length;
    const noAlerts = CATALOG_PRODUCTS.filter((p) => getProductAlerts(p).length === 0).length;
    return { withAlerts, lowStock, outOfStock, noAlerts };
  }, []);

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
              {CATALOG_PRODUCTS.length}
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
                      ? `${filteredProducts.length} de ${CATALOG_PRODUCTS.length}`
                      : CATALOG_PRODUCTS.length}
                  </span>
                </div>

                {selectedIds.size > 0 && (
                  <div className="flex items-center gap-2 rounded-[6px] border border-transparent bg-white px-2.5 py-1 text-xs shadow-control">
                    <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-stone-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-stone-800" />
                      {selectedIds.size} {selectedIds.size === 1 ? "selecionado" : "selecionados"}
                    </span>
                    <span className="h-3 w-px bg-stone-200" />
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="font-medium text-stone-500 transition-colors hover:text-stone-900 cursor-pointer"
                    >
                      Limpar seleção
                    </button>
                  </div>
                )}
              </header>

              <div className="flex-1 min-h-0 flex flex-col p-4 min-w-0">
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
                      onClick={() => toggleQuickPreset("alert", ["any_alert"])}
                      className={cn(
                        "flex h-[54px] min-w-0 flex-col items-start justify-center gap-0.5 bg-white px-3.5 py-2 text-left transition-colors hover:bg-stone-900/[0.025] cursor-pointer sm:px-4",
                        isQuickPresetActive("alert", ["any_alert"]) &&
                          "bg-stone-900/[0.05] hover:bg-stone-900/[0.07]",
                      )}
                    >
                      <span className="flex h-4.5 w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-500">Alertas</span>
                        {isQuickPresetActive("alert", ["any_alert"]) && (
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
                      onClick={() => toggleQuickPreset("alert", ["no_alert"])}
                      className={cn(
                        "flex h-[54px] min-w-0 flex-col items-start justify-center gap-0.5 bg-white px-3.5 py-2 text-left transition-colors hover:bg-stone-900/[0.025] cursor-pointer sm:px-4",
                        isQuickPresetActive("alert", ["no_alert"]) &&
                          "bg-emerald-500/[0.05] hover:bg-emerald-500/[0.07]",
                      )}
                    >
                      <span className="flex h-4.5 w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-500">Sem alertas</span>
                        {isQuickPresetActive("alert", ["no_alert"]) && (
                          <span className="inline-flex h-4.5 items-center rounded-[4px] bg-emerald-500/12 px-1.5 text-[10px] font-medium leading-none text-emerald-800">
                            Filtro ativo
                          </span>
                        )}
                      </span>
                      <span className="flex items-baseline gap-1.5 leading-none text-stone-900">
                        <span className="text-[13px] font-semibold tracking-[-0.01em] tabular-nums">
                          {summaryMetrics.noAlerts}
                        </span>
                        <span className="text-xs">produtos</span>
                      </span>
                    </button>
                  </div>

                  {/* Barra de pesquisa, filtros e agrupamento numa superfície independente */}
                  <CatalogFilterBar
                    allProducts={CATALOG_PRODUCTS}
                    textQuery={textQuery}
                    onChangeTextQuery={setTextQuery}
                    filters={filters}
                    matchMode={matchMode}
                    onChangeMatchMode={setMatchMode}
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
                    <div
                      onScroll={handleTableScroll}
                      onWheel={handleTableWheel}
                      className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
                    >
                      <PatternExceptionBoard
                        products={filteredProducts}
                        groupBy={groupBy}
                        selectedIds={selectedIds}
                        onToggleOne={toggleOne}
                        onToggleMany={toggleMany}
                        onSelectRange={selectRange}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
