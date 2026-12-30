import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { trafficApi } from '@/services/endpoints';
import { useAuthStore } from '@/store/authStore';
import { Card, PrimaryButton } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

export default function LoginScreen() {
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('admin@traffic.ai');
  const [password, setPassword] = useState('Admin@12345');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Vui lòng nhập email và mật khẩu.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await trafficApi.login(email.trim(), password);
      await setSession(res.access_token, res.user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Đăng nhập thất bại. Kiểm tra kết nối API.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.brand}>
        <View style={styles.logoBox}>
          <Ionicons name="shield-checkmark" size={34} color={colors.cyan} />
        </View>
        <Text style={styles.title}>TRAFFIC AI</Text>
        <Text style={styles.subtitle}>Smart City Traffic Surveillance Control</Text>
      </View>

      <Card style={styles.form}>
        <Text style={styles.formTitle}>Đăng nhập trung tâm điều hành</Text>
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="admin@traffic.ai"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Mật khẩu</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <PrimaryButton title="Đăng nhập" onPress={handleLogin} loading={loading} />
        <Text style={styles.hint}>
          Tài khoản demo khi backend bật SEED_DEMO=true: admin@traffic.ai / Admin@12345
        </Text>
      </Card>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.xl,
  },
  brand: { alignItems: 'center', gap: 8 },
  logoBox: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: colors.cyanMuted,
    borderWidth: 1,
    borderColor: colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.text, fontSize: 28, fontWeight: '900', letterSpacing: 1.5 },
  subtitle: { color: colors.textSecondary, fontSize: 13 },
  form: { gap: spacing.md },
  formTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  errorBox: {
    backgroundColor: colors.redMuted,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  errorText: { color: colors.red, fontSize: 13, fontWeight: '600' },
  field: { gap: 6 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
  hint: { color: colors.textMuted, fontSize: 11, textAlign: 'center' },
});
