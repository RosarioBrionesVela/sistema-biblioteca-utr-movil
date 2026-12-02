import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as SecureStore from "expo-secure-store";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch } from "../services/api";

const DETALLE_FONDO = require("../../assets/detalle-fondo.png");
const DETALLE_HEADER = require("../../assets/detalle-header.png");

const { width: SCREEN_WIDTH, height: INITIAL_HEIGHT } = Dimensions.get("window");

const FONDO_ASSET =
  typeof Image.resolveAssetSource === "function"
    ? Image.resolveAssetSource(DETALLE_FONDO)
    : null;
const FONDO_RATIO =
  FONDO_ASSET?.width && FONDO_ASSET?.height
    ? FONDO_ASSET.height / FONDO_ASSET.width
    : 2.1;

const HEADER_ASSET =
  typeof Image.resolveAssetSource === "function"
    ? Image.resolveAssetSource(DETALLE_HEADER)
    : null;
const HEADER_RATIO =
  HEADER_ASSET?.width && HEADER_ASSET?.height
    ? HEADER_ASSET.height / HEADER_ASSET.width
    : 0.75;

const MESES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIAS_SEMANA = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

const formatearDateAISO = (fecha: Date) => {
  const year = fecha.getFullYear();
  const month = String(fecha.getMonth() + 1).padStart(2, "0");
  const day = String(fecha.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatearFechaISO = (diasExtra: number) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + diasExtra);
  return formatearDateAISO(fecha);
};

const normalizarFechaParaApi = (valor: string): string | null => {
  const limpio = valor.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    return limpio;
  }
  const matchDMY = limpio.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (matchDMY) {
    const [, dd, mm, yyyy] = matchDMY;
    return `${yyyy}-${mm}-${dd}`;
  }
  return null;
};

const limpiarIsbn = (isbn?: string) =>
  (isbn || "").replace(/[^0-9Xx]/g, "").toUpperCase();

const normalizarClaveRuta = (texto: string) =>
  texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "");

const irAMisPrestamos = (nav: any) => {
  if (!nav) return;
  const nombresTabPrestamos = ["prestamos", "misprestamos", "loans"];
  const esRutaPrestamos = (name: string) =>
    nombresTabPrestamos.includes(normalizarClaveRuta(name));

  let current: any = nav;
  while (current) {
    const state = current.getState?.();
    const routeNames: string[] = state?.routeNames || [];

    const matchDirecto = routeNames.find(esRutaPrestamos);
    if (matchDirecto) {
      if (current !== nav) {
        nav.popToTop?.();
      }
      current.navigate(matchDirecto);
      return;
    }

    const routes: any[] = state?.routes || [];
    for (const r of routes) {
      const nestedNames: string[] = r?.state?.routeNames || [];
      const matchAnidado = nestedNames.find(esRutaPrestamos);
      if (matchAnidado) {
        current.navigate(r.name, { screen: matchAnidado });
        return;
      }
    }

    current = current.getParent?.();
  }

  nav.navigate("Principal", { screen: "Préstamos" });
};

export default function DetailScreen({ route, navigation }: any) {
  const { libro } = route.params;

  const hoy = useMemo(() => new Date(), []);
  const hoyISO = useMemo(() => formatearDateAISO(hoy), [hoy]);

  const [fechaDevolucion, setFechaDevolucion] = useState("");
  const [mostrarCalendario, setMostrarCalendario] = useState(false);
  const [mesCalendario, setMesCalendario] = useState(() => ({
    year: hoy.getFullYear(),
    month: hoy.getMonth(),
  }));
  const [usuario, setUsuario] = useState<any>(null);
  const [yaTienePrestamo, setYaTienePrestamo] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [bgHeight, setBgHeight] = useState(INITIAL_HEIGHT);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      try {
        const [userJson, prestamosResp] = await Promise.all([
          SecureStore.getItemAsync("usuario"),
          apiFetch("/api/loans/books?estatus=PRESTADO").catch(() => []),
        ]);

        const userParsed = userJson ? JSON.parse(userJson) : null;
        if (userParsed) {
          setUsuario(userParsed);
        }

        if (Array.isArray(prestamosResp)) {
          const isbnLibro = limpiarIsbn(libro?.isbn);
          const activo = prestamosResp.some((p: any) => {
            const estatus = (p?.estatus || "").trim().toUpperCase();
            if (estatus.includes("DEVUELT")) return false;
            if (userParsed?.id && p?.userId && p.userId !== userParsed.id) {
              return false;
            }
            const isbnPrestamo = limpiarIsbn(p?.isbn);
            return (
              p?.bookId === libro?.id ||
              (isbnLibro !== "" && isbnPrestamo === isbnLibro)
            );
          });
          setYaTienePrestamo(activo);
        }
      } catch {
        // Ignora error local
      }
    };
    cargarDatosIniciales();
  }, [libro?.id, libro?.isbn]);

  const semanasCalendario = useMemo(() => {
    const { year, month } = mesCalendario;
    const primerDia = new Date(year, month, 1).getDay(); // 0=Dom .. 6=Sáb
    const offsetLunes = (primerDia + 6) % 7;
    const diasEnMes = new Date(year, month + 1, 0).getDate();

    const celdas: (number | null)[] = [];
    for (let i = 0; i < offsetLunes; i++) celdas.push(null);
    for (let d = 1; d <= diasEnMes; d++) celdas.push(d);
    while (celdas.length % 7 !== 0) celdas.push(null);

    const filas: (number | null)[][] = [];
    for (let i = 0; i < celdas.length; i += 7) {
      filas.push(celdas.slice(i, i + 7));
    }
    return filas;
  }, [mesCalendario]);

  const fechaSeleccionadaISO = normalizarFechaParaApi(fechaDevolucion);

  const abrirCalendario = () => {
    if (cargando) return;
    if (fechaSeleccionadaISO) {
      const [yyyy, mm] = fechaSeleccionadaISO.split("-").map(Number);
      if (yyyy && mm) {
        setMesCalendario({ year: yyyy, month: mm - 1 });
      }
    } else {
      setMesCalendario({ year: hoy.getFullYear(), month: hoy.getMonth() });
    }
    setMostrarCalendario(true);
  };

  const cambiarMes = (delta: number) => {
    setMesCalendario((prev) => {
      const nueva = new Date(prev.year, prev.month + delta, 1);
      return { year: nueva.getFullYear(), month: nueva.getMonth() };
    });
  };

  const puedeIrMesAnterior =
    mesCalendario.year > hoy.getFullYear() ||
    (mesCalendario.year === hoy.getFullYear() &&
      mesCalendario.month > hoy.getMonth());

  const handleSeleccionarDiaCalendario = (dia: number) => {
    const mm = String(mesCalendario.month + 1).padStart(2, "0");
    const dd = String(dia).padStart(2, "0");
    const fechaISO = `${mesCalendario.year}-${mm}-${dd}`;
    if (fechaISO < hoyISO) return;

    if (error) setError("");
    setFechaDevolucion(fechaISO);
    setMostrarCalendario(false);
  };

  const handleChangeFecha = (texto: string) => {
    if (error) setError("");
    setFechaDevolucion(texto);
  };

  const handleSelectDias = (dias: number) => {
    if (error) setError("");
    setFechaDevolucion(formatearFechaISO(dias));
  };

  const mostrarAlertPrestamoActivo = () => {
    Alert.alert(
      "Préstamo activo",
      `Ya tienes "${libro?.titulo}" en préstamo activo. Debes devolverlo antes de solicitar otro ejemplar.`,
      [
        { text: "Cerrar", style: "cancel" },
        {
          text: "Ver mis préstamos",
          onPress: () => irAMisPrestamos(navigation),
        },
      ]
    );
  };

  const handleSubmit = async () => {
    setError("");

    if (yaTienePrestamo) {
      mostrarAlertPrestamoActivo();
      return;
    }

    if (!fechaDevolucion.trim()) {
      setError("Selecciona o escribe una fecha de devolución");
      return;
    }

    const fechaApi = normalizarFechaParaApi(fechaDevolucion);
    if (!fechaApi) {
      setError("Usa formato AAAA-MM-DD o DD/MM/AAAA");
      return;
    }

    if (fechaApi < hoyISO) {
      setError("La fecha de devolución no puede ser anterior a hoy");
      return;
    }

    try {
      setCargando(true);

      await apiFetch("/api/loans/books", {
        method: "POST",
        body: JSON.stringify({
          bookId: libro.id,
          ...(usuario?.id ? { userId: usuario.id } : {}),
          fechaDevolucionEstimada: fechaApi,
        }),
      });

      setYaTienePrestamo(true);

      Alert.alert(
        "Préstamo confirmado",
        "Tu solicitud de préstamo fue registrada correctamente.",
        [
          {
            text: "Ver mis préstamos",
            onPress: () => irAMisPrestamos(navigation),
          },
        ]
      );
    } catch (err: any) {
      const msg = err?.message || "No se pudo registrar la solicitud de préstamo";
      setError(msg);
      if (
        err?.status === 409 &&
        msg.toLowerCase().includes("préstamo")
      ) {
        setYaTienePrestamo(true);
      }
    } finally {
      setCargando(false);
    }
  };

  const disponible = (libro?.stockDisponible ?? 0) > 0;
  const headerHeight =
    HEADER_RATIO > 1.2
      ? Math.round(bgHeight * 0.36)
      : Math.max(
          Math.round(bgHeight * 0.36),
          Math.round(SCREEN_WIDTH * HEADER_RATIO)
        );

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
      {/* 1. Imagen de fondo de toda la pantalla */}
      <Image
        source={DETALLE_FONDO}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: SCREEN_WIDTH,
          height: Math.max(bgHeight, SCREEN_WIDTH * FONDO_RATIO),
        }}
        resizeMode="cover"
      />

      {/* Botón circular flotante de regreso */}
      <Pressable
        onPress={() => navigation.goBack()}
        disabled={cargando}
        style={({ pressed }) => [
          styles.backButton,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="arrow-back" size={20} color="#8B1D36" />
      </Pressable>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* 2. Imagen de cabecera detrás del libro */}
          <Image
            source={DETALLE_HEADER}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: SCREEN_WIDTH,
              height: headerHeight,
            }}
            resizeMode="cover"
          />

          {/* Portada centrada sobre la cabecera */}
          <View style={styles.coverWrapper}>
            {libro?.portada ? (
              <Image
                source={{ uri: libro.portada }}
                style={styles.coverImage}
                resizeMode="cover"
              />
            ) : (
              <LinearGradient
                colors={["#0F172A", "#1E293B", "#5B0A22"]}
                style={styles.coverFallback}
              >
                <View style={styles.coverSpine} />
                <Ionicons name="book-outline" size={34} color="#FAD4E2" />
                <Text numberOfLines={3} style={styles.coverFallbackTitle}>
                  {libro?.titulo}
                </Text>
                <Text numberOfLines={1} style={styles.coverFallbackAuthor}>
                  {libro?.autor}
                </Text>
              </LinearGradient>
            )}
          </View>

          {/* Datos del libro */}
          <View style={styles.infoSection}>
            <Text style={styles.bookTitle}>{libro?.titulo}</Text>
            <Text style={styles.bookAuthor}>{libro?.autor}</Text>

            <View style={styles.metaRow}>
              <Ionicons name="checkmark-circle" size={16} color="#1B873F" />
              <Text style={styles.metaHighlight}>
                {disponible
                  ? `${libro.stockDisponible} disponibles`
                  : "Sin stock"}
              </Text>
              <Text style={styles.metaMuted}> • ISBN: {libro?.isbn}</Text>
            </View>

            <View style={styles.tagsRow}>
              <View style={styles.tagPill}>
                <Text style={styles.tagText}>
                  {libro?.categoria || "General"}
                </Text>
              </View>
              <View style={styles.tagPill}>
                <Text style={styles.tagText}>Biblioteca UTR</Text>
              </View>
            </View>

            <Text style={styles.descriptionText}>
              {libro?.descripcion ||
                `Ejemplar disponible en la Biblioteca Universitaria UTR. Selecciona la fecha estimada de devolución para confirmar tu préstamo de "${libro?.titulo}".`}
            </Text>

            {yaTienePrestamo && (
              <View style={styles.ownedBanner}>
                <Ionicons name="bookmark" size={18} color="#9E0B33" />
                <Text style={styles.ownedBannerText}>
                  Ya tienes un préstamo activo de este libro.
                </Text>
              </View>
            )}

            {/* Selector de Fecha de devolución estimada */}
            <View style={styles.dateLabelRow}>
              <Ionicons name="calendar-outline" size={18} color="#9E0B33" />
              <Text style={styles.dateLabel}>
                Fecha de devolución estimada
              </Text>
            </View>

            <View style={styles.dateInputWrapper}>
              <Text style={styles.plusPrefix}>+</Text>
              <TextInput
                style={styles.dateInput}
                placeholder="dd/mm/aaaa  o  AAAA-MM-DD"
                placeholderTextColor="#8B7A80"
                value={fechaDevolucion}
                onChangeText={handleChangeFecha}
                keyboardType="numbers-and-punctuation"
                editable={!cargando && !yaTienePrestamo}
              />
              <Pressable
                onPress={abrirCalendario}
                hitSlop={10}
                disabled={cargando || yaTienePrestamo}
                style={styles.calendarIconButton}
              >
                <Ionicons name="calendar-outline" size={22} color="#9E0B33" />
              </Pressable>
            </View>

            <View style={styles.quickDatesRow}>
              {[
                { label: "+3 días", dias: 3 },
                { label: "+7 días", dias: 7 },
                { label: "+14 días", dias: 14 },
              ].map((op) => {
                const fechaOpc = formatearFechaISO(op.dias);
                const activo = fechaDevolucion === fechaOpc;
                return (
                  <Pressable
                    key={op.dias}
                    onPress={() => handleSelectDias(op.dias)}
                    disabled={cargando || yaTienePrestamo}
                    style={[
                      styles.quickDateChip,
                      activo && styles.quickDateChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.quickDateText,
                        activo && styles.quickDateTextActive,
                      ]}
                    >
                      {op.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {error !== "" && (
              <View style={styles.errorBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color="#B00020"
                />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Pressable
              onPress={
                yaTienePrestamo ? () => irAMisPrestamos(navigation) : handleSubmit
              }
              disabled={cargando || (!disponible && !yaTienePrestamo)}
              style={({ pressed }) => [
                styles.buttonShadow,
                pressed &&
                  !cargando &&
                  (disponible || yaTienePrestamo) &&
                  styles.pressed,
                (cargando || (!disponible && !yaTienePrestamo)) &&
                  styles.buttonDisabled,
              ]}
            >
              <LinearGradient
                colors={["#BD032D", "#8B0022"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.confirmButton}
              >
                {cargando ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.confirmButtonText}>
                      Confirmando...
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.confirmButtonText}>
                    {yaTienePrestamo
                      ? "Ver mis préstamos"
                      : disponible
                      ? "Confirmar Préstamo"
                      : "Sin ejemplares disponibles"}
                  </Text>
                )}
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={() => navigation.goBack()}
              disabled={cargando}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal de Calendario para elegir la fecha */}
      <Modal
        visible={mostrarCalendario}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarCalendario(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setMostrarCalendario(false)}
        >
          <Pressable style={styles.calendarCard} onPress={() => {}}>
            <View style={styles.calendarHeader}>
              <Pressable
                onPress={() => cambiarMes(-1)}
                disabled={!puedeIrMesAnterior}
                style={[
                  styles.calendarNavBtn,
                  !puedeIrMesAnterior && styles.calendarNavBtnDisabled,
                ]}
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={puedeIrMesAnterior ? "#9E0B33" : "#C9B8BE"}
                />
              </Pressable>

              <Text style={styles.calendarMonthTitle}>
                {MESES_ES[mesCalendario.month]} {mesCalendario.year}
              </Text>

              <Pressable
                onPress={() => cambiarMes(1)}
                style={styles.calendarNavBtn}
              >
                <Ionicons name="chevron-forward" size={20} color="#9E0B33" />
              </Pressable>
            </View>

            <View style={styles.calendarWeekHeader}>
              {DIAS_SEMANA.map((d) => (
                <Text key={d} style={styles.calendarWeekDay}>
                  {d}
                </Text>
              ))}
            </View>

            {semanasCalendario.map((semana, idxSemana) => (
              <View key={idxSemana} style={styles.calendarWeekRow}>
                {semana.map((dia, idxDia) => {
                  if (!dia) {
                    return (
                      <View key={`empty-${idxDia}`} style={styles.calendarDayCell} />
                    );
                  }

                  const mm = String(mesCalendario.month + 1).padStart(2, "0");
                  const dd = String(dia).padStart(2, "0");
                  const fechaCellISO = `${mesCalendario.year}-${mm}-${dd}`;
                  const esPasado = fechaCellISO < hoyISO;
                  const esHoy = fechaCellISO === hoyISO;
                  const esSeleccionado = fechaCellISO === fechaSeleccionadaISO;

                  return (
                    <Pressable
                      key={fechaCellISO}
                      disabled={esPasado}
                      onPress={() => handleSeleccionarDiaCalendario(dia)}
                      style={[
                        styles.calendarDayCell,
                        esHoy && !esSeleccionado && styles.calendarDayToday,
                        esSeleccionado && styles.calendarDaySelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.calendarDayText,
                          esPasado && styles.calendarDayTextDisabled,
                          esHoy && !esSeleccionado && styles.calendarDayTodayText,
                          esSeleccionado && styles.calendarDayTextSelected,
                        ]}
                      >
                        {dia}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <Pressable
              onPress={() => setMostrarCalendario(false)}
              style={styles.calendarCloseBtn}
            >
              <Text style={styles.calendarCloseText}>Cerrar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "#FFE9F1",
    overflow: "hidden",
  },
  backButton: {
    position: "absolute",
    top: Platform.OS === "android" ? 38 : 52,
    left: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#5C0018",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: Platform.OS === "android" ? 64 : 78,
    paddingBottom: 90,
  },
  coverWrapper: {
    alignItems: "center",
    marginBottom: 18,
  },
  coverImage: {
    width: 145,
    height: 210,
    borderRadius: 12,
    backgroundColor: "#E8CBD6",
    shadowColor: "#4A0014",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 7,
  },
  coverFallback: {
    width: 145,
    height: 210,
    borderRadius: 12,
    padding: 14,
    justifyContent: "space-between",
    alignItems: "center",
    overflow: "hidden",
    shadowColor: "#4A0014",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 7,
  },
  coverSpine: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 10,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  coverFallbackTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  coverFallbackAuthor: {
    color: "#FAD4E2",
    fontSize: 12,
    fontWeight: "600",
  },
  infoSection: {
    paddingHorizontal: 26,
  },
  bookTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: "#2E151E",
    marginBottom: 3,
  },
  bookAuthor: {
    fontSize: 16,
    color: "#5C464E",
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    flexWrap: "wrap",
  },
  metaHighlight: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: "700",
    color: "#2E151E",
  },
  metaMuted: {
    fontSize: 13.5,
    color: "#6E5860",
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  tagPill: {
    backgroundColor: "#EAC1D1",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
  },
  tagText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#4A1C2B",
  },
  descriptionText: {
    fontSize: 14.5,
    lineHeight: 21,
    color: "#3F2A31",
    marginBottom: 18,
  },
  ownedBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9B3C4",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
    gap: 8,
  },
  ownedBannerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "700",
    color: "#9E0B33",
  },
  dateLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  dateLabel: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#2E151E",
  },
  dateInputWrapper: {
    width: "100%",
    height: 54,
    backgroundColor: "#FFFFFF",
    borderRadius: 27,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  plusPrefix: {
    fontSize: 18,
    color: "#9E8D93",
    marginRight: 10,
  },
  dateInput: {
    flex: 1,
    fontSize: 15,
    color: "#2E151E",
  },
  calendarIconButton: {
    paddingLeft: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  quickDatesRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  quickDateChip: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E5B7C7",
  },
  quickDateChipActive: {
    backgroundColor: "#BD032D",
    borderColor: "#BD032D",
  },
  quickDateText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#7A283D",
  },
  quickDateTextActive: {
    color: "#FFFFFF",
  },
  errorBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFE3E8",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 8,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: "#B00020",
    fontSize: 13,
    fontWeight: "600",
  },
  buttonShadow: {
    width: "100%",
    marginTop: 14,
    borderRadius: 28,
    shadowColor: "#7A001E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  confirmButton: {
    height: 54,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  confirmButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cancelButton: {
    alignSelf: "center",
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#9E0B33",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(38, 12, 22, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  calendarCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 18,
    shadowColor: "#4A0014",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 10,
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  calendarNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FCEAF0",
    justifyContent: "center",
    alignItems: "center",
  },
  calendarNavBtnDisabled: {
    backgroundColor: "#F6EFF2",
  },
  calendarMonthTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    color: "#2E151E",
  },
  calendarWeekHeader: {
    flexDirection: "row",
    marginBottom: 8,
  },
  calendarWeekDay: {
    flex: 1,
    textAlign: "center",
    fontSize: 12.5,
    fontWeight: "700",
    color: "#8B6C76",
  },
  calendarWeekRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  calendarDayCell: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  calendarDayToday: {
    borderWidth: 1.5,
    borderColor: "#E09AB0",
  },
  calendarDaySelected: {
    backgroundColor: "#BD032D",
  },
  calendarDayText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2E151E",
  },
  calendarDayTextDisabled: {
    color: "#CFC0C6",
  },
  calendarDayTodayText: {
    color: "#9E0B33",
    fontWeight: "800",
  },
  calendarDayTextSelected: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  calendarCloseBtn: {
    marginTop: 12,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 22,
    borderRadius: 16,
    backgroundColor: "#FCEAF0",
  },
  calendarCloseText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#9E0B33",
  },
});