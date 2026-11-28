import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiFetch } from "../services/api";

const PRESTAMOS_FONDO = require("../../assets/prestamos-fondo.png"); // <-- cambia aquí por el nombre exacto de tu archivo

const { width: SCREEN_WIDTH, height: INITIAL_HEIGHT } = Dimensions.get("window");
const BG_ASSET =
  typeof Image.resolveAssetSource === "function"
    ? Image.resolveAssetSource(PRESTAMOS_FONDO)
    : null;
const BG_RATIO =
  BG_ASSET?.width && BG_ASSET?.height ? BG_ASSET.height / BG_ASSET.width : 2.1;

type Prestamo = {
  loanId: number;
  libro: string;
  autor: string;
  isbn: string;
  fechaPrestamo: string;
  fechaDevolucionEstimada: string;
  estatus: string;
  vencido?: boolean;
  portada?: string;
};

const forzarHttps = (url?: string) =>
  url ? url.trim().replace(/^http:\/\//i, "https://") : "";

const limpiarIsbn = (isbn?: string) =>
  (isbn || "").replace(/[^0-9Xx]/g, "").toUpperCase();

const formatearFechaVisual = (fecha?: string) => {
  if (!fecha) return "--";
  const limpia = fecha.trim().split("T")[0];
  const matchISO = limpia.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (matchISO) {
    const [, yyyy, mm, dd] = matchISO;
    return `${dd}/${mm}/${yyyy}`;
  }
  return limpia;
};

// Caché en memoria para portadas de préstamos
const portadaPrestamoCache = new Map<string, string | null>();

async function buscarPortadaGoogleBooks(
  isbnRaw: string,
  titulo: string,
  autor: string
): Promise<string | null> {
  const isbn = limpiarIsbn(isbnRaw);
  const consultas: string[] = [];

  if (isbn.length >= 10) {
    consultas.push(`isbn:${isbn}`);
  }
  if (titulo) {
    const qTitulo = `intitle:${encodeURIComponent(titulo.trim())}`;
    const qAutor = autor ? `+inauthor:${encodeURIComponent(autor.trim())}` : "";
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

function PortadaPrestamo({ item }: { item: Prestamo }) {
  const portadaApi = forzarHttps(item.portada);
  const isbn = limpiarIsbn(item.isbn);
  const cacheKey = `${isbn || item.libro}-${item.autor}`;

  const [uriActual, setUriActual] = useState<string | null>(() => {
    if (portadaApi) return portadaApi;
    if (portadaPrestamoCache.has(cacheKey)) {
      return portadaPrestamoCache.get(cacheKey) || null;
    }
    return isbn.length >= 10
      ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`
      : null;
  });

  const [etapa, setEtapa] = useState<"openlibrary" | "google" | "done">(() => {
    if (portadaApi || portadaPrestamoCache.has(cacheKey)) {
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

    if (portadaPrestamoCache.has(cacheKey)) {
      setUriActual(portadaPrestamoCache.get(cacheKey) || null);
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
      buscarPortadaGoogleBooks(item.isbn, item.libro, item.autor).then((url) => {
        if (cancelado) return;
        portadaPrestamoCache.set(cacheKey, url);
        setUriActual(url);
        setEtapa("done");
      });
    }

    return () => {
      cancelado = true;
    };
  }, [cacheKey, etapa, isbn, item.autor, item.isbn, item.libro, portadaApi]);

  const manejarError = () => {
    if (etapa === "openlibrary") {
      setUriActual(null);
      setEtapa("google");
    } else {
      portadaPrestamoCache.set(cacheKey, null);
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
          if (!portadaApi && !portadaPrestamoCache.has(cacheKey)) {
            portadaPrestamoCache.set(cacheKey, uriActual);
          }
        }}
        onError={manejarError}
      />
    );
  }

  return (
    <LinearGradient
      colors={["#1B243B", "#31102F", "#7A001E"]}
      style={styles.bookCoverFallback}
    >
      <View style={styles.bookSpine} />
      <Ionicons name="book-outline" size={24} color="#FAD4E2" />
      <Text numberOfLines={3} style={styles.bookCoverTitle}>
        {item.libro}
      </Text>
    </LinearGradient>
  );
}

export default function LoansScreen({ navigation }: any) {
  const [prestamos, setPrestamos] = useState<Prestamo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState("");
  const [bgHeight, setBgHeight] = useState(INITIAL_HEIGHT);

  const cargarPrestamos = useCallback(async (esRefresh = false) => {
    try {
      setError("");
      if (esRefresh) {
        setRefrescando(true);
      } else {
        setCargando(true);
      }

      const respuesta = await apiFetch("/api/loans/books");
      setPrestamos(Array.isArray(respuesta) ? respuesta : []);
    } catch (err: any) {
      setError(err?.message || "No se pudieron cargar tus préstamos");
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    cargarPrestamos();
  }, [cargarPrestamos]);

  // Recarga automáticamente cada vez que el usuario entra a la pestaña
  useEffect(() => {
    if (!navigation?.addListener) return;
    const unsubscribe = navigation.addListener("focus", () => {
      cargarPrestamos(true);
    });
    return unsubscribe;
  }, [navigation, cargarPrestamos]);

  const obtenerEstiloEstatus = (item: Prestamo) => {
    const raw = (item.estatus || "").trim().toUpperCase();
    const esDevuelto = raw.includes("DEVUELT");
    const esVencido = Boolean(item.vencido) && !esDevuelto;

    if (esVencido) {
      return {
        texto: "VENCIDO",
        bg: "#FFE0E6",
        color: "#B00020",
      };
    }

    if (esDevuelto) {
      return {
        texto: raw || "DEVUELTO",
        bg: "#EAE6EE",
        color: "#3A333E",
      };
    }

    return {
      texto: raw || "PRÉSTADO",
      bg: "#D3ECD5",
      color: "#2E5B34",
    };
  };

  const renderPrestamoCard = ({ item }: { item: Prestamo }) => {
    const estado = obtenerEstiloEstatus(item);

    return (
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <PortadaPrestamo item={item} />

          <View style={styles.cardContent}>
            <Text numberOfLines={2} style={styles.bookTitle}>
              {item.libro}
            </Text>
            <Text numberOfLines={1} style={styles.bookAuthor}>
              {item.autor}
            </Text>

            <Text style={styles.dateText}>
              Préstamo: {formatearFechaVisual(item.fechaPrestamo)}
            </Text>
            <Text style={styles.dateText}>
              Límite: {formatearFechaVisual(item.fechaDevolucionEstimada)}
            </Text>

            <View style={[styles.statusBadge, { backgroundColor: estado.bg }]}>
              <Text style={[styles.statusText, { color: estado.color }]}>
                {estado.texto}
              </Text>
            </View>
          </View>
        </View>
      </View>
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
        source={PRESTAMOS_FONDO}
        style={[
          styles.backgroundImage,
          { height: Math.max(bgHeight, SCREEN_WIDTH * BG_RATIO) },
        ]}
        resizeMode="cover"
      />

      {/* Cabecera centrada igual a Figma */}
      <View style={styles.header}>
        <Ionicons name="book" size={38} color="#9E0B33" />
        <Text style={styles.headerTitle}>Mis Préstamos</Text>
        <Text style={styles.headerSubtitle}>Controla tus lecturas</Text>
      </View>

      {cargando && prestamos.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#BD032D" />
          <Text style={styles.loadingText}>Cargando préstamos...</Text>
        </View>
      ) : error !== "" && prestamos.length === 0 ? (
        <View style={styles.centerBox}>
          <Ionicons name="cloud-offline-outline" size={44} color="#BD032D" />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={() => cargarPrestamos()}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={prestamos}
          keyExtractor={(item, index) =>
            String(item.loanId ?? `${item.isbn}-${index}`)
          }
          renderItem={renderPrestamoCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={() => cargarPrestamos(true)}
              colors={["#BD032D"]}
              tintColor="#BD032D"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="book-outline" size={44} color="#9E7E89" />
              <Text style={styles.emptyTitle}>
                Aún no tienes préstamos registrados
              </Text>
              <Text style={styles.emptySubtitle}>
                Explora el catálogo para solicitar tu primer libro.
              </Text>
            </View>
          }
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
  header: {
    paddingTop: Platform.OS === "android" ? 42 : 56,
    paddingBottom: 16,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  headerTitle: {
    marginTop: 6,
    fontSize: 25,
    fontWeight: "800",
    color: "#A91038",
  },
  headerSubtitle: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: "700",
    color: "#2E151E",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 120,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  bookCover: {
    width: 84,
    height: 118,
    borderRadius: 8,
    backgroundColor: "#F3DDE5",
  },
  bookCoverFallback: {
    width: 84,
    height: 118,
    borderRadius: 8,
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
  cardContent: {
    flex: 1,
    paddingLeft: 16,
  },
  bookTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#2E151E",
    marginBottom: 2,
  },
  bookAuthor: {
    fontSize: 14,
    color: "#6E5860",
    marginBottom: 10,
  },
  dateText: {
    fontSize: 13.5,
    color: "#4B3840",
    lineHeight: 20,
  },
  statusBadge: {
    alignSelf: "flex-end",
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 18,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: "800",
    letterSpacing: 0.4,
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
    paddingVertical: 50,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: "700",
    color: "#2E151E",
    textAlign: "center",
  },
  emptySubtitle: {
    marginTop: 4,
    fontSize: 13.5,
    color: "#7E6B72",
    textAlign: "center",
  },
});