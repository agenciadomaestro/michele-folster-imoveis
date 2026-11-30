import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  Building2,
  Users,
  LogOut,
  ExternalLink,
  PlusCircle,
  Eye,
  MapPin,
  Edit,
  ShieldCheck,
  Trash2,
  Search,
  X,
  Menu,
  Kanban,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Sliders,
  Shield,
  UserCheck,
  Star,
  TrendingUp,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/site/SiteLayout";
import { toast } from "sonner";
import {
  normalizeProperty,
  priceLabel,
  resolvePhotoUrl,
  PROPERTY_TYPES,
  type Property,
} from "@/lib/realty";
import { getCurrentUserProfile, fetchBrokers } from "@/lib/brokers";
import { fetchMessages } from "@/lib/messages";
import { fetchLeads } from "@/lib/leads";
import { BrokerManagementModal } from "@/components/admin/BrokerManagementModal";
import { AdminPropertyFilters } from "@/components/admin/AdminPropertyFilters";
import { useIsMobile } from "@/hooks/use-mobile";
import { getPaginationWindow } from "@/lib/pagination";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      {
        name: "description",
        content: "Painel Administrativo — Michele Folster Imóveis — Área da equipe autorizada.",
      },
      { property: "og:title", content: "Painel Administrativo — Michele Folster Imóveis" },
      {
        property: "og:description",
        content: "Painel Administrativo — Michele Folster Imóveis — Área da equipe autorizada.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Painel Administrativo — Michele Folster Imóveis" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboard,
});

function AdminDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [searchCode, setSearchCode] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [purposeFilter, setPurposeFilter] = useState("todos");
  const [typeFilter, setTypeFilter] = useState("todos");
  const [neighborhoodFilter, setNeighborhoodFilter] = useState("todos");
  const [bedroomsFilter, setBedroomsFilter] = useState("todos");
  const [bathroomsFilter, setBathroomsFilter] = useState("todos");
  const [parkingFilter, setParkingFilter] = useState("todos");
  const [minPrice, setMinPrice] = useState<number | "">("");
  const [maxPrice, setMaxPrice] = useState<number | "">("");
  const [minArea, setMinArea] = useState<number | "">("");
  const [maxArea, setMaxArea] = useState<number | "">("");

  // Paginação e controle de quantidade por página
  const isMobile = useIsMobile();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const propertiesSectionRef = useRef<HTMLDivElement>(null);

  const [isBrokersModalOpen, setIsBrokersModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 1. Perfil do Usuário Autenticado e Permissões Granulares (RBAC)
  const { data: userProfile } = useQuery({
    queryKey: ["admin", "current-user-profile"],
    queryFn: getCurrentUserProfile,
  });

  // 2. Query de Corretores da Imobiliária (persistidos no Supabase profiles)
  const { data: brokers = [] } = useQuery({
    queryKey: ["admin", "brokers-list"],
    queryFn: async () => fetchBrokers(false),
  });

  // 3. Query de Mensagens & Contatos Recentes do Supabase
  const { data: messages = [] } = useQuery({
    queryKey: ["admin", "messages-leads-list"],
    queryFn: fetchMessages,
  });

  // 4. Query de Leads do CRM Kanban (persistidos no Supabase leads)
  const { data: leads = [] } = useQuery({
    queryKey: ["admin", "crm-leads-list"],
    queryFn: fetchLeads,
  });

  // 5. Query de Imóveis com Suporte a Permissão Granular (pode_ver_ofertas_gerais)
  const { data: rawProperties = [], isLoading: loadingProps } = useQuery({
    queryKey: ["admin", "properties-list"],
    queryFn: async () => {
      let supabaseItems: Property[] = [];
      try {
        const { data, error } = await supabase
          .from("properties")
          .select("*, property_photos(url, position)")
          .order("created_at", { ascending: false });
        if (!error && data) supabaseItems = data.map(normalizeProperty);
      } catch (err) {
        console.warn("Aviso ao buscar lista de imóveis:", err);
      }
      return supabaseItems;
    },
  });

  // Query auxiliar de nomes de proprietários para pesquisa no painel administrativo
  const { data: propertyOwnersList = [] } = useQuery({
    queryKey: ["admin", "property-owners-names"],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("property_owners")
          .select("property_id, name");
        if (!error && data) return data;
      } catch {
        // Silencioso se não autorizado
      }
      return [];
    },
  });

  const propertyOwnerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const po of propertyOwnersList) {
      if (po.property_id && po.name) {
        map.set(po.property_id, po.name);
      }
    }
    return map;
  }, [propertyOwnersList]);

  const getOwnerName = (item: Property): string => {
    if ((item as any).owner_name) return (item as any).owner_name;
    const mapped = propertyOwnerMap.get(item.id);
    if (mapped) return mapped;
    const joined = (item as any).property_owners;
    if (joined) {
      if (Array.isArray(joined) && joined[0]?.name) return joined[0].name;
      if (typeof joined === "object" && joined.name) return joined.name;
    }
    return "";
  };

  const normalizeSearchText = (val: string | null | undefined): string => {
    if (!val) return "";
    return val
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  };

  // Filtragem de Imóveis conforme regras de acesso do Corretor
  const visibleProperties = rawProperties.filter((item) => {
    if (userProfile?.isAdmin) return true;
    if (userProfile?.isBroker && !userProfile.permissions.pode_ver_ofertas_gerais) {
      // Vê apenas se atribuído ao corretor ou sem corretor específico
      return item.broker_id === userProfile.id;
    }
    return userProfile?.permissions.pode_ver_ofertas_gerais === true;
  });

  const isUuid = (val: string | null | undefined): boolean => {
    if (!val || typeof val !== "string") return false;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
  };

  // Alternar Destaque no Supabase com sincronização imediata
  const handleToggleFeatured = async (property: Property) => {
    if (!isUuid(property.id)) {
      toast.error("Identificador de imóvel inválido (não é um UUID).");
      return;
    }
    const nextFeatured = !property.featured;
    try {
      const { error } = await supabase
        .from("properties")
        .update({ featured: nextFeatured, updated_at: new Date().toISOString() })
        .eq("id", property.id)
        .select("id")
        .single();

      if (error) {
        console.error("Erro ao atualizar destaque no Supabase:", error.message);
        toast.error(`Falha ao alterar destaque: ${error.message}`);
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["properties"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "properties-list"] }),
        queryClient.invalidateQueries({ queryKey: ["featured"] }),
        queryClient.invalidateQueries({ queryKey: ["search"] }),
      ]);
      toast.success(nextFeatured ? "Imóvel marcado como Destaque!" : "Destaque removido.");
    } catch (caught) {
      const err = caught as Error;
      console.error("Erro inesperado ao salvar destaque no Supabase:", err);
      toast.error(`Falha inesperada ao alterar destaque: ${err?.message || err}`);
    }
  };

  // Alternar Status no Supabase (publicado / rascunho)
  const handleToggleStatus = async (property: Property) => {
    if (!isUuid(property.id)) {
      toast.error("Identificador de imóvel inválido (não é um UUID).");
      return;
    }
    const isPub = property.status === "publicado" || property.status === "published";
    const nextStatus = isPub ? "draft" : "published";
    try {
      const { error } = await supabase
        .from("properties")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", property.id)
        .select("id")
        .single();

      if (error) {
        console.error("Erro ao atualizar status no Supabase:", error.message);
        toast.error(`Falha ao alterar status: ${error.message}`);
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["properties"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "properties-list"] }),
        queryClient.invalidateQueries({ queryKey: ["featured"] }),
        queryClient.invalidateQueries({ queryKey: ["search"] }),
        queryClient.invalidateQueries({ queryKey: ["locations"] }),
      ]);
      toast.success(`Status alterado para "${nextStatus}".`);
    } catch (caught) {
      const err = caught as Error;
      console.error("Erro inesperado ao salvar status no Supabase:", err);
      toast.error(`Falha inesperada ao alterar status: ${err?.message || err}`);
    }
  };

  // Excluir Imóvel diretamente no Supabase DB e Storage
  const handleDeleteProperty = async (id: string, propTitle: string) => {
    if (!confirm(`Deseja realmente excluir o imóvel "${propTitle}"?`)) return;

    if (!isUuid(id)) {
      toast.error("Identificador inválido");
      return;
    }

    try {
      const { data: photoFiles, error: fileListError } = await supabase
        .from("property_photos")
        .select("storage_path")
        .eq("property_id", id);
      if (fileListError) throw new Error(fileListError.message);
      const paths = (photoFiles ?? []).flatMap((photo) =>
        photo.storage_path ? [photo.storage_path] : [],
      );
      if (paths.length) {
        const { error: storageError } = await supabase.storage
          .from("property-images")
          .remove(paths);
        if (storageError) throw new Error(storageError.message);
      }
      // Deleta primeiro as fotos vinculadas para evitar conflitos de chave estrangeira
      const { error: photosError } = await supabase
        .from("property_photos")
        .delete()
        .eq("property_id", id);
      if (photosError) throw new Error(photosError.message);

      const { error } = await supabase
        .from("properties")
        .delete()
        .eq("id", id)
        .select("id")
        .single();
      if (error) {
        console.error("Erro ao excluir imóvel no Supabase:", error.message);
        toast.error(`Falha ao excluir imóvel: ${error.message}`);
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["properties"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "properties-list"] }),
        queryClient.invalidateQueries({ queryKey: ["featured"] }),
        queryClient.invalidateQueries({ queryKey: ["search"] }),
        queryClient.invalidateQueries({ queryKey: ["locations"] }),
      ]);
      toast.success("Imóvel removido com sucesso.");
    } catch (caught) {
      const err = caught as Error;
      console.error("Erro inesperado ao excluir imóvel no Supabase:", err);
      toast.error(`Falha inesperada ao excluir imóvel: ${err?.message || err}`);
    }
  };

  const availableTypes = useMemo(() => {
    const set = new Set<string>(PROPERTY_TYPES);
    for (const p of visibleProperties) {
      const t = p.type || p.property_type;
      if (t && t.trim()) set.add(t.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [visibleProperties]);

  const availableNeighborhoods = useMemo(() => {
    const set = new Set<string>();
    for (const p of visibleProperties) {
      if (p.neighborhood && p.neighborhood.trim()) {
        set.add(p.neighborhood.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [visibleProperties]);

  const hasActiveFilters = Boolean(
    searchCode.trim().length > 0 ||
    statusFilter !== "todos" ||
    purposeFilter !== "todos" ||
    typeFilter !== "todos" ||
    neighborhoodFilter !== "todos" ||
    bedroomsFilter !== "todos" ||
    bathroomsFilter !== "todos" ||
    parkingFilter !== "todos" ||
    minPrice !== "" ||
    maxPrice !== "" ||
    minArea !== "" ||
    maxArea !== ""
  );

  const clearAllFilters = () => {
    setSearchCode("");
    setStatusFilter("todos");
    setPurposeFilter("todos");
    setTypeFilter("todos");
    setNeighborhoodFilter("todos");
    setBedroomsFilter("todos");
    setBathroomsFilter("todos");
    setParkingFilter("todos");
    setMinPrice("");
    setMaxPrice("");
    setMinArea("");
    setMaxArea("");
    setCurrentPage(1);
  };

  // Resetar para a página 1 sempre que qualquer filtro ou o tamanho de página mudar
  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchCode,
    statusFilter,
    purposeFilter,
    typeFilter,
    neighborhoodFilter,
    bedroomsFilter,
    bathroomsFilter,
    parkingFilter,
    minPrice,
    maxPrice,
    minArea,
    maxArea,
    pageSize,
  ]);

  const cleanSearchTerm = normalizeSearchText(searchCode);

  const filteredProperties = useMemo(() => {
    return visibleProperties.filter((item) => {
      // 1. Busca por código, proprietário ou título
      if (cleanSearchTerm) {
        const codeMatch = normalizeSearchText(item.code).includes(cleanSearchTerm);
        const ownerName = getOwnerName(item);
        const ownerMatch = normalizeSearchText(ownerName).includes(cleanSearchTerm);
        const titleMatch = normalizeSearchText(item.title).includes(cleanSearchTerm);
        if (!codeMatch && !ownerMatch && !titleMatch) return false;
      }

      // 2. Status de publicação
      if (statusFilter !== "todos") {
        const isPub = item.status === "publicado" || item.status === "published";
        if (statusFilter === "publicado" && !isPub) return false;
        if (statusFilter === "rascunho" && isPub) return false;
        if (statusFilter === "destaque" && !item.featured) return false;
      }

      // 3. Finalidade
      if (purposeFilter !== "todos") {
        if (purposeFilter === "venda" && item.purpose !== "venda" && item.purpose !== "ambos") return false;
        if (purposeFilter === "locacao" && item.purpose !== "locacao" && item.purpose !== "ambos") return false;
        if (purposeFilter === "ambos" && item.purpose !== "ambos") return false;
      }

      // 4. Tipo de imóvel
      if (typeFilter !== "todos") {
        const t = (item.type || item.property_type || "").trim().toLowerCase();
        if (t !== typeFilter.trim().toLowerCase()) return false;
      }

      // 5. Bairro / Condomínio
      if (neighborhoodFilter !== "todos") {
        const n = (item.neighborhood || "").trim().toLowerCase();
        if (n !== neighborhoodFilter.trim().toLowerCase()) return false;
      }

      // 6. Quartos (1+, 2+, 3+, 4+)
      if (bedroomsFilter !== "todos") {
        const minBeds = Number(bedroomsFilter);
        const itemBeds = Number(item.bedrooms ?? 0);
        if (itemBeds < minBeds) return false;
      }

      // 7. Banheiros (1+, 2+, 3+, 4+)
      if (bathroomsFilter !== "todos") {
        const minBaths = Number(bathroomsFilter);
        const itemBaths = Number(item.bathrooms ?? 0);
        if (itemBaths < minBaths) return false;
      }

      // 8. Vagas (1+, 2+, 3+, 4+)
      if (parkingFilter !== "todos") {
        const minParking = Number(parkingFilter);
        const itemParking = Number(item.parking ?? item.parking_spaces ?? (item as any).garage ?? 0);
        if (itemParking < minParking) return false;
      }

      // 9. Preço Mínimo e Máximo
      if (minPrice !== "" || maxPrice !== "") {
        const price = item.sale_price ?? item.price ?? item.rent_price ?? 0;
        if (minPrice !== "" && price < Number(minPrice)) return false;
        if (maxPrice !== "" && price > Number(maxPrice)) return false;
      }

      // 10. Área Mínima e Máxima
      if (minArea !== "" || maxArea !== "") {
        const area =
          item.area_useful ??
          item.useful_area ??
          item.area_built ??
          item.built_area ??
          item.area_land ??
          item.total_area ??
          0;
        if (minArea !== "" && area < Number(minArea)) return false;
        if (maxArea !== "" && area > Number(maxArea)) return false;
      }

      return true;
    });
  }, [
    visibleProperties,
    cleanSearchTerm,
    statusFilter,
    purposeFilter,
    typeFilter,
    neighborhoodFilter,
    bedroomsFilter,
    bathroomsFilter,
    parkingFilter,
    minPrice,
    maxPrice,
    minArea,
    maxArea,
    propertyOwnerMap,
  ]);

  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredProperties.length / (pageSize as number)));

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const paginatedProperties = useMemo(() => {
    if (pageSize === "all") return filteredProperties;
    const startIndex = (currentPage - 1) * pageSize;
    return filteredProperties.slice(startIndex, startIndex + pageSize);
  }, [filteredProperties, currentPage, pageSize]);

  const { visiblePages } = getPaginationWindow(currentPage, totalPages, isMobile);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    if (propertiesSectionRef.current) {
      const yOffset = -90;
      const y =
        propertiesSectionRef.current.getBoundingClientRect().top +
        window.pageYOffset +
        yOffset;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const resultsCounterText = useMemo(() => {
    const totalFiltered = filteredProperties.length;
    const totalVisible = visibleProperties.length;

    if (totalFiltered === 0) return "Nenhum imóvel encontrado";

    if (pageSize === "all") {
      if (hasActiveFilters) {
        return `Exibindo todos os ${totalFiltered} de ${totalVisible} imóveis filtrados`;
      }
      return `Exibindo todos os ${totalFiltered} imóveis cadastrados`;
    }

    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(currentPage * pageSize, totalFiltered);
    const displayedCount = end - start + 1;

    if (hasActiveFilters) {
      return `Exibindo ${displayedCount} de ${totalFiltered} imóveis filtrados`;
    }
    return `Exibindo ${displayedCount} de ${totalVisible} imóveis cadastrados`;
  }, [filteredProperties.length, visibleProperties.length, pageSize, currentPage, hasActiveFilters]);

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Sessão encerrada com sucesso.");
    router.navigate({ to: "/auth" });
  };

  // Permissão de cadastro de imóvel
  const canCreateProperty = userProfile?.isAdmin || userProfile?.permissions.pode_cadastrar_imovel;

  return (
    <div className="min-h-screen bg-background">
      {/* Header com Identificação Dinâmica de Acesso */}
      <header className="border-b bg-surface px-4 sm:px-6 py-4 sticky top-0 z-30">
        <div className="container-page flex items-center justify-between">
          <Logo isAdmin />

          {/* Menu Desktop */}
          <div className="hidden md:flex items-center gap-4">
            {/* Informações do Usuário Dinâmico */}
            <div className="flex items-center gap-2 border-r border-border pr-4">
              <div className="grid size-8 place-items-center rounded-full bg-accent text-primary">
                {userProfile?.isSuperAdmin ? (
                  <Shield className="size-4" />
                ) : userProfile?.isAdmin ? (
                  <ShieldCheck className="size-4" />
                ) : (
                  <UserCheck className="size-4" />
                )}
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-foreground">
                  {userProfile?.name || "Michele Folster"}
                </p>
                <span className="text-[10px] font-semibold text-primary uppercase tracking-wider block">
                  {userProfile?.roleLabel || "GESTORA / ADMINISTRADORA"}
                </span>
              </div>
            </div>

            {/* Atalhos Rápidos */}
            <Link
              to="/admin/leads"
              className="btn btn-soft text-xs h-9 text-primary font-bold shadow-xs"
            >
              <Kanban className="mr-1.5 size-4" />
              Gestão de Leads (CRM)
            </Link>

            <Link
              to="/admin/mensagens"
              className="btn btn-ghost text-xs h-9 text-muted-foreground hover:text-foreground font-semibold"
            >
              <MessageSquare className="mr-1.5 size-4" />
              Central de Mensagens
            </Link>

            {(userProfile?.role === "super_admin" ||
              userProfile?.role === "admin" ||
              userProfile?.role === "manager" ||
              userProfile?.isSuperAdmin === true ||
              userProfile?.isAdmin === true) && (
              <Link
                to="/admin/analytics"
                className="btn btn-ghost text-xs h-9 text-muted-foreground hover:text-foreground font-semibold"
              >
                <TrendingUp className="mr-1.5 size-4 text-primary" />
                Audiência / Acessos
              </Link>
            )}

            {userProfile?.isAdmin && (
              <button
                onClick={() => setIsBrokersModalOpen(true)}
                className="btn btn-outline text-xs h-9 font-semibold gap-1.5"
              >
                <Sliders className="size-3.5 text-primary" />
                <span>Corretores</span>
              </button>
            )}

            <Link
              to="/"
              className="btn btn-ghost text-sm text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="mr-1.5 size-4" />
              Ver site
            </Link>

            <button
              onClick={handleLogout}
              className="btn btn-outline text-sm text-destructive hover:bg-destructive/10"
            >
              <LogOut className="mr-1.5 size-4" />
              Sair
            </button>
          </div>

          {/* Botão Hambúrguer Mobile */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-xl text-foreground hover:bg-secondary border border-border transition-colors"
              aria-label="Abrir menu"
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Drawer / Sheet Lateral Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 w-[300px] max-w-[85vw] bg-surface border-l border-border p-6 shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <Logo isAdmin />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
                  aria-label="Fechar menu"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Informações do Usuário Mobile */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary/60 border border-border">
                <div className="grid size-10 place-items-center rounded-full bg-accent text-primary shrink-0">
                  {userProfile?.isSuperAdmin ? (
                    <Shield className="size-5" />
                  ) : userProfile?.isAdmin ? (
                    <ShieldCheck className="size-5" />
                  ) : (
                    <UserCheck className="size-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground truncate">
                    {userProfile?.name || "Michele Folster"}
                  </p>
                  <span className="text-[11px] font-semibold text-primary uppercase tracking-wider block truncate">
                    {userProfile?.roleLabel || "GESTORA / ADMINISTRADORA"}
                  </span>
                </div>
              </div>

              {/* Links de Navegação Mobile */}
              <div className="flex flex-col gap-2">
                <Link
                  to="/admin/leads"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-primary bg-accent/60 hover:bg-accent transition-colors"
                >
                  <Kanban className="size-4 shrink-0" />
                  <span>Gestão de Leads (CRM)</span>
                </Link>

                <Link
                  to="/admin/mensagens"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-foreground hover:bg-secondary transition-colors"
                >
                  <MessageSquare className="size-4 text-muted-foreground shrink-0" />
                  <span>Central de Mensagens</span>
                </Link>

                {(userProfile?.role === "super_admin" ||
                  userProfile?.role === "admin" ||
                  userProfile?.role === "manager" ||
                  userProfile?.isSuperAdmin === true ||
                  userProfile?.isAdmin === true) && (
                  <Link
                    to="/admin/analytics"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-foreground hover:bg-secondary transition-colors"
                  >
                    <TrendingUp className="size-4 text-primary shrink-0" />
                    <span>Audiência / Acessos</span>
                  </Link>
                )}

                {userProfile?.isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setIsBrokersModalOpen(true);
                    }}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-foreground hover:bg-secondary transition-colors text-left w-full"
                  >
                    <Sliders className="size-4 text-primary shrink-0" />
                    <span>Corretores</span>
                  </button>
                )}

                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <ExternalLink className="size-4 shrink-0" />
                  <span>Ver site</span>
                </Link>
              </div>
            </div>

            {/* Logout Mobile */}
            <div className="pt-6 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="btn btn-outline w-full justify-center text-sm text-destructive hover:bg-destructive/10"
              >
                <LogOut className="mr-2 size-4" />
                Sair
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="container-page py-10 space-y-10">
        {/* Title & Actions Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Painel Administrativo</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Gerencie seus imóveis, fotos e acompanhe os contatos de clientes em tempo real.
            </p>
          </div>

          {canCreateProperty ? (
            <Link to="/admin/imoveis/novo" className="btn btn-primary shadow-sm">
              <PlusCircle className="mr-1.5 size-4" />
              Cadastrar Novo Imóvel
            </Link>
          ) : (
            <div
              className="btn bg-muted text-muted-foreground cursor-not-allowed opacity-60 text-xs"
              title="Permissão desativada pelo administrador"
            >
              <PlusCircle className="mr-1.5 size-4" />
              Cadastro Bloqueado
            </div>
          )}
        </div>

        {/* Reformulação do Header do Dashboard: Grid 4x1 de Métricas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1 - Imóveis no Catálogo */}
          <div className="panel p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Imóveis no Catálogo
                </span>
                <Building2 className="size-5 text-primary" />
              </div>
              <div className="mt-3 text-3xl font-bold text-foreground">
                {visibleProperties.length}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {visibleProperties.filter((p) => p.status === "publicado" || p.status === "published").length} publicados no
                site
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-border/50 text-[11px] text-muted-foreground font-medium">
              Base ativa e atualizada
            </div>
          </div>

          {/* Card 2 - Leads Recebidos */}
          <div className="panel p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Leads Recebidos
                </span>
                <Kanban className="size-5 text-primary" />
              </div>
              <div className="mt-3 text-3xl font-bold text-foreground">{leads.length}</div>
              <p className="mt-1 text-xs text-muted-foreground">Funil de vendas ativo</p>
            </div>
            <div className="mt-4 pt-3 border-t border-border/50">
              <Link
                to="/admin/leads"
                className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>Acessar CRM Kanban</span>
                <ChevronRight className="size-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 3 - Leads & Contatos Recentes (Movido do rodapé para este card) */}
          <div className="panel p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Leads & Contatos Recentes
                </span>
                <MessageSquare className="size-5 text-primary" />
              </div>
              <div className="mt-3 text-3xl font-bold text-foreground">{messages.length}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                {messages.filter((m) => m.status === "pendente").length} pendentes de atendimento
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-border/50">
              <Link
                to="/admin/mensagens"
                className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>Central de Mensagens/Contatos</span>
                <ChevronRight className="size-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 4 - Gestão de Corretores */}
          <div className="panel p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Gestão de Corretores
                </span>
                <Users className="size-5 text-primary" />
              </div>
              <div className="mt-3 text-3xl font-bold text-foreground">{brokers.length}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                {brokers.filter((b) => b.active).length} corretores ativos na equipe
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-border/50">
              <button
                type="button"
                onClick={() => setIsBrokersModalOpen(true)}
                className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>Gerenciar Corretores</span>
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Properties Section */}
        <div ref={propertiesSectionRef} className="panel p-6 shadow-sm scroll-mt-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold">Imóveis Cadastrados</h2>
                <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {filteredProperties.length}{" "}
                  {filteredProperties.length === 1 ? "imóvel" : "imóveis"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Lista de imóveis gerenciados no sistema
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Campo de Busca por Código ou Proprietário */}
              <div className="relative min-w-[240px] sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  placeholder="Busca por código / proprietário"
                  className="field h-9 pl-9 pr-8 text-xs font-medium placeholder:font-normal placeholder:text-muted-foreground"
                />
                {searchCode && (
                  <button
                    type="button"
                    onClick={() => setSearchCode("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                    title="Limpar busca"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              {canCreateProperty && (
                <Link to="/admin/imoveis/novo" className="btn btn-soft text-xs h-9 shrink-0">
                  <PlusCircle className="mr-1.5 size-3.5" />
                  Novo Imóvel
                </Link>
              )}
            </div>
          </div>

          {/* Barra de Segmentação Avançada */}
          <AdminPropertyFilters
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            purposeFilter={purposeFilter}
            setPurposeFilter={setPurposeFilter}
            typeFilter={typeFilter}
            setTypeFilter={setTypeFilter}
            neighborhoodFilter={neighborhoodFilter}
            setNeighborhoodFilter={setNeighborhoodFilter}
            bedroomsFilter={bedroomsFilter}
            setBedroomsFilter={setBedroomsFilter}
            bathroomsFilter={bathroomsFilter}
            setBathroomsFilter={setBathroomsFilter}
            parkingFilter={parkingFilter}
            setParkingFilter={setParkingFilter}
            minPrice={minPrice}
            setMinPrice={setMinPrice}
            maxPrice={maxPrice}
            setMaxPrice={setMaxPrice}
            minArea={minArea}
            setMinArea={setMinArea}
            maxArea={maxArea}
            setMaxArea={setMaxArea}
            pageSize={pageSize}
            setPageSize={setPageSize}
            availableTypes={availableTypes}
            availableNeighborhoods={availableNeighborhoods}
            hasActiveFilters={hasActiveFilters}
            clearAllFilters={clearAllFilters}
            resultsCounterText={resultsCounterText}
          />

          {loadingProps ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Carregando lista de imóveis...
            </div>
          ) : visibleProperties.length === 0 ? (
            <div className="py-12 text-center">
              <Building2 className="mx-auto size-10 text-muted-foreground/50 mb-3" />
              <p className="text-base font-semibold">
                Nenhum imóvel disponível para sua visualização
              </p>
              <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
                {canCreateProperty
                  ? "Comece cadastrando seu primeiro imóvel pelo formulário completo em etapas."
                  : "Aguarde a atribuição de imóveis pelo gestor da imobiliária."}
              </p>
              {canCreateProperty && (
                <Link to="/admin/imoveis/novo" className="btn btn-primary mt-4">
                  Cadastrar Imóvel Agora
                </Link>
              )}
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="py-12 text-center">
              <Search className="mx-auto size-10 text-muted-foreground/40 mb-3" />
              <p className="text-base font-semibold">Nenhum imóvel encontrado</p>
              <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
                Não encontramos nenhum imóvel correspondente aos filtros selecionados.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="btn btn-outline text-xs h-8 mt-4"
                >
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="divide-y divide-border overflow-hidden">
                {paginatedProperties.map((item) => {
                  const coverPhoto = resolvePhotoUrl(
                    item.property_photos?.sort((a, b) => a.position - b.position)[0]?.url,
                  );
                  return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 hover:bg-secondary/30 transition-colors rounded-xl px-2 sm:px-3 w-full max-w-full box-border"
                  >
                    <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
                      <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-secondary border border-border">
                        {coverPhoto ? (
                          <img
                            src={coverPhoto}
                            alt={item.title}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="grid size-full place-items-center text-muted-foreground text-xs">
                            Sem foto
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="font-mono text-xs font-bold text-primary bg-accent px-2 py-0.5 rounded-md shrink-0">
                            {item.code}
                          </span>
                          <span className="chip text-[11px] h-5 capitalize shrink-0">{item.purpose}</span>

                          {/* Status Toggle interativo com persistência no Supabase */}
                          {userProfile?.isAdmin ? (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(item)}
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-2xs hover:opacity-85 shrink-0 ${
                                item.status === "publicado"
                                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                  : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                              }`}
                              title="Clique para alternar entre Publicado e Rascunho no banco de dados"
                            >
                              <span
                                className={`size-1.5 rounded-full ${
                                  item.status === "publicado" ? "bg-emerald-600" : "bg-amber-600"
                                }`}
                              />
                              <span className="capitalize">{item.status}</span>
                            </button>
                          ) : (
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                                item.status === "publicado"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {item.status}
                            </span>
                          )}

                          {/* Destaque Toggle interativo com persistência no Supabase */}
                          {userProfile?.isAdmin ? (
                            <button
                              type="button"
                              onClick={() => handleToggleFeatured(item)}
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md transition-all cursor-pointer flex items-center gap-1 shadow-2xs shrink-0 ${
                                item.featured
                                  ? "bg-purple-100 text-purple-800 hover:bg-purple-200 border border-purple-200"
                                  : "bg-secondary text-muted-foreground hover:bg-secondary/80 border border-border/40"
                              }`}
                              title={
                                item.featured
                                  ? "Imóvel em Destaque no site. Clique para remover do destaque."
                                  : "Clique para destacar este imóvel no topo do site."
                              }
                            >
                              <Star
                                className={`size-3 ${
                                  item.featured
                                    ? "fill-purple-600 text-purple-600"
                                    : "text-muted-foreground"
                                }`}
                              />
                              <span>{item.featured ? "Destaque" : "Normal"}</span>
                            </button>
                          ) : item.featured ? (
                            <span className="text-[11px] bg-purple-100 text-purple-800 font-semibold px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0">
                              <Star className="size-3 fill-purple-600 text-purple-600" />
                              Destaque
                            </span>
                          ) : null}
                        </div>
                        <h3 className="font-semibold text-sm mt-1 text-foreground break-words">{item.title}</h3>
                        <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3 shrink-0" />
                            <span className="break-words">
                              {item.neighborhood ? `${item.neighborhood}, ` : ""}
                              {item.city}/{item.state}
                            </span>
                          </span>
                          <span className="hidden sm:inline">•</span>
                          <span className="font-semibold text-foreground whitespace-nowrap">{priceLabel(item)}</span>
                          {getOwnerName(item) && (
                            <>
                              <span className="hidden sm:inline">•</span>
                              <span className="text-muted-foreground whitespace-nowrap">
                                Prop.: <strong className="text-foreground font-medium">{getOwnerName(item)}</strong>
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-border/50 justify-start sm:justify-end shrink-0">
                      {canCreateProperty && (
                        <Link
                          to={`/admin/imoveis/${item.id}` as never}
                          className="btn btn-outline text-xs h-8 px-2.5 sm:px-3 whitespace-nowrap"
                          title="Editar imóvel"
                        >
                          <Edit className="mr-1 size-3.5 shrink-0" />
                          <span>Editar Informações</span>
                        </Link>
                      )}
                      <Link
                        to="/admin/imovel/$id"
                        params={{ id: item.id }}
                        className="btn btn-ghost text-xs h-8 px-2.5 sm:px-3 whitespace-nowrap"
                        title="Consultar imóvel na área interna"
                      >
                        <Eye className="mr-1 size-3.5 shrink-0" />
                        <span>Ver informações</span>
                      </Link>
                      <Link
                        to={`/imovel/${item.code}` as never}
                        target="_blank"
                        className="btn btn-ghost text-xs h-8 px-2.5 sm:px-3 whitespace-nowrap"
                        title="Ver no site público"
                      >
                        <ExternalLink className="mr-1 size-3.5 shrink-0" />
                        <span>Ver Página</span>
                      </Link>
                      {userProfile?.isAdmin && (
                        <button
                          onClick={() => handleDeleteProperty(item.id, item.title)}
                          className="btn btn-ghost text-xs h-8 px-2 text-destructive hover:bg-destructive/10 shrink-0"
                          title="Excluir imóvel"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredProperties.length > 0 && (
              <div className="mt-8 pt-4 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-muted-foreground order-2 sm:order-1 text-center sm:text-left">
                  {pageSize === "all" ? (
                    <>
                      Exibindo todos os <strong className="text-foreground">{filteredProperties.length}</strong> imóveis
                    </>
                  ) : (
                    <>
                      Página <strong className="text-foreground">{currentPage}</strong> de{" "}
                      <strong className="text-foreground">{totalPages}</strong>{" "}
                      <span className="hidden sm:inline">
                        • {filteredProperties.length}{" "}
                        {filteredProperties.length === 1 ? "imóvel filtrado" : "imóveis filtrados"}
                      </span>
                    </>
                  )}
                </div>

                {pageSize !== "all" && totalPages > 1 && (
                  <nav
                    aria-label="Navegação entre páginas de imóveis no painel"
                    className="flex items-center justify-center gap-1 sm:gap-1.5 flex-nowrap max-w-full overflow-x-auto py-1 order-1 sm:order-2"
                  >
                    <button
                      type="button"
                      className="btn btn-outline size-8 sm:size-9 rounded-full p-0 shrink-0 text-foreground"
                      disabled={currentPage <= 1}
                      onClick={() => handlePageChange(currentPage - 1)}
                      aria-label="Página anterior"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    {visiblePages.map((p) => {
                      const isCurrent = currentPage === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => handlePageChange(p)}
                          aria-current={isCurrent ? "page" : undefined}
                          className={`btn size-8 sm:size-9 rounded-full p-0 shrink-0 text-xs sm:text-sm font-semibold transition-all ${
                            isCurrent
                              ? "btn-primary shadow-xs"
                              : "btn-ghost text-muted-foreground hover:text-foreground hover:bg-secondary"
                          }`}
                        >
                          {p}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="btn btn-outline size-8 sm:size-9 rounded-full p-0 shrink-0 text-foreground"
                      disabled={currentPage >= totalPages}
                      onClick={() => handlePageChange(currentPage + 1)}
                      aria-label="Próxima página"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </nav>
                )}

                <div className="flex items-center gap-2 text-xs text-muted-foreground order-3">
                  <span className="font-medium whitespace-nowrap">Exibir:</span>
                  <select
                    value={pageSize}
                    onChange={(e) =>
                      setPageSize(e.target.value === "all" ? "all" : Number(e.target.value))
                    }
                    className="field h-8 px-2.5 text-xs font-semibold bg-background"
                  >
                    <option value={10}>10 por página</option>
                    <option value={50}>50 por página</option>
                    <option value={100}>100 por página</option>
                    <option value="all">Lista completa (todos)</option>
                  </select>
                </div>
              </div>
            )}
          </>
        )}
        </div>
      </main>

      {/* Modal de Gestão de Corretores e Permissões */}
      <BrokerManagementModal
        isOpen={isBrokersModalOpen}
        onClose={() => setIsBrokersModalOpen(false)}
        properties={rawProperties}
        onBrokersUpdated={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["admin", "brokers-list"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "active-brokers"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "current-user-profile"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "properties-list"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "crm-leads-list"] }),
            queryClient.invalidateQueries({ queryKey: ["admin", "messages-leads-list"] }),
          ]);
        }}
      />
    </div>
  );
}
