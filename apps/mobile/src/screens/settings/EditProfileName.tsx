/**
 * Settings - Edit Profile Name
 *
 * Screen for editing user's profile name
 * Based on Figma designs: nodes 568-11342 (empty), 568-11397 (filled)
 */
import React, { useState, useEffect } from 'react';
import { TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  radius,
  spacing,
  ArrowLeftIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { Button } from '../../components/Button';

// ============================================
// TYPES
// ============================================
export interface EditProfileNameProps {
  /** Current profile name */
  currentName?: string;
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when save is pressed with the new name */
  onSave?: (name: string) => void;
}

// ============================================
// EDIT PROFILE NAME SCREEN
// ============================================
export const EditProfileName: React.FC<EditProfileNameProps> = ({
  currentName = '',
  onBack,
  onSave,
}) => {
  const [name, setName] = useState(currentName);
  const [isFocused, setIsFocused] = useState(false);

  // Track if name has changed from initial value
  const hasChanges = name.trim() !== currentName.trim() && name.trim().length > 0;

  useEffect(() => {
    setName(currentName);
  }, [currentName]);

  const handleSave = () => {
    if (hasChanges) {
      onSave?.(name.trim());
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <Row
          align="center"
          justify="space-between"
          px="default"
          py="xxs"
        >
          <IconButton
            icon={<ArrowLeftIcon />}
            variant="ghost"
            size="medium"
            onPress={onBack}
            accessibilityLabel="Go back"
          />
          <Typography variant="body-lg-semibold" color="secondary">
            Edit profile name
          </Typography>
          <Box width={48} height={48} />
        </Row>

        {/* Content */}
        <Flex flex={1} px="default" pt="xl">
          {/* Profile Name Input */}
          <Box>
            <Typography variant="body-default" style={{ marginBottom: spacing.xs }}>
              Profile name
            </Typography>
            <Box
              borderRadius={16}
              borderWidth={2}
              borderColor={isFocused ? colors.text.primary : colors.neutralDark[400]}
              p="md"
            >
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Enter your name"
                placeholderTextColor={colors.neutralDark[400]}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                style={{
                  fontFamily: 'Rubik-Regular',
                  fontSize: 16,
                  color: colors.text.primary,
                  padding: 0,
                }}
                autoCapitalize="words"
                autoCorrect={false}
              />
            </Box>
          </Box>
        </Flex>

        {/* Save Button */}
        <Box px="default" pt="default">
          <Button
            label="Save"
            variant="filled"
            onPress={handleSave}
            disabled={!hasChanges}
            fullWidth
          />
        </Box>

        <HomeIndicator />
      </KeyboardAvoidingView>
    </Screen>
  );
};

export default EditProfileName;
