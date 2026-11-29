
import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

type HelpModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  description: string;
  steps: string[];
  isDark: boolean;
};

export default function HelpModal({
  visible,
  onClose,
  title,
  description,
  steps,
  isDark,
}: HelpModalProps) {
  const colors = {
    background: isDark ? '#15251C' : '#FFFFFF',
    title: isDark ? '#FAF6F0' : '#2C2016',
    text: isDark ? '#A2B3A7' : '#6A5B4F',
    stepBackground: isDark ? '#1F3427' : '#F5F1EA',
    iconBackground: isDark ? '#294B34' : '#E8F0E5',
    closeBackground: isDark ? '#294B34' : '#2E4A2E',
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.modal,
            { backgroundColor: colors.background },
          ]}
        >
          <View style={styles.header}>
            <View
              style={[
                styles.iconContainer,
                { backgroundColor: colors.iconBackground },
              ]}
            >
              <Feather
                name="help-circle"
                size={23}
                color="#6B8C6B"
              />
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Fechar ajuda"
            >
              <Feather
                name="x"
                size={22}
                color={colors.text}
              />
            </TouchableOpacity>
          </View>

          <Text style={[styles.title, { color: colors.title }]}>
            {title}
          </Text>

          <Text style={[styles.description, { color: colors.text }]}>
            {description}
          </Text>

          <ScrollView
            style={styles.stepsContainer}
            showsVerticalScrollIndicator={false}
          >
            {steps.map((step, index) => (
              <View
                key={`${index}-${step}`}
                style={[
                  styles.step,
                  { backgroundColor: colors.stepBackground },
                ]}
              >
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>
                    {index + 1}
                  </Text>
                </View>

                <Text style={[styles.stepText, { color: colors.text }]}>
                  {step}
                </Text>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[
              styles.confirmButton,
              { backgroundColor: colors.closeBackground },
            ]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Entendi, fechar ajuda"
          >
            <Text style={styles.confirmButtonText}>Entendi</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  modal: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    borderRadius: 22,
    padding: 22,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 18,
  },
  stepsContainer: {
    flexGrow: 0,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 13,
    marginBottom: 9,
    gap: 11,
  },
  stepNumber: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#6B8C6B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  confirmButton: {
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
