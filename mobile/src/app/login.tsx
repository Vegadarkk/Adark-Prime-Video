import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthBackground } from "@/components/auth-background";
import { Button, IconButton } from "@/components/buttons";
import { PressableScale } from "@/components/pressable-scale";
import { TextField } from "@/components/text-field";
import { BrandLogo } from "@/components/ui";
import { error as hapticError, success } from "@/lib/haptics";
import { JellyfinError } from "@/lib/jellyfin";
import { useSession } from "@/lib/session";
import { colors, fonts, radius, type } from "@/theme";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { server, publicClient, addAccount, accounts } = useSession();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<"password" | "code">("password");
  const pwRef = useRef<TextInputInstance>(null);

  if (!server || !publicClient) return null;

  const submit = async () => {
    setErr(null);
    setBusy(true);
    try {
      const auth = await publicClient.authenticate(name.trim(), password);
      success();
      await addAccount(auth);
      router.replace("/home");
    } catch (e) {
      hapticError();
      const status = e instanceof JellyfinError ? e.status : 0;
      setErr(
        status === 401
          ? "Nom ou mot de passe incorrect."
          : status === 403
            ? "Accès refusé pour ce profil : trop d’appareils connectés ou plage horaire non autorisée."
            : status === 0
              ? "Serveur injoignable. Vérifiez votre connexion."
              : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackground />
      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        {accounts.length ? (
          <IconButton
            icon="chevron-back"
            label="Retour"
            onPress={() => router.replace("/profiles")}
          />
        ) : (
          <View />
        )}
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.container,
            { paddingTop: insets.top + 70, paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View
            entering={FadeInUp.duration(600)}
            style={{ alignItems: "center" }}
          >
            <BrandLogo width={210} />
          </Animated.View>

          {mode === "password" ? (
            <Animated.View key="pw" entering={FadeInDown.duration(500)}>
              <Text style={[type.h1, { color: colors.text }]}>Connexion</Text>
              <Text
                style={[
                  type.body,
                  { color: colors.textDim, marginTop: 6, marginBottom: 24 },
                ]}
              >
                Sur{" "}
                <Text
                  style={{ color: colors.text, fontFamily: fonts.semibold }}
                >
                  {server.name}
                </Text>
              </Text>
              <TextField
                label="Nom d'utilisateur"
                icon="person-outline"
                placeholder="Votre prénom"
                value={name}
                onChangeText={setName}
                textContentType="username"
                autoComplete="username"
                returnKeyType="next"
                onSubmitEditing={() => pwRef.current?.focus()}
              />
              <TextField
                ref={pwRef}
                label="Mot de passe"
                icon="lock-closed-outline"
                placeholder="••••••••"
                value={password}
                onChangeText={setPassword}
                secure
                textContentType="password"
                autoComplete="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                style={{ marginTop: 16 }}
              />
              {err ? <Text style={styles.error}>{err}</Text> : null}
              <Button
                label="Se connecter"
                onPress={submit}
                loading={busy}
                disabled={!name.trim()}
                style={{ marginTop: 22 }}
              />
              <Button
                label="Se connecter avec un code"
                icon="qr-code-outline"
                variant="ghost"
                size="md"
                onPress={() => setMode("code")}
                style={{ marginTop: 12 }}
              />
            </Animated.View>
          ) : (
            <QuickConnect onCancel={() => setMode("password")} />
          )}

          <PressableScale
            onPress={() => router.replace("/connect")}
            style={styles.serverLink}
            scaleTo={0.97}
          >
            <Ionicons
              name="swap-horizontal"
              size={14}
              color={colors.textMute}
            />
            <Text style={styles.serverText}>Changer de serveur</Text>
          </PressableScale>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Connexion sans mot de passe : un code à valider depuis un appareil déjà connecté. */
function QuickConnect({ onCancel }: { onCancel: () => void }) {
  const { publicClient, addAccount } = useSession();
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!publicClient) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        if (!(await publicClient.quickConnectEnabled()))
          throw new Error(
            "La connexion par code n'est pas activée sur le serveur.",
          );
        const init = await publicClient.quickConnectInitiate();
        if (stop) return;
        setCode(init.Code);
        const poll = async () => {
          if (stop) return;
          try {
            const st = await publicClient.quickConnectState(init.Secret);
            if (st.Authenticated) {
              const auth = await publicClient.authenticateWithQuickConnect(
                init.Secret,
              );
              success();
              await addAccount(auth);
              router.replace("/home");
              return;
            }
          } catch {}
          timer = setTimeout(poll, 2500);
        };
        poll();
      } catch (e) {
        setErr((e as Error).message);
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [publicClient, addAccount]);

  return (
    <Animated.View
      key="code"
      entering={FadeInDown.duration(500)}
      style={{ alignItems: "center" }}
    >
      <Text style={[type.h1, { color: colors.text, textAlign: "center" }]}>
        Connexion par code
      </Text>
      <Text
        style={[
          type.body,
          { color: colors.textDim, marginTop: 8, textAlign: "center" },
        ]}
      >
        Sur un appareil déjà connecté, ouvrez{" "}
        <Text style={{ color: colors.text, fontFamily: fonts.semibold }}>
          Mon espace › Connecter un appareil
        </Text>{" "}
        et saisissez ce code.
      </Text>
      <View style={styles.codeBox}>
        {code ? (
          <Animated.Text entering={FadeIn.duration(400)} style={styles.code}>
            {code.split("").join(" ")}
          </Animated.Text>
        ) : (
          <Text style={[styles.code, { opacity: 0.3 }]}>• • • • • •</Text>
        )}
      </View>
      {err ? (
        <Text style={styles.error}>{err}</Text>
      ) : (
        <Text style={styles.waiting}>En attente de validation…</Text>
      )}
      <Button
        label="Utiliser un mot de passe"
        variant="ghost"
        size="md"
        onPress={onCancel}
        style={{ marginTop: 24, alignSelf: "stretch" }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 2,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 36,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: "#ff6b81",
    marginTop: 12,
  },
  serverLink: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    alignSelf: "center",
    padding: 8,
  },
  serverText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textMute,
  },
  codeBox: {
    marginTop: 28,
    paddingVertical: 22,
    paddingHorizontal: 28,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: "rgba(21,24,33,0.85)",
  },
  code: {
    fontFamily: fonts.black,
    fontSize: 40,
    letterSpacing: 4,
    color: colors.text,
  },
  waiting: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textDim,
    marginTop: 16,
  },
});
