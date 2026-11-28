import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as SecureStore from "expo-secure-store";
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

export default function LoginScreen({ navigation }: any) {
  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [bgHeight, setBgHeight] = useState(Dimensions.get("window").height);

  const handleChange = (campo: "email" | "password", valor: string) => {
    if (error) setError("");
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleSubmit = async () => {
    setError("");

    const emailLimpio = form.email.trim();
    const passwordLimpio = form.password.trim();

    if (!emailLimpio || !passwordLimpio) {
      setError("Completa todos los campos");
      return;
    }

    try {
      setCargando(true);

      const respuesta = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: emailLimpio,
          password: passwordLimpio,
        }),
      });

      await SecureStore.setItemAsync("user_jwt_token", respuesta.token);
      await SecureStore.setItemAsync(
        "usuario",
        JSON.stringify(respuesta.user)
      );

      navigation.navigate("Principal");
    } catch (err: any) {
      setError(err?.message || "No se pudo iniciar sesión. Verifica tus datos.");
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
      {/* Plantilla completa ocupando el 100% real sin franja abajo */}
      <Image
        source={require("../../assets/biblioteca-hero.png")}
        style={[styles.backgroundImage, { height: bgHeight }]}
        resizeMode="stretch"
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo UTR y título superior */}
          <View style={styles.headerSection}>
            <Image
              source={require("../../assets/utr-logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandTitle}>Biblioteca Universitaria</Text>
          </View>

          {/* Espacio para dejar visible la ilustración del edificio */}
          <View style={[styles.heroSpacer, { height: bgHeight * 0.225 }]} />

          {/* Sección de formulario */}
          <View style={styles.formSection}>
            <Text style={styles.welcomeTitle}>Bienvenido</Text>
            <Text style={styles.welcomeSubtitle}>
              Inicia sesión para continuar
            </Text>

            {/* Input Correo institucional */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="mail-outline"
                size={20}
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

            {/* Input Contraseña */}
            <View style={styles.inputWrapper}>
              <Ionicons
                name="lock-closed-outline"
                size={20}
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
                returnKeyType="done"
                editable={!cargando}
                onSubmitEditing={handleSubmit}
              />
              <Pressable
                onPress={() => setMostrarPassword((prev) => !prev)}
                hitSlop={10}
                disabled={cargando}
              >
                <Ionicons
                  name={mostrarPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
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

            {/* Botón Iniciar Sesión */}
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
                colors={["#BD032D", "#8B0022"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitButton}
              >
                {cargando ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>
                      Iniciando sesión...
                    </Text>
                  </View>
                ) : (
                  <View style={styles.buttonContent}>
                    <View style={styles.buttonSideSpacer} />
                    <Text style={styles.submitButtonText}>Iniciar Sesión</Text>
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

            {/* Link a Registro */}
            <Pressable
              onPress={() => navigation.navigate("Registro")}
              disabled={cargando}
              style={styles.registerLinkWrapper}
            >
              <Text style={styles.registerPrompt}>
                ¿No tienes cuenta?{" "}
                <Text style={styles.registerHighlight}>Regístrate</Text>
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
    backgroundColor: "#FFEBF2",
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
  },
    scrollContent: {
    flexGrow: 1,
    paddingTop: Platform.OS === "android" ? 26 : 48,
    paddingBottom: 30,
  },
  headerSection: {
    alignItems: "center",
    paddingHorizontal: 24,
  },
  logo: {
    width: 78,
    height: 78,
    marginBottom: 2,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#2E151E",
    letterSpacing: 0.2,
  },
  heroSpacer: {
    width: "100%",
  },
  formSection: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingTop: 8,
    paddingBottom: 24,
    alignItems: "center",
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: "800",
    color: "#2E151E",
    marginBottom: 6,
  },
  welcomeSubtitle: {
    fontSize: 15.5,
    color: "#6E5860",
    marginBottom: 28,
  },
  inputWrapper: {
    width: "100%",
    height: 56,
    backgroundColor: "#FFFDFD",
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    marginBottom: 18,
    shadowColor: "#6E001B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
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
    marginBottom: 14,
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
    marginTop: 12,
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
    height: 56,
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
  registerLinkWrapper: {
    marginTop: 26,
    paddingVertical: 6,
  },
  registerPrompt: {
    fontSize: 14,
    color: "#57444A",
  },
  registerHighlight: {
    color: "#BD032D",
    fontWeight: "700",
  },
});