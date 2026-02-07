/**
 * Managing Anxiety - Journaling Save Modal
 *
 * Modal for saving/deleting journal entry
 * Based on Figma design: node 39-4545
 */
import React from 'react';
import { Modal, View, TouchableOpacity } from 'react-native';
import {
  Flex,
  Box,
  Typography,
  colors,
  radius,
  spacing,
} from '../../primitives';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface JournalingSaveModalProps {
  /** Whether the modal is visible */
  visible: boolean;
  /** Called when delete is pressed */
  onDelete?: () => void;
  /** Called when save is pressed */
  onSave?: () => void;
  /** Called when modal is dismissed */
  onDismiss?: () => void;
}

// ============================================
// JOURNALING SAVE MODAL
// ============================================
export const JournalingSaveModal: React.FC<JournalingSaveModalProps> = ({
  visible,
  onDelete,
  onSave,
  onDismiss,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <TouchableOpacity
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          justifyContent: 'center',
          alignItems: 'center',
        }}
        activeOpacity={1}
        onPress={onDismiss}
      >
        <TouchableOpacity activeOpacity={1}>
          <Box
            bg={colors.product.white}
            borderRadius={radius.card}
            p="lg"
            mx="default"
            style={{ width: 300 }}
          >
            {/* Title */}
            <Typography variant="h4" color="primaryDark" style={{ marginBottom: spacing.xs }}>
              Delete your journal entry?
            </Typography>

            {/* Description */}
            <Typography variant="body-default" color="secondaryDark" style={{ marginBottom: spacing.lg }}>
              Your journal entry is not saved yet. Save it before exiting?
            </Typography>

            {/* Buttons */}
            <Flex direction="row" gap={12}>
              <TouchableOpacity
                onPress={onDelete}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: radius.round,
                  borderWidth: 1,
                  borderColor: colors.semantic.error,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Typography variant="body-default" style={{ color: colors.semantic.error }}>
                  Delete
                </Typography>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={onSave}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: radius.round,
                  backgroundColor: colors.primary.blue,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Typography variant="body-default" style={{ color: colors.product.white }}>
                  Save
                </Typography>
              </TouchableOpacity>
            </Flex>
          </Box>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

export default JournalingSaveModal;
