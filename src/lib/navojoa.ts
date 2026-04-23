export const NAVOJOA_BOUNDS = {
  minLat: 26.85,
  maxLat: 27.25,
  minLng: -109.7,
  maxLng: -109.25,
  centerLat: 27.0826,
  centerLng: -109.4439,
} as const;

export function isInsideNavojoa(lat: number, lng: number): boolean {
  return (
    lat >= NAVOJOA_BOUNDS.minLat &&
    lat <= NAVOJOA_BOUNDS.maxLat &&
    lng >= NAVOJOA_BOUNDS.minLng &&
    lng <= NAVOJOA_BOUNDS.maxLng
  );
}

export type Colonia = {
  nombre: string;
  cp: string;
  tipo?: "colonia" | "fraccionamiento" | "ejido" | "ranchería" | "rancho";
};

/*
 * Dataset de colonias, fraccionamientos y ejidos de Navojoa, Sonora.
 * Fuente: micodigopostal.org (verificado 2026-04-22).
 *
 * Incluye la zona urbana (858xx, con huecos — no todos los sub-rangos existen)
 * y los asentamientos rurales del municipio (852xx).
 *
 * Si encuentras una colonia no listada, el combobox ofrece el fallback
 * "No encuentro mi colonia → marcar en el mapa" que usa OpenStreetMap.
 */
export const NAVOJOA_COLONIAS: Colonia[] = [
  // === Urbano — 85800 ===
  { nombre: "Navojoa Centro", cp: "85800", tipo: "colonia" },

  // === 85810 ===
  { nombre: "Buenavista", cp: "85810", tipo: "colonia" },
  { nombre: "Pueblo Nuevo", cp: "85810", tipo: "colonia" },

  // === 85820 ===
  { nombre: "Constitución", cp: "85820", tipo: "colonia" },

  // === 85823 ===
  { nombre: "Camino Real", cp: "85823", tipo: "fraccionamiento" },
  { nombre: "Campestre", cp: "85823", tipo: "fraccionamiento" },
  { nombre: "La Moraleja", cp: "85823", tipo: "fraccionamiento" },

  // === 85825 ===
  { nombre: "Los Arcos", cp: "85825", tipo: "fraccionamiento" },

  // === 85830 ===
  { nombre: "El Álamo", cp: "85830", tipo: "fraccionamiento" },
  { nombre: "La Encantada", cp: "85830", tipo: "fraccionamiento" },

  // === 85835 ===
  { nombre: "Mezquital de Pueblo Viejo", cp: "85835", tipo: "colonia" },
  { nombre: "La Toscana Residencial", cp: "85835", tipo: "fraccionamiento" },
  { nombre: "Los Naranjos", cp: "85835", tipo: "fraccionamiento" },

  // === 85840 ===
  { nombre: "Aviación", cp: "85840", tipo: "colonia" },
  { nombre: "Moderna", cp: "85840", tipo: "colonia" },

  // === 85843 ===
  { nombre: "Finca Real", cp: "85843", tipo: "fraccionamiento" },
  { nombre: "La Herradura", cp: "85843", tipo: "fraccionamiento" },
  { nombre: "Los Arroyos", cp: "85843", tipo: "fraccionamiento" },
  { nombre: "Misión Salvatierra", cp: "85843", tipo: "fraccionamiento" },
  { nombre: "Misión Santa María", cp: "85843", tipo: "fraccionamiento" },
  { nombre: "Privada la Herradura", cp: "85843", tipo: "fraccionamiento" },

  // === 85845 ===
  { nombre: "Pueblo Viejo", cp: "85845", tipo: "colonia" },

  // === 85850 ===
  { nombre: "Allende", cp: "85850", tipo: "colonia" },
  { nombre: "Miravalle", cp: "85850", tipo: "colonia" },
  { nombre: "Mocúzarit", cp: "85850", tipo: "colonia" },

  // === 85860 ===
  { nombre: "Beltrones", cp: "85860", tipo: "colonia" },
  { nombre: "Beltrones II", cp: "85860", tipo: "colonia" },
  { nombre: "Ampliación Beltrones", cp: "85860", tipo: "colonia" },
  { nombre: "Central", cp: "85860", tipo: "colonia" },
  { nombre: "Deportiva", cp: "85860", tipo: "colonia" },

  // === 85864 ===
  { nombre: "Brisas del Valle", cp: "85864", tipo: "fraccionamiento" },
  { nombre: "FOVISSSTE", cp: "85864", tipo: "fraccionamiento" },
  { nombre: "FOVISSSTESON", cp: "85864", tipo: "fraccionamiento" },

  // === 85865 ===
  { nombre: "Pradera Dorada", cp: "85865", tipo: "fraccionamiento" },

  // === 85870 ===
  { nombre: "Juárez", cp: "85870", tipo: "colonia" },

  // === 85874 ===
  { nombre: "Bugambilias", cp: "85874", tipo: "fraccionamiento" },
  { nombre: "La Joya", cp: "85874", tipo: "fraccionamiento" },
  { nombre: "Los Girasoles", cp: "85874", tipo: "fraccionamiento" },
  { nombre: "Los Laureles", cp: "85874", tipo: "fraccionamiento" },

  // === 85880 ===
  { nombre: "Francisco Villa", cp: "85880", tipo: "colonia" },
  { nombre: "Guadalupana", cp: "85880", tipo: "colonia" },
  { nombre: "Aeropuerto", cp: "85880", tipo: "fraccionamiento" },
  { nombre: "Jacarandas", cp: "85880", tipo: "fraccionamiento" },
  { nombre: "Jacarandas II", cp: "85880", tipo: "fraccionamiento" },

  // === 85890 ===
  { nombre: "Arboledas", cp: "85890", tipo: "fraccionamiento" },

  // === 85893 ===
  { nombre: "16 de Junio", cp: "85893", tipo: "colonia" },

  // === 85894 ===
  { nombre: "23 de Abril", cp: "85894", tipo: "colonia" },

  // === 85895 ===
  { nombre: "16 de Septiembre", cp: "85895", tipo: "colonia" },

  // === 85896 ===
  { nombre: "Los Valles", cp: "85896", tipo: "fraccionamiento" },

  // === Ejidos y asentamientos rurales del municipio (852xx) ===
  { nombre: "Cucajaqui", cp: "85220", tipo: "ejido" },
  { nombre: "Huebampo", cp: "85220", tipo: "colonia" },
  { nombre: "Masiaca", cp: "85220", tipo: "colonia" },
  { nombre: "Los Buayums", cp: "85223", tipo: "colonia" },
  { nombre: "Bacabachi", cp: "85223", tipo: "colonia" },
  { nombre: "El Saneal", cp: "85223", tipo: "colonia" },
  { nombre: "Francisco I. Madero Dos", cp: "85223", tipo: "ejido" },
  { nombre: "Licenciado Luis Echeverría Álvarez", cp: "85223", tipo: "ejido" },
  { nombre: "Macías", cp: "85223", tipo: "ejido" },
  { nombre: "Antonio Rosales (Las Ánimas)", cp: "85224", tipo: "ejido" },
  { nombre: "Chirajobampo", cp: "85224", tipo: "colonia" },
  { nombre: "Adolfo de la Huerta", cp: "85222", tipo: "ejido" },
  { nombre: "5 de Junio", cp: "85226", tipo: "ejido" },
  { nombre: "Batayaqui", cp: "85227", tipo: "ejido" },
  { nombre: "Miguel Hidalgo", cp: "85227", tipo: "ejido" },
  { nombre: "El Recodo", cp: "85228", tipo: "colonia" },
  { nombre: "Nachuquis (San Antonio Nachuquis)", cp: "85228", tipo: "colonia" },
  { nombre: "Punta de la Laguna", cp: "85228", tipo: "ejido" },
  { nombre: "Rancho del Padre", cp: "85228", tipo: "ejido" },
  { nombre: "San Antonio Viejo", cp: "85228", tipo: "colonia" },
  { nombre: "Suaqui Viejo", cp: "85228", tipo: "colonia" },
  { nombre: "Margarita", cp: "85229", tipo: "ejido" },
  { nombre: "Etchohuaquila", cp: "85233", tipo: "colonia" },
  { nombre: "Fundición", cp: "85233", tipo: "colonia" },
  { nombre: "Esperancita", cp: "85233", tipo: "ejido" },
  { nombre: "El Retiro", cp: "85233", tipo: "ejido" },
  { nombre: "Buáraje Viejo", cp: "85234", tipo: "ejido" },
  { nombre: "Joaquín Amaro", cp: "85234", tipo: "ejido" },
  { nombre: "Miguel de la Madrid Dos", cp: "85234", tipo: "ejido" },
  { nombre: "Ignacio Pesqueira", cp: "85236", tipo: "ejido" },
  { nombre: "La Batalla", cp: "85236", tipo: "ejido" },
  { nombre: "Navomora", cp: "85236", tipo: "ejido" },
  { nombre: "Barrio Cantúa", cp: "85237", tipo: "colonia" },
  { nombre: "Camoa", cp: "85237", tipo: "ejido" },
  { nombre: "Agiabampo", cp: "85239", tipo: "ejido" },
];

// Conjunto de CPs que existen en Navojoa según el dataset verificado.
export const NAVOJOA_CP_SET: ReadonlySet<string> = new Set(NAVOJOA_COLONIAS.map((c) => c.cp));

// Lista ordenada, útil para UI de selección rápida.
export const NAVOJOA_CP_LIST: string[] = Array.from(NAVOJOA_CP_SET).sort();

/*
 * Rangos conocidos de CPs de Navojoa. Usado para aceptar CPs válidos de
 * Navojoa que aún no estén en el dataset (mejor que forzar al usuario a
 * inventar un CP). El combobox luego pide seleccionar la colonia de una
 * lista cerrada o usar el mapa como fallback.
 */
const NAVOJOA_CP_RANGES: Array<[number, number]> = [
  [85220, 85239],
  [85800, 85896],
];

export function isValidNavojoaCP(cp: string): boolean {
  if (!/^\d{5}$/.test(cp)) return false;
  if (NAVOJOA_CP_SET.has(cp)) return true;
  const n = parseInt(cp, 10);
  return NAVOJOA_CP_RANGES.some(([lo, hi]) => n >= lo && n <= hi);
}

export function coloniasForCP(cp: string): Colonia[] {
  return NAVOJOA_COLONIAS.filter((c) => c.cp === cp);
}

export function searchColonias(query: string): Colonia[] {
  const q = query.trim().toLowerCase();
  if (!q) return NAVOJOA_COLONIAS;
  return NAVOJOA_COLONIAS.filter((c) => c.nombre.toLowerCase().includes(q) || c.cp.startsWith(q));
}
