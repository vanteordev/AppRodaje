import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { TextField } from '@/components/form';
import { normalizeForCompare } from '@/lib/text';
import { COLORS, createStyles, RADIUS, SPACING } from '@/theme';

type Props = {
  visible: boolean;
  /** Texto que hay que escribir para confirmar (p. ej. el nombre del equipo) */
  confirmText: string;
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
  /** Texto del botón de confirmar (por defecto "Borrar") */
  confirmLabel?: string;
};

const normalize = normalizeForCompare;

/**
 * Confirmación segura para acciones irreversibles: el botón de borrar solo se activa
 * cuando se escribe exactamente el texto indicado (sin importar mayúsculas ni tildes).
 */
export default function ConfirmDeleteModal({
  visible,
  confirmText,
  title,
  message,
  onCancel,
  onConfirm,
  confirmLabel = 'Borrar',
}: Props) {
  const [typed, setTyped] = useState('');
  const [working, setWorking] = useState(false);
  const matches = normalize(typed) === normalize(confirmText) && typed.trim().length > 0;

  // Limpiar al cerrar (ajuste de estado durante el render, patrón recomendado por React en lugar
  // de un efecto: https://react.dev/learn/you-might-not-need-an-effect)
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) {
      setTyped('');
      setWorking(false);
    }
  }

  const confirm = async () => {
    if (!matches || working) return;
    setWorking(true);
    try {
      await onConfirm();
    } finally {
      setWorking(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <Text style={styles.instruction}>
            Para confirmar, escribe: <Text style={styles.confirmText}>{confirmText}</Text>
          </Text>
          <TextField
            value={typed}
            onChangeText={setTyped}
            placeholder={confirmText}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />
          <View style={styles.buttons}>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, styles.cancel, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={confirm}
              disabled={!matches || working}
              accessibilityRole="button"
              accessibilityState={{ disabled: !matches }}
              style={({ pressed }) => [
                styles.button,
                styles.delete,
                (!matches || working) && styles.deleteDisabled,
                pressed && { opacity: 0.8 },
              ]}
            >
              {working ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.deleteText}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = createStyles({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.md,
    borderWidth: 1.5,
    borderColor: COLORS.danger,
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  message: {
    color: COLORS.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  instruction: {
    color: COLORS.text,
    fontSize: 15,
  },
  confirmText: {
    fontWeight: '800',
    color: COLORS.danger,
  },
  buttons: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  button: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  cancelText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  delete: {
    backgroundColor: COLORS.danger,
  },
  deleteDisabled: {
    opacity: 0.35,
  },
  deleteText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
