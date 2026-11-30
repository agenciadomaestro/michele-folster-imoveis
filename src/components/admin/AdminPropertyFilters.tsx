import React from "react";
import { Sliders, X } from "lucide-react";

export interface AdminPropertyFiltersProps {
  statusFilter: string;
  setStatusFilter: (val: string) => void;
  purposeFilter: string;
  setPurposeFilter: (val: string) => void;
  typeFilter: string;
  setTypeFilter: (val: string) => void;
  neighborhoodFilter: string;
  setNeighborhoodFilter: (val: string) => void;
  bedroomsFilter: string;
  setBedroomsFilter: (val: string) => void;
  bathroomsFilter: string;
  setBathroomsFilter: (val: string) => void;
  parkingFilter: string;
  setParkingFilter: (val: string) => void;
  minPrice: number | "";
  setMinPrice: (val: number | "") => void;
  maxPrice: number | "";
  setMaxPrice: (val: number | "") => void;
  minArea: number | "";
  setMinArea: (val: number | "") => void;
  maxArea: number | "";
  setMaxArea: (val: number | "") => void;
  pageSize: number | "all";
  setPageSize: (val: number | "all") => void;
  availableTypes: string[];
  availableNeighborhoods: string[];
  hasActiveFilters: boolean;
  clearAllFilters: () => void;
  resultsCounterText: string;
}

export function AdminPropertyFilters({
  statusFilter,
  setStatusFilter,
  purposeFilter,
  setPurposeFilter,
  typeFilter,
  setTypeFilter,
  neighborhoodFilter,
  setNeighborhoodFilter,
  bedroomsFilter,
  setBedroomsFilter,
  bathroomsFilter,
  setBathroomsFilter,
  parkingFilter,
  setParkingFilter,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  minArea,
  setMinArea,
  maxArea,
  setMaxArea,
  pageSize,
  setPageSize,
  availableTypes,
  availableNeighborhoods,
  hasActiveFilters,
  clearAllFilters,
  resultsCounterText,
}: AdminPropertyFiltersProps) {
  const handleNumericChange =
    (setter: (val: number | "") => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value.replace(/\D/g, "");
      setter(raw ? Number(raw) : "");
    };

  return (
    <div className="mb-6 rounded-2xl border border-border/80 bg-secondary/15 p-4 sm:p-5 shadow-2xs space-y-4 w-full box-border">
      {/* Top Header da Barra de Segmentação */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border/50">
        <div className="flex items-center gap-2">
          <div className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
            <Sliders className="size-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Segmentação
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                • {resultsCounterText}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Seletor de Quantidade por Página */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-medium whitespace-nowrap">Exibir:</span>
            <select
              value={pageSize}
              onChange={(e) =>
                setPageSize(e.target.value === "all" ? "all" : Number(e.target.value))
              }
              className="field h-7 px-2 text-xs font-semibold bg-background min-w-[100px]"
              aria-label="Quantidade de imóveis por página"
            >
              <option value={10}>10 por pág.</option>
              <option value={50}>50 por pág.</option>
              <option value={100}>100 por pág.</option>
              <option value="all">Lista completa</option>
            </select>
          </div>

          {/* Botão Limpar Filtros */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
              title="Limpar todos os filtros aplicados"
            >
              <X className="size-3.5" />
              <span>Limpar filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid de Filtros Organizado */}
      <div className="space-y-3">
        {/* Linha 1: Status, Finalidade, Tipo e Bairro / Condomínio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Status de Publicação */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="field h-8 text-xs font-medium w-full bg-background"
            >
              <option value="todos">Todos os status</option>
              <option value="publicado">Publicados</option>
              <option value="rascunho">Não publicados / Rascunho</option>
              <option value="destaque">Destaque</option>
            </select>
          </div>

          {/* Finalidade */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Finalidade
            </label>
            <select
              value={purposeFilter}
              onChange={(e) => setPurposeFilter(e.target.value)}
              className="field h-8 text-xs font-medium w-full bg-background"
            >
              <option value="todos">Todas finalidades</option>
              <option value="venda">Comprar (Venda)</option>
              <option value="locacao">Alugar (Locação)</option>
              <option value="ambos">Comprar e/ou Alugar</option>
            </select>
          </div>

          {/* Tipo de Imóvel */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Tipo de Imóvel
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="field h-8 text-xs font-medium w-full bg-background"
            >
              <option value="todos">Todos os tipos cadastrados</option>
              {availableTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {/* Bairro / Condomínio */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Bairro / Condomínio
            </label>
            <select
              value={neighborhoodFilter}
              onChange={(e) => setNeighborhoodFilter(e.target.value)}
              className="field h-8 text-xs font-medium w-full bg-background"
            >
              <option value="todos">Todos os bairros / condomínios</option>
              {availableNeighborhoods.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Linha 2: Características (Quartos, Banheiros, Vagas) e Intervalos (Preço e Área) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {/* Quartos */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Quartos
            </label>
            <select
              value={bedroomsFilter}
              onChange={(e) => setBedroomsFilter(e.target.value)}
              className="field h-8 text-xs font-medium w-full bg-background"
            >
              <option value="todos">Qualquer</option>
              <option value="1">1+ quartos</option>
              <option value="2">2+ quartos</option>
              <option value="3">3+ quartos</option>
              <option value="4">4+ quartos</option>
            </select>
          </div>

          {/* Banheiros */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Banheiros
            </label>
            <select
              value={bathroomsFilter}
              onChange={(e) => setBathroomsFilter(e.target.value)}
              className="field h-8 text-xs font-medium w-full bg-background"
            >
              <option value="todos">Qualquer</option>
              <option value="1">1+ banheiros</option>
              <option value="2">2+ banheiros</option>
              <option value="3">3+ banheiros</option>
              <option value="4">4+ banheiros</option>
            </select>
          </div>

          {/* Vagas */}
          <div className="col-span-2 sm:col-span-1">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Vagas
            </label>
            <select
              value={parkingFilter}
              onChange={(e) => setParkingFilter(e.target.value)}
              className="field h-8 text-xs font-medium w-full bg-background"
            >
              <option value="todos">Qualquer</option>
              <option value="1">1+ vagas</option>
              <option value="2">2+ vagas</option>
              <option value="3">3+ vagas</option>
              <option value="4">4+ vagas</option>
            </select>
          </div>

          {/* Faixa de Preço (R$) */}
          <div className="col-span-2 sm:col-span-2 lg:col-span-1">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Preço (R$)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-semibold pointer-events-none">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Mín."
                  value={minPrice !== "" ? Number(minPrice).toLocaleString("pt-BR") : ""}
                  onChange={handleNumericChange(setMinPrice)}
                  className="field h-8 pl-6 pr-1.5 text-xs font-medium w-full bg-background"
                />
              </div>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-semibold pointer-events-none">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Máx."
                  value={maxPrice !== "" ? Number(maxPrice).toLocaleString("pt-BR") : ""}
                  onChange={handleNumericChange(setMaxPrice)}
                  className="field h-8 pl-6 pr-1.5 text-xs font-medium w-full bg-background"
                />
              </div>
            </div>
          </div>

          {/* Área (m²) */}
          <div className="col-span-2 sm:col-span-1 lg:col-span-1">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
              Área (m²)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Mín."
                  value={minArea !== "" ? Number(minArea).toLocaleString("pt-BR") : ""}
                  onChange={handleNumericChange(setMinArea)}
                  className="field h-8 pl-2 pr-6 text-xs font-medium w-full bg-background"
                />
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-semibold pointer-events-none">
                  m²
                </span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Máx."
                  value={maxArea !== "" ? Number(maxArea).toLocaleString("pt-BR") : ""}
                  onChange={handleNumericChange(setMaxArea)}
                  className="field h-8 pl-2 pr-6 text-xs font-medium w-full bg-background"
                />
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-semibold pointer-events-none">
                  m²
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
