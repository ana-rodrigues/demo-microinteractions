import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Euro,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  ListFilter,
  Plus,
  Search,
  Tag,
  X,
} from "lucide-react";
import { ProductEntry } from "@/data/catalog";
import {
  FILTER_FIELDS,
  FilterFieldId,
  FilterMatchMode,
  FilterOperator,
  FilterRule,
  GROUP_BY_OPTIONS,
  GroupByField,
  countProductsForOption,
  formatFilterRuleValues,
  getFilterFieldDef,
  getGroupByOptionDef,
  getOperatorLabel,
} from "@/data/catalog-view";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const FIELD_ICONS: Record<FilterFieldId, typeof AlertTriangle> = {
  alert: AlertTriangle,
  status: CircleDot,
  stock: Boxes,
  category: FolderOpen,
  brand: Building2,
  tags: Tag,
  image: ImageIcon,
  description: FileText,
  price: Euro,
};

interface CatalogFilterBarProps {
  allProducts: ProductEntry[];
  textQuery: string;
  onChangeTextQuery: (query: string) => void;
  filters: FilterRule[];
  matchMode: FilterMatchMode;
  onChangeMatchMode: (mode: FilterMatchMode) => void;
  onAddOrUpdateRule: (rule: FilterRule) => void;
  onRemoveRule: (ruleId: string) => void;
  onClearFilters: () => void;
  activeGroupBy: GroupByField;
  onSelectGroupBy: (field: GroupByField) => void;
  collapsed?: boolean;
}

export function CatalogFilterBar({
  allProducts,
  textQuery,
  onChangeTextQuery,
  filters,
  matchMode,
  onChangeMatchMode,
  onAddOrUpdateRule,
  onRemoveRule,
  onClearFilters,
  activeGroupBy,
  onSelectGroupBy,
  collapsed = false,
}: CatalogFilterBarProps) {
  // Controlo do menu "+ Filtrar"
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [addAlignRight, setAddAlignRight] = useState(false);
  const [selectedField, setSelectedField] = useState<FilterFieldId | null>(null);
  const [draftRuleId, setDraftRuleId] = useState<string | null>(null);
  const [draftOperator, setDraftOperator] = useState<FilterOperator>("is");
  const [searchQuery, setSearchQuery] = useState("");
  const [valueSearch, setValueSearch] = useState("");

  // Controlo de edição de um filtro já existente (clicando no valor da pill)
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editAlignRight, setEditAlignRight] = useState(false);
  const [editSearchQuery, setEditSearchQuery] = useState("");

  // Controlo do menu "Agrupar por"
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);

  const addMenuRef = useRef<HTMLDivElement>(null);
  const addSearchInputRef = useRef<HTMLInputElement>(null);
  const valueSearchInputRef = useRef<HTMLInputElement>(null);
  const editMenuRef = useRef<HTMLDivElement>(null);
  const editSearchInputRef = useRef<HTMLInputElement>(null);
  const groupMenuRef = useRef<HTMLDivElement>(null);

  // Fechar menus abertos se a barra superior colapsar ao fazer scroll
  useEffect(() => {
    if (collapsed) {
      setAddMenuOpen(false);
      setEditingRuleId(null);
      setGroupMenuOpen(false);
    }
  }, [collapsed]);

  // Fechar popovers ao clicar fora ou premir Escape
  useEffect(() => {
    if (!addMenuOpen && !editingRuleId && !groupMenuOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (addMenuOpen && addMenuRef.current && !addMenuRef.current.contains(target)) {
        setAddMenuOpen(false);
      }
      if (editingRuleId && editMenuRef.current && !editMenuRef.current.contains(target)) {
        setEditingRuleId(null);
      }
      if (groupMenuOpen && groupMenuRef.current && !groupMenuRef.current.contains(target)) {
        setGroupMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAddMenuOpen(false);
        setEditingRuleId(null);
        setGroupMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [addMenuOpen, editingRuleId, groupMenuOpen]);

  // Focar pesquisa ao abrir o menu de filtros
  useEffect(() => {
    if (addMenuOpen) {
      requestAnimationFrame(() => addSearchInputRef.current?.focus({ preventScroll: true }));
    }
  }, [addMenuOpen, selectedField]);

  useEffect(() => {
    if (editingRuleId) {
      requestAnimationFrame(() => editSearchInputRef.current?.focus({ preventScroll: true }));
    }
  }, [editingRuleId]);

  const openAddMenu = () => {
    setEditingRuleId(null);
    setGroupMenuOpen(false);
    setSelectedField(null);
    setDraftRuleId(null);
    setDraftOperator("is");
    setSearchQuery("");
    setValueSearch("");
    if (!addMenuOpen && addMenuRef.current) {
      const rect = addMenuRef.current.getBoundingClientRect();
      setAddAlignRight(rect.left + 420 > window.innerWidth && rect.right > 320);
    }
    setAddMenuOpen((prev) => !prev);
  };

  const handleSelectCriterion = (fieldId: FilterFieldId) => {
    if (selectedField === fieldId) {
      setSelectedField(null);
      setDraftRuleId(null);
      setValueSearch("");
      return;
    }
    setSelectedField(fieldId);
    setValueSearch("");
    const existing = filters.find((r) => r.field === fieldId);
    if (existing) {
      setDraftRuleId(existing.id);
      setDraftOperator(existing.operator);
    } else {
      setDraftRuleId(null);
      setDraftOperator("is");
    }
  };

  const currentRule = useMemo(() => {
    if (draftRuleId) {
      return filters.find((r) => r.id === draftRuleId) ?? null;
    }
    if (selectedField) {
      return filters.find((r) => r.field === selectedField) ?? null;
    }
    return null;
  }, [draftRuleId, selectedField, filters]);

  const handleToggleDraftValue = (fieldId: FilterFieldId, optionValue: string) => {
    const existingRule = draftRuleId
      ? filters.find((r) => r.id === draftRuleId)
      : filters.find((r) => r.field === fieldId);

    if (!existingRule) {
      const newId = `flt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setDraftRuleId(newId);
      onAddOrUpdateRule({
        id: newId,
        field: fieldId,
        operator: draftOperator,
        values: [optionValue],
      });
      return;
    }

    const exists = existingRule.values.includes(optionValue);
    const nextValues = exists
      ? existingRule.values.filter((v) => v !== optionValue)
      : [...existingRule.values, optionValue];

    if (nextValues.length === 0) {
      onRemoveRule(existingRule.id);
      setDraftRuleId(null);
    } else {
      onAddOrUpdateRule({
        ...existingRule,
        values: nextValues,
      });
    }
  };

  const handleQuickAddOption = (fieldId: FilterFieldId, optionValue: string) => {
    // Se já existir uma regra 'is' para este campo sem esse valor, ou cria uma nova pill direta
    const existingSameField = filters.find((r) => r.field === fieldId && r.operator === "is");
    if (existingSameField) {
      if (!existingSameField.values.includes(optionValue)) {
        onAddOrUpdateRule({
          ...existingSameField,
          values: [...existingSameField.values, optionValue],
        });
      }
    } else {
      const newId = `flt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddOrUpdateRule({
        id: newId,
        field: fieldId,
        operator: "is",
        values: [optionValue],
      });
    }
    setAddMenuOpen(false);
    setSearchQuery("");
  };

  const handleToggleRuleOperator = (rule: FilterRule) => {
    onAddOrUpdateRule({
      ...rule,
      operator: rule.operator === "is" ? "is_not" : "is",
    });
  };

  const handleToggleExistingRuleValue = (rule: FilterRule, optionValue: string) => {
    const exists = rule.values.includes(optionValue);
    const nextValues = exists
      ? rule.values.filter((v) => v !== optionValue)
      : [...rule.values, optionValue];

    if (nextValues.length === 0) {
      onRemoveRule(rule.id);
      setEditingRuleId(null);
    } else {
      onAddOrUpdateRule({
        ...rule,
        values: nextValues,
      });
    }
  };

  // Pesquisa global de critérios e valores no nível raiz do menu "+ Filtrar"
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchingFields = useMemo(() => {
    if (!normalizedQuery) return FILTER_FIELDS;
    return FILTER_FIELDS.filter((f) => f.label.toLowerCase().includes(normalizedQuery));
  }, [normalizedQuery]);

  const matchingDirectOptions = useMemo(() => {
    if (!normalizedQuery) return [];
    const hits: {
      fieldId: FilterFieldId;
      fieldLabel: string;
      value: string;
      label: string;
      count: number;
    }[] = [];
    for (const field of FILTER_FIELDS) {
      for (const opt of field.options) {
        const combined = `${field.label} ${opt.label}`.toLowerCase();
        if (combined.includes(normalizedQuery)) {
          hits.push({
            fieldId: field.id,
            fieldLabel: field.label,
            value: opt.value,
            label: opt.label,
            count: countProductsForOption(allProducts, field.id, opt.value),
          });
        }
      }
    }
    return hits.slice(0, 10);
  }, [allProducts, normalizedQuery]);

  const selectedFieldDef = selectedField ? getFilterFieldDef(selectedField) : null;
  const filteredFieldOptions = useMemo(() => {
    if (!selectedFieldDef) return [];
    const norm = valueSearch.trim().toLowerCase();
    if (!norm) return selectedFieldDef.options;
    return selectedFieldDef.options.filter((opt) => opt.label.toLowerCase().includes(norm));
  }, [selectedFieldDef, valueSearch]);

  const activeGroupOption = getGroupByOptionDef(activeGroupBy);
  const isGroupingActive = activeGroupBy !== "none";
  const hasAnyFilter = filters.length > 0 || textQuery.trim().length > 0;

  const handleOpenRuleEditor = (ruleId: string, anchorEl: HTMLElement) => {
    setAddMenuOpen(false);
    setGroupMenuOpen(false);
    setEditSearchQuery("");
    const rect = anchorEl.getBoundingClientRect();
    setEditAlignRight(rect.left + 288 > window.innerWidth);
    setEditingRuleId((prev) => (prev === ruleId ? null : ruleId));
  };

  return (
    <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-start sm:justify-between">
      {/* Esquerda: Pesquisa rápida + pills de filtros estilo Linear/Notion */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {/* Campo de pesquisa rápida com borda leve consistente com os restantes controlos */}
        <div className="flex h-8 w-full items-center gap-1.5 rounded-[6px] border border-zinc-200/95 bg-white pl-2 pr-2.5 shadow-2xs transition-colors hover:border-zinc-300 focus-within:border-[#5e6ad2] focus-within:ring-2 focus-within:ring-[#5e6ad2]/20 sm:h-7 sm:w-56">
          <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} />
          <input
            type="text"
            value={textQuery}
            onChange={(e) => onChangeTextQuery(e.target.value)}
            placeholder="Pesquisar produtos..."
            aria-label="Pesquisar produtos"
            className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
          {textQuery && (
            <button
              type="button"
              onClick={() => onChangeTextQuery("")}
              aria-label="Limpar pesquisa"
              className="rounded-[4px] p-0.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
            >
              <X className="h-3 w-3" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="mx-0.5 hidden sm:block h-3.5 w-px bg-zinc-200/90" />

        {filters.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeMatchMode(matchMode === "all" ? "any" : "all")}
            title="Alternar correspondência entre todos os filtros (E) ou qualquer filtro (OU)"
            className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-dashed border-zinc-300 bg-white pl-2.5 pr-2 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-400 hover:bg-zinc-50 hover:text-zinc-900 cursor-pointer"
          >
            <span>{matchMode === "all" ? "Todos" : "Qualquer"}</span>
            <ChevronDown className="h-3 w-3 text-zinc-400" strokeWidth={1.75} />
          </button>
        )}

        {/* Pills de filtros ativos (estilo Linear / Notion) */}
        {filters.map((rule) => {
          const fieldDef = getFilterFieldDef(rule.field);
          const Icon = FIELD_ICONS[rule.field];
          const isEditingThis = editingRuleId === rule.id;
          const normEditQuery = editSearchQuery.trim().toLowerCase();
          const ruleOptions = normEditQuery
            ? fieldDef.options.filter((o) => o.label.toLowerCase().includes(normEditQuery))
            : fieldDef.options;

          return (
            <div
              key={rule.id}
              ref={isEditingThis ? editMenuRef : undefined}
              className="relative inline-flex max-w-full"
            >
              <div
                className={cn(
                  "inline-flex h-7 max-w-full items-stretch overflow-hidden rounded-[6px] border bg-white text-xs transition-colors",
                  isEditingThis
                    ? "border-[#5e6ad2] ring-2 ring-[#5e6ad2]/20"
                    : "border-transparent shadow-control",
                )}
              >
                {/* Critério (clicável para editar valores da pill) */}
                <button
                  type="button"
                  onClick={(e) => handleOpenRuleEditor(rule.id, e.currentTarget)}
                  className="inline-flex items-center gap-1.5 border-r border-zinc-200/80 bg-zinc-50/75 pl-2 pr-2.5 font-medium text-zinc-700 transition-colors hover:bg-zinc-100/90 hover:text-zinc-950 cursor-pointer"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-500" strokeWidth={1.75} />
                  <span>{fieldDef.label}</span>
                </button>

                {/* Operador clicável (é / não é) */}
                <button
                  type="button"
                  onClick={() => handleToggleRuleOperator(rule)}
                  title="Clique para inverter operador (é / não é)"
                  className={cn(
                    "inline-flex items-center border-r border-zinc-200/80 px-1.5 text-[11px] transition-colors cursor-pointer",
                    rule.operator === "is_not"
                      ? "bg-amber-500/[0.08] font-medium text-amber-800 hover:bg-amber-500/[0.14]"
                      : "text-zinc-500 hover:bg-zinc-100/80 hover:text-zinc-900",
                  )}
                >
                  {getOperatorLabel(rule.operator, rule.values.length)}
                </button>

                {/* Valor(es) clicável para editar seleção */}
                <button
                  type="button"
                  onClick={(e) => handleOpenRuleEditor(rule.id, e.currentTarget)}
                  className="inline-flex max-w-[100px] items-center gap-1 px-2 font-medium text-zinc-900 transition-colors hover:bg-zinc-100/80 cursor-pointer sm:max-w-[200px]"
                >
                  <span className="truncate">{formatFilterRuleValues(rule)}</span>
                </button>

                {/* Remover filtro facilmente com 1 clique */}
                <button
                  type="button"
                  onClick={() => {
                    if (editingRuleId === rule.id) setEditingRuleId(null);
                    onRemoveRule(rule.id);
                  }}
                  aria-label={`Remover filtro ${fieldDef.label}`}
                  title="Remover filtro"
                  className="inline-flex items-center justify-center border-l border-zinc-200/80 px-1.5 text-zinc-400 transition-colors hover:bg-zinc-100/80 hover:text-zinc-700 cursor-pointer"
                >
                  <X className="h-3 w-3" strokeWidth={1.75} />
                </button>
              </div>

              {/* Popover de edição rápida de valores da pill ativa */}
              {isEditingThis && (
                <div
                  role="dialog"
                  aria-label={`Editar filtro ${fieldDef.label}`}
                  className={cn(
                    "absolute top-full mt-1.5 z-[100] w-60 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-[10px] border border-transparent bg-white shadow-popover",
                    editAlignRight ? "right-0" : "left-0",
                  )}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50/60 px-2.5 py-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                      <Icon className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.75} />
                      {fieldDef.label}
                    </span>
                    <div className="inline-flex rounded-lg border border-zinc-200/90 bg-white p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onAddOrUpdateRule({ ...rule, operator: "is" })}
                        className={cn(
                          "rounded-[5px] px-1.5 py-0.5 transition-colors cursor-pointer",
                          rule.operator === "is"
                            ? "bg-zinc-900 font-medium text-zinc-50"
                            : "text-zinc-500 hover:text-zinc-900",
                        )}
                      >
                        é
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddOrUpdateRule({ ...rule, operator: "is_not" })}
                        className={cn(
                          "rounded-[5px] px-1.5 py-0.5 transition-colors cursor-pointer",
                          rule.operator === "is_not"
                            ? "bg-zinc-900 font-medium text-zinc-50"
                            : "text-zinc-500 hover:text-zinc-900",
                        )}
                      >
                        não é
                      </button>
                    </div>
                  </div>

                  {fieldDef.options.length > 4 && (
                    <div className="flex items-center gap-2 border-b border-zinc-100 px-2.5 py-1.5">
                      <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} />
                      <input
                        ref={editSearchInputRef}
                        type="text"
                        value={editSearchQuery}
                        onChange={(e) => setEditSearchQuery(e.target.value)}
                        placeholder={`Procurar em ${fieldDef.label.toLowerCase()}...`}
                        className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="max-h-60 overflow-y-auto overscroll-contain p-1">
                    {ruleOptions.map((opt) => {
                      const checked = rule.values.includes(opt.value);
                      const count = countProductsForOption(allProducts, rule.field, opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleToggleExistingRuleValue(rule, opt.value)}
                          className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs text-zinc-800 transition-colors hover:bg-zinc-900/[0.045] cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={cn(
                                "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                                checked
                                  ? "border-[#5e6ad2] bg-[#5e6ad2] text-white"
                                  : "border-zinc-300/90 bg-white",
                              )}
                            >
                              {checked && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                            </span>
                            <span className="truncate">{opt.label}</span>
                          </span>
                          <span className="text-[11px] tabular-nums text-zinc-400">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Botão "+ Filtrar" + menu em dois passos estilo Linear/Notion */}
        <div ref={addMenuRef} className="relative inline-flex">
          <Button
            variant={filters.length === 0 ? "outline" : "ghost"}
            size="xs"
            aria-haspopup="dialog"
            aria-expanded={addMenuOpen}
            onClick={openAddMenu}
            className={cn(
              "h-7 gap-1.5 pl-2 pr-2.5 text-xs",
              filters.length === 0
                ? "bg-white text-zinc-700 shadow-control hover:bg-zinc-50 hover:text-zinc-950"
                : "border border-dashed border-zinc-300 bg-white/70 text-zinc-600 shadow-none hover:border-zinc-400 hover:bg-white hover:text-zinc-900",
              addMenuOpen &&
                "border-solid border-[#5e6ad2] bg-white text-zinc-950 shadow-none ring-2 ring-[#5e6ad2]/20",
            )}
          >
            {filters.length === 0 ? (
              <>
                <ListFilter className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.75} />
                <span>Filtrar</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Filtro</span>
              </>
            )}
          </Button>

          {addMenuOpen && (
            <div
              role="dialog"
              aria-label="Filtrar produtos"
              className={cn(
                "absolute top-full mt-1.5 z-[100] flex max-w-[calc(100vw-1.5rem)] flex-row divide-x divide-zinc-100 overflow-hidden rounded-[10px] border border-transparent bg-white shadow-popover",
                addAlignRight ? "right-0" : "left-0",
              )}
            >
              {/* Coluna 1: Lista estreita de critérios que permanece sempre aberta */}
              <div className="flex w-44 shrink-0 flex-col bg-white sm:w-48">
                <div className="flex items-center gap-2 border-b border-zinc-100 px-2.5 py-1.5">
                  <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} />
                  <input
                    ref={addSearchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (matchingDirectOptions.length > 0 && matchingFields.length === 0) {
                          const first = matchingDirectOptions[0];
                          handleQuickAddOption(first.fieldId, first.value);
                        } else if (matchingFields.length > 0) {
                          handleSelectCriterion(matchingFields[0].id);
                        } else if (matchingDirectOptions.length > 0) {
                          const first = matchingDirectOptions[0];
                          handleQuickAddOption(first.fieldId, first.value);
                        }
                      }
                    }}
                    placeholder="Filtrar por..."
                    className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="rounded-[4px] p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
                      aria-label="Limpar pesquisa"
                    >
                      <X className="h-3 w-3" strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto overscroll-contain p-1 space-y-0.5">
                  {matchingFields.length > 0 && (
                    <div>
                      {matchingFields.map((field) => {
                        const Icon = FIELD_ICONS[field.id];
                        const isSelected = selectedField === field.id;
                        const activeCount = filters.filter((f) => f.field === field.id).length;
                        return (
                          <button
                            key={field.id}
                            type="button"
                            onClick={() => handleSelectCriterion(field.id)}
                            className={cn(
                              "flex w-full items-center justify-between gap-1.5 rounded-[6px] pl-2 pr-1.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                              isSelected
                                ? "bg-zinc-900/[0.06] font-medium text-zinc-950"
                                : "text-zinc-700 hover:bg-zinc-900/[0.04] hover:text-zinc-950",
                            )}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Icon
                                strokeWidth={isSelected ? 1.75 : 1.5}
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  isSelected ? "text-zinc-900" : "text-zinc-500",
                                )}
                              />
                              <span className="truncate">{field.label}</span>
                            </span>
                            <span className="flex items-center gap-1 text-zinc-400 shrink-0">
                              {activeCount > 0 && (
                                <span className="rounded-[4px] bg-[#5e6ad2]/12 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[#4954b5]">
                                  {activeCount}
                                </span>
                              )}
                              <ChevronRight
                                strokeWidth={1.5}
                                className={cn(
                                  "h-3.5 w-3.5 rtl:rotate-180",
                                  isSelected ? "text-zinc-700" : "text-zinc-400",
                                )}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Valores diretos pesquisados */}
                  {matchingDirectOptions.length > 0 && (
                    <div
                      className={cn(
                        matchingFields.length > 0 && "mt-1 border-t border-zinc-100 pt-1",
                      )}
                    >
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Valores correspondentes
                      </div>
                      {matchingDirectOptions.map((hit) => {
                        const Icon = FIELD_ICONS[hit.fieldId];
                        return (
                          <button
                            key={`${hit.fieldId}-${hit.value}`}
                            type="button"
                            onClick={() => handleQuickAddOption(hit.fieldId, hit.value)}
                            className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-900/[0.045] cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <Icon
                                className="h-3.5 w-3.5 shrink-0 text-zinc-400"
                                strokeWidth={1.5}
                              />
                              <span className="text-zinc-500 shrink-0">{hit.fieldLabel}:</span>
                              <span className="font-medium text-zinc-900 truncate">
                                {hit.label}
                              </span>
                            </span>
                            <span className="text-[11px] tabular-nums text-zinc-400">
                              {hit.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {matchingFields.length === 0 && matchingDirectOptions.length === 0 && (
                    <div className="px-3 py-6 text-center text-xs text-zinc-400">
                      Nenhum critério ou valor encontrado.
                    </div>
                  )}
                </div>
              </div>

              {/* Coluna 2: Segundo painel lateral aberto sem alterar o estado da coluna 1 */}
              {selectedFieldDef && (
                <div className="flex w-48 shrink-0 flex-col bg-white sm:w-56">
                  {selectedFieldDef.options.length > 4 && (
                    <div className="flex items-center gap-2 border-b border-zinc-100 bg-white px-2.5 py-1.5">
                      <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} />
                      <input
                        ref={valueSearchInputRef}
                        type="text"
                        value={valueSearch}
                        onChange={(e) => setValueSearch(e.target.value)}
                        placeholder={`Procurar em ${selectedFieldDef.label.toLowerCase()}...`}
                        className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                      />
                      {valueSearch && (
                        <button
                          type="button"
                          onClick={() => setValueSearch("")}
                          className="rounded-[4px] p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
                          aria-label="Limpar pesquisa"
                        >
                          <X className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="max-h-72 flex-1 overflow-y-auto overscroll-contain bg-white p-1 space-y-0.5">
                    {filteredFieldOptions.length > 0 ? (
                      filteredFieldOptions.map((opt) => {
                        const checked = currentRule?.values.includes(opt.value) ?? false;
                        const count = countProductsForOption(
                          allProducts,
                          selectedFieldDef.id,
                          opt.value,
                        );

                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleToggleDraftValue(selectedFieldDef.id, opt.value)}
                            className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs text-zinc-800 transition-colors hover:bg-zinc-900/[0.045] cursor-pointer"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                                  checked
                                    ? "border-[#5e6ad2] bg-[#5e6ad2] text-white"
                                    : "border-zinc-300/90 bg-white",
                                )}
                              >
                                {checked && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                              </span>
                              <span className="truncate">{opt.label}</span>
                            </span>
                            <span className="text-[11px] tabular-nums text-zinc-400">{count}</span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="px-3 py-4 text-center text-xs text-zinc-400">
                        Nenhum valor correspondente.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Limpar todos os filtros de uma vez */}
        {hasAnyFilter && (
          <button
            type="button"
            onClick={onClearFilters}
            className="ml-0.5 inline-flex h-7 items-center rounded-[6px] px-2 text-xs text-zinc-500 transition-colors hover:bg-zinc-900/[0.05] hover:text-zinc-900 cursor-pointer"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {/* Direita: Alterar agrupamento por critério */}
      <div ref={groupMenuRef} className="relative flex w-full shrink-0 items-center sm:w-auto">
        <div
          className={cn(
            "inline-flex h-8 w-full items-stretch overflow-hidden rounded-[6px] border text-xs transition-colors sm:h-7 sm:w-auto",
            isGroupingActive
              ? "border-[#5e6ad2]/35 bg-[#5e6ad2]/[0.08] text-[#3a45a8]"
              : groupMenuOpen
                ? "border-[#5e6ad2] bg-white text-zinc-950 ring-2 ring-[#5e6ad2]/20"
                : "border-transparent bg-white text-zinc-700 shadow-control hover:bg-zinc-50 hover:text-zinc-950",
          )}
        >
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={groupMenuOpen}
            onClick={() => {
              setAddMenuOpen(false);
              setEditingRuleId(null);
              setGroupMenuOpen((prev) => !prev);
            }}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 pl-2 pr-2 transition-colors cursor-pointer sm:flex-none",
              isGroupingActive ? "hover:bg-[#5e6ad2]/[0.13]" : "hover:bg-zinc-900/[0.03]",
            )}
          >
            <Layers
              strokeWidth={1.75}
              className={cn(
                "h-3.5 w-3.5",
                isGroupingActive
                  ? "text-[#5e6ad2]"
                  : groupMenuOpen
                    ? "text-zinc-700"
                    : "text-zinc-500",
              )}
            />
            <span>
              Agrupar: <strong className="font-medium">{activeGroupOption.shortLabel}</strong>
            </span>
            <ChevronDown
              strokeWidth={1.75}
              className={cn(
                "h-3 w-3 transition-transform duration-150",
                isGroupingActive ? "text-[#5e6ad2]/80" : "text-zinc-400",
                groupMenuOpen && "rotate-180",
              )}
            />
          </button>

          {isGroupingActive && (
            <button
              type="button"
              onClick={() => {
                onSelectGroupBy("none");
                setGroupMenuOpen(false);
              }}
              aria-label="Remover agrupamento"
              title="Voltar a sem agrupamento"
              className="inline-flex items-center justify-center border-l border-[#5e6ad2]/25 px-1.5 text-[#5e6ad2] transition-colors hover:bg-[#5e6ad2]/[0.15] hover:text-[#2e3894] cursor-pointer"
            >
              <X className="h-3 w-3" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {groupMenuOpen && (
          <div
            role="menu"
            aria-label="Opções de agrupamento"
            className="absolute right-0 top-full mt-1.5 z-[100] w-full min-w-48 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-[10px] border border-transparent bg-white p-1 shadow-popover sm:w-52"
          >
            <div className="space-y-0.5">
              {GROUP_BY_OPTIONS.map((option) => {
                const isSelected = option.id === activeGroupBy;
                const isDefault = option.id === "none";
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={() => {
                      onSelectGroupBy(option.id);
                      setGroupMenuOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs transition-colors cursor-pointer",
                      isSelected
                        ? "bg-zinc-900/[0.055] font-medium text-zinc-950"
                        : "text-zinc-700 hover:bg-zinc-900/[0.04] hover:text-zinc-950",
                    )}
                  >
                    <span className="flex items-center gap-1.5 flex-1 min-w-0">
                      <span className="truncate">{option.label}</span>
                      {isDefault && (
                        <span className="rounded-[4px] bg-zinc-900/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 shrink-0">
                          Padrão
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#5e6ad2]" strokeWidth={2} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
