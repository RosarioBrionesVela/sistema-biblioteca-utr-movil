import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  ImageSourcePropType,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch } from "../services/api";

const CATALOG_BG = require("../../assets/catalog-fondo.png");
const BANNER_LEE = require("../../assets/banner-lee.png");
const CAT_FICCION = require("../../assets/cat-ficcion.png");
const CAT_CIENCIA = require("../../assets/cat-ciencia.png");
const CAT_TECNOLOGIA = require("../../assets/cat-tecnologia.png");
const CAT_ARTE = require("../../assets/cat-arte.png");
const CAT_PROGRAMACION = require("../../assets/cat-programación.png");
const CAT_SOFTWARE = require("../../assets/cat-software.png");
const CAT_HISTORIA = require("../../assets/cat-historia.png");
const CAT_MATEMATICAS = require("../../assets/cat-matematicas.png");
const CAT_FISICA = require("../../assets/cat-fisica.png");
const CAT_DISENO = require("../../assets/cat-diseno.png");

const { width: SCREEN_WIDTH, height: INITIAL_HEIGHT } = Dimensions.get("window");
const BG_ASSET =
  typeof Image.resolveAssetSource === "function"
    ? Image.resolveAssetSource(CATALOG_BG)
    : null;
const BG_RATIO =
  BG_ASSET?.width && BG_ASSET?.height ? BG_ASSET.height / BG_ASSET.width : 2.1;

// 4 tarjetas exactas visibles en pantalla igual que en Figma
const HORIZONTAL_PADDING = 20;
const TILE_GAP = 12;
const TILE_SIZE = Math.floor(
  (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - TILE_GAP * 3) / 4
);

type Libro = {
  id: number;
  isbn: string;
  titulo: string;
  autor: string;
  categoria: string;
  stockDisponible: number;
  portada?: string;
};

type PrestamoActivo = {
  loanId: number;
  bookId: number;
  isbn?: string;
  userId?: number;
  estatus?: string;
};

type CategoriaItem = {
  key: string;
  label: string;
  image?: ImageSourcePropType;
  icon: keyof typeof Ionicons.glyphMap;
  colors: [string, string];
};

type CatalogRow =
  | { id: string; type: "section"; title: string; count?: number }
  | { id: string; type: "book"; book: Libro };

const normalizarTexto = (texto: string) =>
  texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const forzarHttps = (url?: string) =>
  url ? url.trim().replace(/^http:\/\//i, "https://") : "";

const limpiarIsbn = (isbn?: string) =>
  (isbn || "").replace(/[^0-9Xx]/g, "").toUpperCase();

const irAMisPrestamos = (nav: any) => {
  if (!nav) return;
  const nombresPosibles = ["prestamos", "misprestamos", "loans"];

  let current: any = nav;
  while (current) {
    const state = current.getState?.();
    const routeNames: string[] = state?.routeNames || [];
    const match = routeNames.find((name) =>
      nombresPosibles.includes(normalizarTexto(name).replace(/\s+/g, ""))
    );
    if (match) {
      if (current !== nav) {
        nav.popToTop?.();
      }
      current.navigate(match);
      return;
    }
    current = current.getParent?.();
  }

  nav.navigate("Préstamos");
};

// Caché en memoria para no re-consultar portadas al hacer scroll
const portadaCache = new Map<string, string | null>();

const PALETAS_CATEGORIAS_EXTRA: {
  keywords: string[];
  icon: keyof typeof Ionicons.glyphMap;
  colors: [string, string];
}[] = [
  { keywords: ["quim", "bio", "med", "salud"], icon: "flask-outline", colors: ["#065F46", "#10B981"] },
  { keywords: ["lit", "nov", "poe", "lect"], icon: "book-outline", colors: ["#7C2D12", "#EA580C"] },
  { keywords: ["ing", "arq", "mec"], icon: "construct-outline", colors: ["#374151", "#6B7280"] },
  { keywords: ["base", "dato", "sql", "red"], icon: "server-outline", colors: ["#0F766E", "#14B8A6"] },
  { keywords: ["econ", "fin", "admin", "neg"], icon: "trending-up-outline", colors: ["#854D0E", "#EAB308"] },
  { keywords: ["idio", "ingl", "esp", "leng"], icon: "language-outline", colors: ["#5B21B6", "#8B5CF6"] },
  { keywords: ["psic", "filo", "soc", "der"], icon: "people-outline", colors: ["#991B1B", "#F43F5E"] },
];

const COLORES_FALLBACK: [string, string][] = [
  ["#881337", "#E11D48"],
  ["#1E40AF", "#60A5FA"],
  ["#047857", "#34D399"],
  ["#6D28D9", "#A78BFA"],
  ["#B45309", "#FBBF24"],
];

const ICONOS_FALLBACK: (keyof typeof Ionicons.glyphMap)[] = [
  "library-outline",
  "school-outline",
  "sparkles-outline",
  "compass-outline",
  "layers-outline",
];

const CATEGORIAS_FIGMA: CategoriaItem[] = [
  { key: "Ficción", label: "Ficción", image: CAT_FICCION, icon: "sparkles-outline", colors: ["#7A001E", "#BD032D"] },
  { key: "Ciencia", label: "Ciencia", image: CAT_CIENCIA, icon: "flask-outline", colors: ["#1D4ED8", "#3B82F6"] },
  { key: "Tecnología", label: "Tecnología", image: CAT_TECNOLOGIA, icon: "hardware-chip-outline", colors: ["#0F766E", "#14B8A6"] },
  { key: "Arte", label: "Arte", image: CAT_ARTE, icon: "color-palette-outline", colors: ["#9D174D", "#EC4899"] },
];

const CATEGORIAS_EXTRA_CON_IMAGEN: { match: string; item: CategoriaItem }[] = [
  {
    match: "prog",
    item: {
      key: "Programación",
      label: "Programación",
      image: CAT_PROGRAMACION,
      icon: "code-slash-outline",
      colors: ["#312E81", "#4F46E5"],
    },
  },
  {
    match: "soft",
    item: {
      key: "Software",
      label: "Software",
      image: CAT_SOFTWARE,
      icon: "terminal-outline",
      colors: ["#1E293B", "#475569"],
    },
  },
  {
    match: "hist",
    item: {
      key: "Historia",
      label: "Historia",
      image: CAT_HISTORIA,
      icon: "time-outline",
      colors: ["#78350F", "#D97706"],
    },
  },
  {
    match: "mat",
    item: {
      key: "Matemáticas",
      label: "Matemáticas",
      image: CAT_MATEMATICAS,
      icon: "calculator-outline",
      colors: ["#1E3A8A", "#3B82F6"],
    },
  },
  {
    match: "fis",
    item: {
      key: "Física",
      label: "Física",
      image: CAT_FISICA,
      icon: "planet-outline",
      colors: ["#312E81", "#6366F1"],
    },
  },
  {
    match: "dise",
    item: {
      key: "Diseño",
      label: "Diseño",
      image: CAT_DISENO,
      icon: "color-palette-outline",
      colors: ["#9D174D", "#EC4899"],
    },
  },
];

const crearVisualCategoria = (
  nombre: string,
  imagenesUsadas: Set<ImageSourcePropType>,
  indiceExtra: number
): CategoriaItem => {
  const norm = normalizarTexto(nombre);

  // Asignar imagen local solo si no se ha usado ya en otra categoría
  const matchLocal = CATEGORIAS_EXTRA_CON_IMAGEN.find(
    (c) => norm.includes(c.match) && !imagenesUsadas.has(c.item.image!)
  );
  if (matchLocal) {
    imagenesUsadas.add(matchLocal.item.image!);
    return { ...matchLocal.item, key: nombre, label: nombre };
  }

  // Si aparece alguna otra categoría sin PNG propio, usa degradado + ícono único
  const paleta = PALETAS_CATEGORIAS_EXTRA.find((p) =>
    p.keywords.some((kw) => norm.includes(kw))
  );

  if (paleta) {
    return {
      key: nombre,
      label: nombre,
      icon: paleta.icon,
      colors: paleta.colors,
    };
  }

  return {
    key: nombre,
    label: nombre,
    icon: ICONOS_FALLBACK[indiceExtra % ICONOS_FALLBACK.length],
    colors: COLORES_FALLBACK[indiceExtra % COLORES_FALLBACK.length],
  };
};

async function buscarPortadaGoogleBooks(libro: Libro): Promise<string | null> {
  const isbn = limpiarIsbn(libro.isbn);
  const consultas: string[] = [];

  if (isbn.length >= 10) {
    consultas.push(`isbn:${isbn}`);
  }
  if (libro.titulo) {
    const qTitulo = `intitle:${encodeURIComponent(libro.titulo.trim())}`;
    const qAutor = libro.autor
      ? `+inauthor:${encodeURIComponent(libro.autor.trim())}`
      : "";
    consultas.push(`${qTitulo}${qAutor}`);
  }

  for (const q of consultas) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=1`
      );
      if (!res.ok) continue;
      const data = await res.json();
      const imageLinks = data?.items?.[0]?.volumeInfo?.imageLinks;
      const rawUrl = imageLinks?.thumbnail || imageLinks?.smallThumbnail;
      if (rawUrl) {
        return forzarHttps(rawUrl);
      }
    } catch {
      // Continúa con la siguiente consulta
    }
  }

  return null;
}

function PortadaLibro({
  libro,
  onResuelta,
}: {
  libro: Libro;
  onResuelta?: (libroId: number, url: string) => void;
}) {
  const portadaApi = forzarHttps(libro.portada);
  const isbn = limpiarIsbn(libro.isbn);
  const cacheKey = `${libro.id}-${isbn || libro.titulo}`;

  const [uriActual, setUriActual] = useState<string | null>(() => {
    if (portadaApi) return portadaApi;
    if (portadaCache.has(cacheKey)) {
      return portadaCache.get(cacheKey) || null;
    }
    return isbn.length >= 10
      ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`
      : null;
  });

  const [etapa, setEtapa] = useState<"openlibrary" | "google" | "done">(() => {
    if (portadaApi || portadaCache.has(cacheKey)) {
      return "done";
    }
    return isbn.length >= 10 ? "openlibrary" : "google";
  });

  useEffect(() => {
    let cancelado = false;

    if (portadaApi) {
      setUriActual(portadaApi);
      setEtapa("done");
      return;
    }

    if (portadaCache.has(cacheKey)) {
      setUriActual(portadaCache.get(cacheKey) || null);
      setEtapa("done");
      return;
    }

    if (etapa === "openlibrary") {
      setUriActual(
        `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`
      );
      return;
    }

    if (etapa === "google") {
      buscarPortadaGoogleBooks(libro).then((url) => {
        if (cancelado) return;
        portadaCache.set(cacheKey, url);
        setUriActual(url);
        setEtapa("done");
        if (url) {
          onResuelta?.(libro.id, url);
        }
      });
    }

    return () => {
      cancelado = true;
    };
  }, [cacheKey, etapa, isbn, libro, portadaApi]);

  const manejarErrorImagen = () => {
    if (etapa === "openlibrary") {
      setUriActual(null);
      setEtapa("google");
    } else {
      portadaCache.set(cacheKey, null);
      setUriActual(null);
      setEtapa("done");
    }
  };

  if (uriActual) {
    return (
      <Image
        source={{ uri: uriActual }}
        style={styles.bookCover}
        resizeMode="cover"
        onLoad={() => {
          if (!portadaApi && !portadaCache.has(cacheKey)) {
            portadaCache.set(cacheKey, uriActual);
            onResuelta?.(libro.id, uriActual);
          }
        }}
        onError={manejarErrorImagen}
      />
    );
  }

  return (
    <LinearGradient
      colors={["#1B243B", "#31102F", "#7A001E"]}
      style={styles.bookCoverFallback}
    >
      <View style={styles.bookSpine} />
      <Ionicons name="book-outline" size={26} color="#FAD4E2" />
      <Text numberOfLines={3} style={styles.bookCoverTitle}>
        {libro.titulo}
      </Text>
    </LinearGradient>
  );
}

export default function CatalogScreen({ navigation }: any) {
  const [libros, setLibros] = useState<Libro[]>([]);
  const [prestamosActivos, setPrestamosActivos] = useState<PrestamoActivo[]>([]);
  const [usuario, setUsuario] = useState<any>(null);
  const [busqueda, setBusqueda] = useState("");
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState("Todas");
  const [portadasResueltas, setPortadasResueltas] = useState<
    Record<number, string>
  >({});
  const [dotActivo, setDotActivo] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState("");
  const [bgHeight, setBgHeight] = useState(INITIAL_HEIGHT);

  const cargarUsuario = useCallback(async () => {
    try {
      const userJson = await SecureStore.getItemAsync("usuario");
      if (userJson) {
        setUsuario(JSON.parse(userJson));
      }
    } catch {
      // Ignora error de lectura local
    }
  }, []);

  const cargarPrestamosActivos = useCallback(async () => {
    try {
      const respuesta = await apiFetch("/api/loans/books?estatus=PRESTADO");
      setPrestamosActivos(Array.isArray(respuesta) ? respuesta : []);
    } catch {
      // No bloquea el catálogo si falla la consulta de préstamos
    }
  }, []);

  const cargarLibros = useCallback(
    async (esRefresh = false) => {
      try {
        setError("");
        if (esRefresh) {
          setRefrescando(true);
        } else {
          setCargando(true);
        }

        const [respuesta] = await Promise.all([
          apiFetch("/api/books"),
          cargarPrestamosActivos(),
        ]);
        setLibros(Array.isArray(respuesta) ? respuesta : []);
      } catch (err: any) {
        setError(err?.message || "Error al cargar el catálogo de libros");
      } finally {
        setCargando(false);
        setRefrescando(false);
      }
    },
    [cargarPrestamosActivos]
  );

  useEffect(() => {
    cargarUsuario();
    cargarLibros();
  }, [cargarUsuario, cargarLibros]);

  useEffect(() => {
    if (!navigation?.addListener) return;
    const unsubscribe = navigation.addListener("focus", () => {
      cargarPrestamosActivos();
    });
    return unsubscribe;
  }, [navigation, cargarPrestamosActivos]);

  const librosPrestadosSet = useMemo(() => {
    const ids = new Set<number>();
    const isbns = new Set<string>();

    for (const p of prestamosActivos) {
      const estatus = (p.estatus || "").trim().toUpperCase();
      if (estatus.includes("DEVUELT")) continue;
      if (usuario?.id && p.userId && p.userId !== usuario.id) continue;

      if (typeof p.bookId === "number") ids.add(p.bookId);
      const isbnLimpio = limpiarIsbn(p.isbn);
      if (isbnLimpio) isbns.add(isbnLimpio);
    }

    return { ids, isbns };
  }, [prestamosActivos, usuario?.id]);

  const yaTienePrestamo = (libro: Libro) =>
    librosPrestadosSet.ids.has(libro.id) ||
    (limpiarIsbn(libro.isbn) !== "" &&
      librosPrestadosSet.isbns.has(limpiarIsbn(libro.isbn)));

  const handleChangeBusqueda = (texto: string) => {
    setBusqueda(texto);
  };

  const handleSelectCategoria = (categoriaKey: string) => {
    setCategoriaSeleccionada((prev) =>
      normalizarTexto(prev) === normalizarTexto(categoriaKey)
        ? "Todas"
        : categoriaKey
    );
  };

  const handleSelectLibro = (libro: Libro) => {
    if (yaTienePrestamo(libro)) {
      Alert.alert(
        "Préstamo activo",
        `Ya tienes "${libro.titulo}" en préstamo activo. Debes devolverlo antes de solicitar otro ejemplar.`,
        [
          { text: "Cerrar", style: "cancel" },
          {
            text: "Ver mis préstamos",
            onPress: () => irAMisPrestamos(navigation),
          },
        ]
      );
      return;
    }

    navigation.navigate("Detalle", {
      libro: {
        ...libro,
        portada: libro.portada || portadasResueltas[libro.id],
      },
    });
  };

  // Las 4 categorías base + categorías de la API + extras con imagen propia sin repetir
  const categoriasCarrusel = useMemo(() => {
    const mapa = new Map<string, CategoriaItem>();
    const imagenesUsadas = new Set<ImageSourcePropType>();
    let indiceExtra = 0;

    CATEGORIAS_FIGMA.forEach((c) => {
      mapa.set(normalizarTexto(c.key), c);
      if (c.image) imagenesUsadas.add(c.image);
    });

    libros.forEach((libro) => {
      if (libro.categoria) {
        const nombre = libro.categoria.trim();
        const keyNorm = normalizarTexto(nombre);
        if (keyNorm && !mapa.has(keyNorm)) {
          mapa.set(
            keyNorm,
            crearVisualCategoria(nombre, imagenesUsadas, indiceExtra++)
          );
        }
      }
    });

    const extrasPorDefecto = [
      "Programación",
      "Software",
      "Historia",
      "Matemáticas",
      "Física",
      "Diseño",
    ];
    extrasPorDefecto.forEach((nombreExtra) => {
      const keyNorm = normalizarTexto(nombreExtra);
      if (!mapa.has(keyNorm)) {
        mapa.set(
          keyNorm,
          crearVisualCategoria(nombreExtra, imagenesUsadas, indiceExtra++)
        );
      }
    });

    return Array.from(mapa.values());
  }, [libros]);

  const librosFiltrados = useMemo(() => {
    const query = normalizarTexto(busqueda);
    const cat = normalizarTexto(categoriaSeleccionada);

    return libros.filter((libro) => {
      const coincideTexto =
        !query ||
        normalizarTexto(libro.titulo || "").includes(query) ||
        normalizarTexto(libro.autor || "").includes(query);

      const catLibro = normalizarTexto(libro.categoria || "");
      const coincideCategoria =
        cat === "todas" ||
        catLibro === cat ||
        (cat === "programacion" && catLibro.includes("prog")) ||
        (cat === "tecnologia" && catLibro.includes("software")) ||
        (cat === "software" && catLibro.includes("tecnolog")) ||
        (cat === "matematicas" && catLibro.includes("mat")) ||
        (cat === "fisica" && catLibro.includes("fis")) ||
        (cat === "diseno" && catLibro.includes("dise"));

      return coincideTexto && coincideCategoria;
    });
  }, [libros, busqueda, categoriaSeleccionada]);

  const filasCatalogo: CatalogRow[] = useMemo(() => {
    const hayFiltroActivo =
      busqueda.trim() !== "" || categoriaSeleccionada !== "Todas";

    if (hayFiltroActivo) {
      if (librosFiltrados.length === 0) return [];
      const tituloFiltro =
        categoriaSeleccionada !== "Todas"
          ? `Categoría: ${categoriaSeleccionada}`
          : "Resultados de búsqueda";

      return [
        {
          id: "sec-resultados",
          type: "section",
          title: tituloFiltro,
          count: librosFiltrados.length,
        },
        ...librosFiltrados.map((book) => ({
          id: `res-${book.id}`,
          type: "book" as const,
          book,
        })),
      ];
    }

    if (libros.length === 0) return [];

    const recomendados = libros.filter((l) => l.stockDisponible > 0).slice(0, 2);
    const recomendadosFinal =
      recomendados.length > 0 ? recomendados : libros.slice(0, 2);

    const populares =
      libros.length > 2 ? libros.slice(2, 5) : libros.slice(0, 2);

    return [
      { id: "sec-rec", type: "section", title: "Recomendados" },
      ...recomendadosFinal.map((book) => ({
        id: `rec-${book.id}`,
        type: "book" as const,
        book,
      })),
      { id: "sec-pop", type: "section", title: "Populares" },
      ...populares.map((book) => ({
        id: `pop-${book.id}`,
        type: "book" as const,
        book,
      })),
      {
        id: "sec-all",
        type: "section",
        title: "Todo el Catálogo",
        count: libros.length,
      },
      ...libros.map((book) => ({
        id: `all-${book.id}`,
        type: "book" as const,
        book,
      })),
    ];
  }, [libros, librosFiltrados, busqueda, categoriaSeleccionada]);

  const primerNombre = usuario?.nombre
    ? usuario.nombre.trim().split(" ")[0]
    : "Estudiante";

  const iniciales = usuario?.nombre
    ? usuario.nombre
        .trim()
        .split(" ")
        .slice(0, 2)
        .map((p: string) => p[0]?.toUpperCase())
        .join("")
    : "U";

  const renderHeaderCatalogo = () => {
    const hayBusqueda = busqueda.trim() !== "";

    return (
      <View>
        {!hayBusqueda && (
          <View style={styles.promoBannerWrapper}>
            <Image
              source={BANNER_LEE}
              style={styles.promoBannerImage}
              resizeMode="cover"
            />
          </View>
        )}

        <View style={styles.categoriesHeader}>
          <Text style={styles.sectionTitle}>Categorías</Text>
          {categoriaSeleccionada !== "Todas" && (
            <Pressable onPress={() => setCategoriaSeleccionada("Todas")}>
              <Text style={styles.clearFilterText}>Ver todas</Text>
            </Pressable>
          )}
        </View>

        <FlatList
          data={categoriasCarrusel}
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => normalizarTexto(item.key)}
          onScroll={(e) => {
            const x = e.nativeEvent.contentOffset.x;
            const maxScroll = Math.max(
              categoriasCarrusel.length * (TILE_SIZE + TILE_GAP) -
                TILE_GAP -
                (SCREEN_WIDTH - HORIZONTAL_PADDING * 2),
              1
            );
            const progreso = x / maxScroll;
            if (progreso < 0.33) setDotActivo(0);
            else if (progreso < 0.72) setDotActivo(1);
            else setDotActivo(2);
          }}
          scrollEventThrottle={16}
          renderItem={({ item, index }) => {
            const activa =
              normalizarTexto(categoriaSeleccionada) ===
              normalizarTexto(item.key);
            const esUltimo = index === categoriasCarrusel.length - 1;

            return (
              <Pressable
                onPress={() => handleSelectCategoria(item.key)}
                style={[
                  styles.categoryItem,
                  { marginRight: esUltimo ? 0 : TILE_GAP },
                ]}
              >
                <View
                  style={[
                    styles.categoryImageBox,
                    activa && styles.categoryImageBoxActive,
                  ]}
                >
                  {item.image ? (
                    <Image
                      source={item.image}
                      style={styles.categoryImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <LinearGradient
                      colors={item.colors}
                      style={styles.categoryIconBox}
                    >
                      <Ionicons name={item.icon} size={30} color="#FFFFFF" />
                    </LinearGradient>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.categoryLabel,
                    activa && styles.categoryLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          }}
        />

        <View style={styles.dotsRow}>
          {[0, 1, 2].map((idx) => (
            <View
              key={idx}
              style={[styles.dot, dotActivo === idx && styles.dotActive]}
            />
          ))}
        </View>
      </View>
    );
  };

  const renderLibroCard = (item: Libro) => {
    const disponible = item.stockDisponible > 0;
    const yaLoTiene = yaTienePrestamo(item);
    const puedePress = disponible || yaLoTiene;

    return (
      <Pressable
        onPress={() => handleSelectLibro(item)}
        style={({ pressed }) => [
          styles.bookCard,
          pressed && styles.cardPressed,
        ]}
      >
        <View style={styles.bookRow}>
          <PortadaLibro
            libro={item}
            onResuelta={(libroId, url) => {
              setPortadasResueltas((prev) =>
                prev[libroId] === url ? prev : { ...prev, [libroId]: url }
              );
            }}
          />

          <View style={styles.bookInfo}>
            <Text numberOfLines={2} style={styles.bookTitle}>
              {item.titulo}
            </Text>
            <Text numberOfLines={1} style={styles.bookAuthor}>
              {item.autor}
            </Text>

            <View style={styles.metaRow}>
              <Text numberOfLines={1} style={styles.metaText}>
                {item.categoria} • ISBN: {item.isbn}
              </Text>
            </View>

            <View style={styles.badgesRow}>
              <View
                style={[
                  styles.stockBadge,
                  disponible ? styles.stockAvailable : styles.stockEmpty,
                ]}
              >
                <View
                  style={[
                    styles.stockDot,
                    { backgroundColor: disponible ? "#1B873F" : "#B00020" },
                  ]}
                />
                <Text
                  style={[
                    styles.stockText,
                    { color: disponible ? "#1B7A3D" : "#B00020" },
                  ]}
                >
                  {disponible
                    ? `Disponible (${item.stockDisponible})`
                    : "Agotado (0)"}
                </Text>
              </View>

              {yaLoTiene && (
                <View style={styles.activeLoanTag}>
                  <Ionicons name="bookmark" size={12} color="#9E0B33" />
                  <Text style={styles.activeLoanTagText}>En tu préstamo</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => handleSelectLibro(item)}
          disabled={!puedePress}
          style={({ pressed }) => [
            styles.loanButton,
            yaLoTiene
              ? styles.loanButtonOwned
              : !disponible && styles.loanButtonDisabled,
            pressed && puedePress && styles.buttonPressed,
          ]}
        >
          <Text
            style={[
              styles.loanButtonText,
              yaLoTiene && styles.loanButtonOwnedText,
            ]}
          >
            {yaLoTiene
              ? "Ya tienes este libro"
              : disponible
              ? "Solicitar Préstamo"
              : "Sin ejemplares disponibles"}
          </Text>
        </Pressable>
      </Pressable>
    );
  };

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const altoReal = e.nativeEvent.layout.height;
        if (altoReal > bgHeight) {
          setBgHeight(altoReal);
        }
      }}
    >
      <Image
        source={CATALOG_BG}
        style={[
          styles.backgroundImage,
          { height: Math.max(bgHeight, SCREEN_WIDTH * BG_RATIO) },
        ]}
        resizeMode="cover"
      />

      <View style={styles.stickyHeader}>
        <View style={styles.topRow}>
          <View style={styles.greetingCol}>
            <Text style={styles.greetingText}>Hola, {primerNombre} 👋</Text>
            <Text style={styles.greetingSub}>Explora nuestro catálogo</Text>
          </View>

          <View style={styles.topRightActions}>
            {usuario?.rol === "ADMIN" && (
              <Pressable
                onPress={() => navigation.navigate("PanelAdmin")}
                style={styles.adminPill}
              >
                <Ionicons name="shield-checkmark" size={14} color="#FFFFFF" />
                <Text style={styles.adminPillText}>Admin</Text>
              </Pressable>
            )}

            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{iniciales}</Text>
            </View>
          </View>
        </View>

        <View style={styles.searchBar}>
          <Ionicons
            name="search-outline"
            size={20}
            color="#7E6B72"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar libros..."
            placeholderTextColor="#8B7A80"
            value={busqueda}
            onChangeText={handleChangeBusqueda}
            returnKeyType="search"
          />
          {busqueda !== "" && (
            <Pressable onPress={() => setBusqueda("")} hitSlop={8}>
              <Ionicons name="close-circle" size={19} color="#9B868D" />
            </Pressable>
          )}
        </View>
      </View>

      {cargando ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#BD032D" />
          <Text style={styles.loadingText}>Cargando catálogo...</Text>
        </View>
      ) : error !== "" ? (
        <View style={styles.centerBox}>
          <Ionicons name="cloud-offline-outline" size={44} color="#BD032D" />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={() => cargarLibros()}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filasCatalogo}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeaderCatalogo()}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={() => cargarLibros(true)}
              colors={["#BD032D"]}
              tintColor="#BD032D"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="search" size={40} color="#9E7E89" />
              <Text style={styles.emptyTitle}>No hay libros disponibles</Text>
              <Text style={styles.emptySubtitle}>
                Prueba cambiando tu búsqueda o categoría.
              </Text>
              {(busqueda !== "" || categoriaSeleccionada !== "Todas") && (
                <Pressable
                  onPress={() => {
                    setBusqueda("");
                    setCategoriaSeleccionada("Todas");
                  }}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Limpiar filtros</Text>
                </Pressable>
              )}
            </View>
          }
          renderItem={({ item }) => {
            if (item.type === "section") {
              return (
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>{item.title}</Text>
                  {typeof item.count === "number" && (
                    <Text style={styles.sectionCount}>
                      {item.count} {item.count === 1 ? "libro" : "libros"}
                    </Text>
                  )}
                </View>
              );
            }

            return renderLibroCard(item.book);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FCEAF0",
    overflow: "hidden",
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
  },
  stickyHeader: {
    paddingTop: Platform.OS === "android" ? 40 : 54,
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingBottom: 14,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  greetingCol: {
    flex: 1,
  },
  greetingText: {
    fontSize: 25,
    fontWeight: "800",
    color: "#B41842",
  },
  greetingSub: {
    fontSize: 15,
    fontWeight: "700",
    color: "#2E151E",
    marginTop: 2,
  },
  topRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  adminPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#8B0022",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 4,
  },
  adminPillText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#E89BB5",
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
  },
  avatarText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#9C0029",
  },
  searchBar: {
    height: 48,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#2E151E",
  },
  listContent: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingBottom: 130,
  },
  promoBannerWrapper: {
    width: "100%",
    height: 162,
    borderRadius: 20,
    overflow: "hidden",
    marginTop: 4,
    marginBottom: 20,
    backgroundColor: "#9C0029",
    shadowColor: "#7A001E",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  promoBannerImage: {
    width: "100%",
    height: "100%",
  },
  categoriesHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  clearFilterText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#BD032D",
  },
  categoryItem: {
    width: TILE_SIZE,
    alignItems: "center",
  },
  categoryImageBox: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: 18,
    overflow: "hidden",
  },
  categoryImageBoxActive: {
    borderWidth: 2.5,
    borderColor: "#BD032D",
    transform: [{ scale: 1.03 }],
  },
  categoryImage: {
    width: "100%",
    height: "100%",
    transform: [{ scale: 1.2 }],
  },
  categoryIconBox: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  categoryLabel: {
    marginTop: 7,
    fontSize: 12.5,
    fontWeight: "600",
    color: "#3F262E",
    textAlign: "center",
  },
  categoryLabelActive: {
    color: "#BD032D",
    fontWeight: "800",
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 12,
    marginBottom: 6,
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#E0AEBE",
  },
  dotActive: {
    width: 18,
    backgroundColor: "#BD032D",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 16,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#2E151E",
  },
  sectionCount: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7E6B72",
  },
  bookCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 15,
    marginBottom: 14,
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardPressed: {
    opacity: 0.96,
  },
  bookRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  bookCover: {
    width: 88,
    height: 122,
    borderRadius: 10,
    backgroundColor: "#F3DDE5",
  },
  bookCoverFallback: {
    width: 88,
    height: 122,
    borderRadius: 10,
    padding: 8,
    justifyContent: "space-between",
    alignItems: "center",
    overflow: "hidden",
  },
  bookSpine: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 7,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  bookCoverTitle: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  bookInfo: {
    flex: 1,
    paddingLeft: 14,
  },
  bookTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#2E151E",
    marginBottom: 3,
  },
  bookAuthor: {
    fontSize: 13.5,
    color: "#6E5860",
    marginBottom: 6,
  },
  metaRow: {
    marginBottom: 8,
  },
  metaText: {
    fontSize: 11.5,
    color: "#8E7A80",
    fontWeight: "600",
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  stockBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  stockAvailable: {
    backgroundColor: "#DCF4E4",
  },
  stockEmpty: {
    backgroundColor: "#FFE4E9",
  },
  stockDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stockText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  activeLoanTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FCEAF0",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  activeLoanTagText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9E0B33",
  },
  loanButton: {
    marginTop: 12,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#9E0B33",
    justifyContent: "center",
    alignItems: "center",
  },
  loanButtonDisabled: {
    backgroundColor: "#CBB8BF",
  },
  loanButtonOwned: {
    backgroundColor: "#FCEAF0",
    borderWidth: 1.5,
    borderColor: "#9E0B33",
  },
  loanButtonText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "700",
  },
  loanButtonOwnedText: {
    color: "#9E0B33",
  },
  buttonPressed: {
    opacity: 0.88,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6E5860",
    fontWeight: "600",
  },
  errorText: {
    marginTop: 10,
    fontSize: 14,
    color: "#B00020",
    textAlign: "center",
    fontWeight: "600",
  },
  retryButton: {
    marginTop: 14,
    backgroundColor: "#BD032D",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: "700",
    color: "#2E151E",
  },
  emptySubtitle: {
    marginTop: 4,
    fontSize: 13.5,
    color: "#7E6B72",
    textAlign: "center",
  },
});