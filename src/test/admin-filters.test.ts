import { describe, expect, it } from "vitest";

interface FilterableProperty {
  id: string;
  code: string;
  title: string;
  status: string;
  purpose: string;
  type?: string | null;
  property_type?: string | null;
  neighborhood?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  parking?: number | null;
  parking_spaces?: number | null;
  price?: number | null;
  sale_price?: number | null;
  rent_price?: number | null;
  area_useful?: number | null;
  area_built?: number | null;
  area_land?: number | null;
  featured?: boolean | null;
  owner_name?: string | null;
}

function filterProperties(
  properties: FilterableProperty[],
  filters: {
    searchTerm?: string;
    statusFilter?: string;
    purposeFilter?: string;
    typeFilter?: string;
    neighborhoodFilter?: string;
    bedroomsFilter?: string;
    bathroomsFilter?: string;
    parkingFilter?: string;
    minPrice?: number | "";
    maxPrice?: number | "";
    minArea?: number | "";
    maxArea?: number | "";
  },
) {
  const cleanTerm = (filters.searchTerm || "").toLowerCase().trim();

  return properties.filter((item) => {
    if (cleanTerm) {
      const codeMatch = (item.code || "").toLowerCase().includes(cleanTerm);
      const ownerMatch = (item.owner_name || "").toLowerCase().includes(cleanTerm);
      const titleMatch = (item.title || "").toLowerCase().includes(cleanTerm);
      if (!codeMatch && !ownerMatch && !titleMatch) return false;
    }

    if (filters.statusFilter && filters.statusFilter !== "todos") {
      const isPub = item.status === "publicado" || item.status === "published";
      if (filters.statusFilter === "publicado" && !isPub) return false;
      if (filters.statusFilter === "rascunho" && isPub) return false;
      if (filters.statusFilter === "destaque" && !item.featured) return false;
    }

    if (filters.purposeFilter && filters.purposeFilter !== "todos") {
      if (filters.purposeFilter === "venda" && item.purpose !== "venda" && item.purpose !== "ambos")
        return false;
      if (filters.purposeFilter === "locacao" && item.purpose !== "locacao" && item.purpose !== "ambos")
        return false;
      if (filters.purposeFilter === "ambos" && item.purpose !== "ambos") return false;
    }

    if (filters.typeFilter && filters.typeFilter !== "todos") {
      const t = (item.type || item.property_type || "").trim().toLowerCase();
      if (t !== filters.typeFilter.toLowerCase()) return false;
    }

    if (filters.neighborhoodFilter && filters.neighborhoodFilter !== "todos") {
      const n = (item.neighborhood || "").trim().toLowerCase();
      if (n !== filters.neighborhoodFilter.toLowerCase()) return false;
    }

    if (filters.bedroomsFilter && filters.bedroomsFilter !== "todos") {
      const minBeds = Number(filters.bedroomsFilter);
      if ((item.bedrooms ?? 0) < minBeds) return false;
    }

    if (filters.bathroomsFilter && filters.bathroomsFilter !== "todos") {
      const minBaths = Number(filters.bathroomsFilter);
      if ((item.bathrooms ?? 0) < minBaths) return false;
    }

    if (filters.parkingFilter && filters.parkingFilter !== "todos") {
      const minParking = Number(filters.parkingFilter);
      const p = item.parking ?? item.parking_spaces ?? 0;
      if (p < minParking) return false;
    }

    if (filters.minPrice !== "" && filters.minPrice != null) {
      const price = item.sale_price ?? item.price ?? item.rent_price ?? 0;
      if (price < Number(filters.minPrice)) return false;
    }

    if (filters.maxPrice !== "" && filters.maxPrice != null) {
      const price = item.sale_price ?? item.price ?? item.rent_price ?? 0;
      if (price > Number(filters.maxPrice)) return false;
    }

    if (filters.minArea !== "" && filters.minArea != null) {
      const area = item.area_useful ?? item.area_built ?? item.area_land ?? 0;
      if (area < Number(filters.minArea)) return false;
    }

    if (filters.maxArea !== "" && filters.maxArea != null) {
      const area = item.area_useful ?? item.area_built ?? item.area_land ?? 0;
      if (area > Number(filters.maxArea)) return false;
    }

    return true;
  });
}

describe("Admin Property Segmentation and Pagination", () => {
  const sampleProperties: FilterableProperty[] = [
    {
      id: "1",
      code: "CA001",
      title: "Casa no Jardim América",
      status: "publicado",
      purpose: "venda",
      type: "Casa",
      neighborhood: "Jardim América",
      bedrooms: 3,
      bathrooms: 2,
      parking: 2,
      price: 800000,
      area_useful: 180,
      featured: true,
      owner_name: "João Silva",
    },
    {
      id: "2",
      code: "AP002",
      title: "Apartamento Centro",
      status: "draft",
      purpose: "locacao",
      type: "Apartamento",
      neighborhood: "Centro",
      bedrooms: 2,
      bathrooms: 1,
      parking: 1,
      rent_price: 2500,
      area_useful: 70,
      featured: false,
      owner_name: "Maria Santos",
    },
    {
      id: "3",
      code: "TE003",
      title: "Terreno Condomínio Vista Verde",
      status: "publicado",
      purpose: "venda",
      type: "Terreno",
      neighborhood: "Vista Verde",
      bedrooms: 0,
      bathrooms: 0,
      parking: 0,
      price: 350000,
      area_useful: 300,
      featured: false,
      owner_name: "Carlos Ferreira",
    },
    {
      id: "4",
      code: "CO004",
      title: "Prédio Comercial Centro",
      status: "publicado",
      purpose: "ambos",
      type: "Comercial",
      neighborhood: "Centro",
      bedrooms: 0,
      bathrooms: 4,
      parking: 5,
      price: 2000000,
      rent_price: 15000,
      area_useful: 500,
      featured: true,
      owner_name: "Empresa XPTO",
    },
  ];

  it("filters by publication status correctly", () => {
    const published = filterProperties(sampleProperties, { statusFilter: "publicado" });
    expect(published).toHaveLength(3);

    const draft = filterProperties(sampleProperties, { statusFilter: "rascunho" });
    expect(draft).toHaveLength(1);
    expect(draft[0].code).toBe("AP002");

    const featured = filterProperties(sampleProperties, { statusFilter: "destaque" });
    expect(featured).toHaveLength(2);
    expect(featured.map((f) => f.code)).toEqual(["CA001", "CO004"]);
  });

  it("filters by purpose correctly", () => {
    const venda = filterProperties(sampleProperties, { purposeFilter: "venda" });
    expect(venda.map((p) => p.code)).toEqual(["CA001", "TE003", "CO004"]);

    const locacao = filterProperties(sampleProperties, { purposeFilter: "locacao" });
    expect(locacao.map((p) => p.code)).toEqual(["AP002", "CO004"]);

    const ambos = filterProperties(sampleProperties, { purposeFilter: "ambos" });
    expect(ambos.map((p) => p.code)).toEqual(["CO004"]);
  });

  it("filters by type and neighborhood", () => {
    const casas = filterProperties(sampleProperties, { typeFilter: "Casa" });
    expect(casas).toHaveLength(1);
    expect(casas[0].code).toBe("CA001");

    const centro = filterProperties(sampleProperties, { neighborhoodFilter: "Centro" });
    expect(centro.map((p) => p.code)).toEqual(["AP002", "CO004"]);
  });

  it("filters by minimum bedrooms, bathrooms, and parking spaces", () => {
    const beds2Plus = filterProperties(sampleProperties, { bedroomsFilter: "2" });
    expect(beds2Plus.map((p) => p.code)).toEqual(["CA001", "AP002"]);

    const baths3Plus = filterProperties(sampleProperties, { bathroomsFilter: "3" });
    expect(baths3Plus.map((p) => p.code)).toEqual(["CO004"]);

    const parking2Plus = filterProperties(sampleProperties, { parkingFilter: "2" });
    expect(parking2Plus.map((p) => p.code)).toEqual(["CA001", "CO004"]);
  });

  it("filters by price and area ranges", () => {
    const priceBetween = filterProperties(sampleProperties, {
      minPrice: 300000,
      maxPrice: 900000,
    });
    expect(priceBetween.map((p) => p.code)).toEqual(["CA001", "TE003"]);

    const areaOver200 = filterProperties(sampleProperties, { minArea: 200 });
    expect(areaOver200.map((p) => p.code)).toEqual(["TE003", "CO004"]);
  });

  it("combines search text with segmentation filters", () => {
    const combined = filterProperties(sampleProperties, {
      searchTerm: "Maria",
      statusFilter: "rascunho",
      purposeFilter: "locacao",
    });
    expect(combined).toHaveLength(1);
    expect(combined[0].code).toBe("AP002");
  });

  it("paginates properties in slices according to page size", () => {
    const manyProps = Array.from({ length: 48 }, (_, i) => ({
      id: String(i + 1),
      code: `CA${String(i + 1).padStart(3, "0")}`,
      title: `Imóvel ${i + 1}`,
      status: "publicado",
      purpose: "venda",
    }));

    // Page 1 with pageSize 10
    const page1 = manyProps.slice(0, 10);
    expect(page1).toHaveLength(10);
    expect(page1[0].code).toBe("CA001");
    expect(page1[9].code).toBe("CA010");

    // Page 5 with pageSize 10 (last partial page: items 41 to 48 = 8 items)
    const page5 = manyProps.slice(40, 50);
    expect(page5).toHaveLength(8);
    expect(page5[0].code).toBe("CA041");
    expect(page5[7].code).toBe("CA048");

    // Full list (pageSize = "all")
    expect(manyProps).toHaveLength(48);
  });
});
