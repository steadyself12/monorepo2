/**
 * Onboarding - Terms & Privacy Screen
 *
 * Terms and privacy information with consent checkbox
 * Based on Figma design: node 135-21720, 135-21744
 */
import React, { useState } from "react";
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  Logo,
  colors,
} from "../../primitives";
import { Checkbox } from "../../components/Checkbox";
import { Button } from "../../components/Button";
import { Linking, Text, ScrollView } from "react-native";
import { track } from "../../../lib/amplitude";

// ============================================
// TYPES
// ============================================
export interface OnboardingTermsPrivacyProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when continue is pressed */
  onContinue?: () => void;
  /** Terms of Service URL */
  termsUrl?: string;
  /** Privacy Policy URL */
  privacyUrl?: string;
}

// ============================================
// ONBOARDING TERMS & PRIVACY SCREEN
// ============================================
export const OnboardingTermsPrivacy: React.FC<OnboardingTermsPrivacyProps> = ({
  onBack,
  onContinue,
  termsUrl = "https://www.steadyself.ai/terms-conditions",
  privacyUrl = "https://www.steadyself.ai/privacy-policy",
}) => {
  const [isAgreed, setIsAgreed] = useState(false);

  const handleTermsPress = () => {
    Linking.openURL(termsUrl);
  };

  const handlePrivacyPress = () => {
    Linking.openURL(privacyUrl);
  };

  const handleContinue = () => {
    track("mobile_onboarding_terms_and_conditions_accepted");
    onContinue?.();
  };

  return (
    <Screen>
      <Flex flex={1} px="default" mt="default">
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Header */}
          <Flex gap="md" pt="default" mb="lg">
            <Box style={{ alignSelf: "flex-start" }}>
              <Logo size="md" />
            </Box>

            <Typography variant="h2" color="primary">
              Terms & Privacy
            </Typography>
          </Flex>

          {/* Content */}
          <Flex gap="lg" flex={1}>
            {/* Section 1 */}
            <Flex gap="sm">
              <Typography variant="h4" color="primary">
                Your data is yours
              </Typography>
              <Typography variant="body" color="secondary">
                Your data is kept on your device (meaning we don't send it to our
                servers). We won't sell your data or use it in any way without
                your permission. For research purposes, we collect non-identifying
                information about app usage.
              </Typography>
            </Flex>

            {/* Section 2 */}
            <Flex gap="sm">
              <Typography variant="h4" color="primary">
                steadyself isn't the same thing as therapy
              </Typography>
              <Typography variant="body" color="secondary">
                The advice in this app is intended for general information
                purposes only. Please don't rely upon this information in the same
                way you would medical advice.
              </Typography>
            </Flex>
          </Flex>
        </ScrollView>

        {/* Consent Checkbox and Button - Fixed at bottom */}
        <Flex gap="md" pt="md" pb="sm">
          <Flex row align="flex-start" gap="sm">
            <Box style={{ marginTop: 2 }}>
              <Checkbox checked={isAgreed} onCheckedChange={setIsAgreed} />
            </Box>
            <Flex flex={1}>
              <Text
                style={{
                  color: colors.text.primary,
                  fontSize: 14,
                  lineHeight: 20,
                  flexWrap: "wrap",
                }}
              >
                By continuing you agree to our{" "}
                <Text
                  onPress={handleTermsPress}
                  style={{
                    color: colors.text.primary,
                    fontSize: 14,
                    textDecorationLine: "underline",
                  }}
                >
                  Terms of Service
                </Text>{" "}
                and{" "}
                <Text
                  onPress={handlePrivacyPress}
                  style={{
                    color: colors.text.primary,
                    fontSize: 14,
                    textDecorationLine: "underline",
                  }}
                >
                  Privacy Policy
                </Text>
                .
              </Text>
            </Flex>
          </Flex>

          <Button
            label="Continue"
            variant="filled"
            onPress={handleContinue}
            disabled={!isAgreed}
            fullWidth
            style={{
              backgroundColor: isAgreed
                ? colors.product.white
                : colors.button.secondary,
              opacity: isAgreed ? 1 : 0.5,
            }}
            labelStyle={{
              color: isAgreed ? colors.product.black : colors.text.primary,
            }}
          />
        </Flex>
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default OnboardingTermsPrivacy;
