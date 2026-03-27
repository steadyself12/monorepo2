/**
 * Managing Anxiety - Journaling Save Modal
 *
 * Modal for saving/deleting journal entry
 * Based on Figma design: node 39-4545
 */
import React from "react";
import { Modal, View, TouchableOpacity } from "react-native";
import {
  Flex,
  Box,
  Typography,
  colors,
  radius,
  spacing,
} from "../../primitives";
import { Button } from "../../components/Button";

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
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0, 0, 0, 0.8)",
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 24,
        }}
      >
        <View
          style={{
            backgroundColor: "rgba(200, 200, 205, 0.84)",
            borderRadius: 32,
            width: "100%",
            maxWidth: 290,
            paddingTop: 24,
            paddingHorizontal: 24,
            paddingBottom: 20,
          }}
        >
          {/* Title */}
          <Typography
            variant="body-default"
            style={{
              fontFamily: "System",
              fontWeight: "600",
              fontSize: 17,
              color: "#000000",
              textAlign: "left",
              marginBottom: 8,
            }}
          >
            Delete your journal entry?
          </Typography>

          {/* Description */}
          <Typography
            variant="body-default"
            style={{
              fontFamily: "System",
              fontSize: 17,
              fontWeight: "400",
              color: "#000000",
              lineHeight: 24,
              textAlign: "left",
              marginBottom: 24,
            }}
          >
            Your journal entry is not saved yet. Save it before exiting?
          </Typography>

          {/* Buttons */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <TouchableOpacity
              onPress={onDelete}
              style={{
                flex: 1,
                height: 52,
                borderRadius: 26,
                backgroundColor: "rgba(0, 0, 0, 0.08)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Typography
                variant="body-default"
                style={{
                  color: "#FF3B30",
                  fontSize: 18,
                  fontWeight: "500",
                }}
              >
                Delete
              </Typography>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onSave}
              style={{
                flex: 1,
                height: 52,
                borderRadius: 26,
                backgroundColor: "#007AFF",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Typography
                variant="body-default"
                style={{
                  color: "#FFFFFF",
                  fontSize: 18,
                  fontWeight: "600",
                }}
              >
                Save
              </Typography>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default JournalingSaveModal;
