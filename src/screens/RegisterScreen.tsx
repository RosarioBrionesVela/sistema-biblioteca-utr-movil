import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch } from "../services/api";

const REGISTRO_HERO = require("../../assets/registro-hero.png");
const { width: SCREEN_WIDTH, height: INITIAL_HEIGHT } = Dimensions.get("window");
const HERO_ASSET =
  typeof Image.resolveAssetSource === "function"
    ? Image.resolveAssetSource(REGISTRO_HERO)
    : null;
const HERO_RATIO =
  HERO_ASSET?.width && HERO_ASSET?.height
    ? HERO_ASSET.height / HERO_ASSET.width
    : 0.75;

export default function RegisterScreen({ navigation }: any) {
  const [form, setForm] = useState({
    nombre: "",
    matricula: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [mostrarConfirm, setMostrarConfirm] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [bgHeight, setBgHeight] = useState(INITIAL_HEIGHT);

  const handleChange = (
    campo: "nombre" | "matricula" | "email" | "password" | "confirmPassword",
    valor: string
  ) => {
    if (error) setError("");
    if (mensaje) setMensaje("");
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const irALogin = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("Login");
    }
  };

  const handleSubmit = async () => {
    setError("");
    setMensaje("");

    const nombreLimpio = form.nombre.trim();
    const matriculaLimpia = form.matricula.trim();
    const emailLimpio = form.email.trim();
    const passwordLimpio = form.password.trim();
    const confirmLimpio = form.confirmPassword.trim();

    if (
      !nombreLimpio ||
      !matriculaLimpia ||
      !emailLimpio ||
      !passwordLimpio ||
      !confirmLimpio
    ) {
      setError("Completa todos los campos");
      return;
    }

    if (passwordLimpio !== confirmLimpio) {
      setError("Las contraseñas no coinciden");
      return;
    }

    try {
      setCargando(true);

      const respuesta = await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          nombre: nombreLimpio,
          matricula: matriculaLimpia,
          email: emailLimpio,
          password: passwordLimpio,
          rol: "USER",
        }),
      });

      setMensaje(respuesta?.message || "Usuario registrado correctamente");

      setTimeout(() => {
        irALogin();
      }, 1200);
    } catch (err: any) {
      setError(err?.message || "No se pudo completar el registro");
    } finally {
      setCargando(false);
    }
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
      {/* Cabecera ilustrada anclada arriba (top: 0) */}
      <View style={[styles.heroWrapper, { height: bgHeight * 0.36 }]}>
        <Image
          source={REGISTRO_HERO}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: SCREEN_WIDTH,
            height: Math.max(SCREEN_WIDTH * HERO_RATIO, bgHeight * 0.36),
          }}
          resizeMode="cover"
        />
      </View>

      {/* Botón circular flotante de regreso */}
      <Pressable
        onPress={irALogin}
        disabled={cargando}
        style={({ pressed }) => [
          styles.backButton,
          pressed && styles.buttonPressed,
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
          {/* Espacio transparente sobre la ilustración */}
          <View style={{ height: bgHeight * 0.32 }} />

          {/* Tarjeta principal redondeada */}
          <View style={styles.card}>
            <Text style={styles.title}>Crear Cuenta</Text>
            <Text style={styles.subtitle}>Únete a la biblioteca UTR</Text>

            {/* Nombre completo */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="person-outline"
                size={19}
                color="#7E6B72"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Nombre completo"
                placeholderTextColor="#8B7A80"
                value={form.nombre}
                onChangeText={(texto) => handleChange("nombre", texto)}
                autoCapitalize="words"
                returnKeyType="next"
                editable={!cargando}
              />
            </View>

            {/* Matrícula */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="card-outline"
                size={19}
                color="#7E6B72"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Matrícula"
                placeholderTextColor="#8B7A80"
                value={form.matricula}
                onChangeText={(texto) => handleChange("matricula", texto)}
                autoCapitalize="characters"
                returnKeyType="next"
                editable={!cargando}
              />
            </View>

            {/* Correo institucional */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="mail-outline"
                size={19}
                color="#7E6B72"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Correo institucional"
                placeholderTextColor="#8B7A80"
                value={form.email}
                onChangeText={(texto) => handleChange("email", texto)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                editable={!cargando}
              />
            </View>

            {/* Contraseña */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="lock-closed-outline"
                size={19}
                color="#7E6B72"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Contraseña"
                placeholderTextColor="#8B7A80"
                value={form.password}
                onChangeText={(texto) => handleChange("password", texto)}
                secureTextEntry={!mostrarPassword}
                returnKeyType="next"
                editable={!cargando}
              />
              <Pressable
                onPress={() => setMostrarPassword((prev) => !prev)}
                hitSlop={10}
                disabled={cargando}
              >
                <Ionicons
                  name={mostrarPassword ? "eye-off-outline" : "eye-outline"}
                  size={19}
                  color="#8B7A80"
                />
              </Pressable>
            </View>

            {/* Confirmar contraseña */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="shield-checkmark-outline"
                size={19}
                color="#7E6B72"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Confirmar contraseña"
                placeholderTextColor="#8B7A80"
                value={form.confirmPassword}
                onChangeText={(texto) => handleChange("confirmPassword", texto)}
                secureTextEntry={!mostrarConfirm}
                returnKeyType="done"
                editable={!cargando}
                onSubmitEditing={handleSubmit}
              />
              <Pressable
                onPress={() => setMostrarConfirm((prev) => !prev)}
                hitSlop={10}
                disabled={cargando}
              >
                <Ionicons
                  name={mostrarConfirm ? "eye-off-outline" : "eye-outline"}
                  size={19}
                  color="#8B7A80"
                />
              </Pressable>
            </View>

            {/* Mensaje de error */}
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

            {/* Mensaje de éxito */}
            {mensaje !== "" && (
              <View style={styles.successBox}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color="#1B6E35"
                />
                <Text style={styles.successText}>{mensaje}</Text>
              </View>
            )}

            {/* Botón Registrarse */}
            <Pressable
              onPress={handleSubmit}
              disabled={cargando}
              style={({ pressed }) => [
                styles.buttonShadow,
                pressed && !cargando && styles.buttonPressed,
                cargando && styles.buttonDisabled,
              ]}
            >
              <LinearGradient
                colors={["#C40331", "#8B0022"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitButton}
              >
                {cargando ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Registrando...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonContent}>
                    <View style={styles.buttonSideSpacer} />
                    <Text style={styles.submitButtonText}>Registrarse</Text>
                    <Ionicons
                      name="arrow-forward"
                      size={20}
                      color="#FFFFFF"
                      style={styles.buttonArrow}
                    />
                  </View>
                )}
              </LinearGradient>
            </Pressable>

            {/* Link a Iniciar sesión */}
            <Pressable
              onPress={irALogin}
              disabled={cargando}
              style={styles.loginLinkWrapper}
            >
              <Text style={styles.loginPrompt}>
                ¿Ya tienes cuenta?{" "}
                <Text style={styles.loginHighlight}>Inicia sesión</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "#FDF7F9",
  },
  heroWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FAD4E2",
    overflow: "hidden",
  },
  backButton: {
    position: "absolute",
    top: Platform.OS === "android" ? 36 : 52,
    left: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  scrollContent: {
    flexGrow: 1,
  },
  card: {
    flex: 1,
    backgroundColor: "#FDF7F9",
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 22,
    paddingHorizontal: 28,
    paddingBottom: 26,
    alignItems: "center",
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: 27,
    fontWeight: "800",
    color: "#2E151E",
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 15,
    color: "#7C676E",
    marginBottom: 18,
  },
  inputWrapper: {
    width: "100%",
    height: 50,
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    marginBottom: 11,
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: "rgba(189, 3, 45, 0.07)",
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#2E151E",
  },
  errorBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFE3E8",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: "#B00020",
    fontSize: 13,
    fontWeight: "600",
  },
  successBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E3F6EA",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
    gap: 8,
  },
  successText: {
    flex: 1,
    color: "#1B6E35",
    fontSize: 13,
    fontWeight: "600",
  },
  buttonShadow: {
    width: "100%",
    marginTop: 8,
    borderRadius: 28,
    shadowColor: "#7A001E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  buttonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  submitButton: {
    height: 54,
    borderRadius: 28,
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  buttonSideSpacer: {
    width: 20,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  buttonArrow: {
    width: 20,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loginLinkWrapper: {
    marginTop: 18,
    paddingVertical: 6,
  },
  loginPrompt: {
    fontSize: 14,
    color: "#57444A",
  },
  loginHighlight: {
    color: "#BD032D",
    fontWeight: "700",
  },
});