/**
 * Onboarding - Subscription Plans Screen
 *
 * Subscription plan selection with Monthly/Annual toggle
 * Based on Figma design: node 135-21890
 */
import React, { useState } from 'react';
import {
  Screen,
  HomeIndicator,
  Flex,
  Box,
  Typography,
  ArrowLeftIcon,
  colors,
  radius,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';
import { ProgressBar } from '../../components/ProgressBar';
import { Button } from '../../components/Button';
import { TouchableOpacity, StyleSheet, View, ViewStyle } from 'react-native';

// Safe BlurView wrapper that falls back to a View if native module isn't ready
const SafeBlurView: React.FC<{
  intensity?: number;
  tint?: 'light' | 'dark' | 'default';
  style?: ViewStyle;
  children?: React.ReactNode;
}> = ({ intensity, tint, style, children }) => {
  try {
    const { BlurView } = require('expo-blur');
    return (
      <SafeBlurView intensity={intensity} tint={tint} style={style}>
        {children}
      </SafeBlurView>
    );
  } catch {
    // Fallback to a regular view with semi-transparent background
    return <View style={style}>{children}</View>;
  }
};

// ============================================
// TYPES
// ============================================
export interface OnboardingSubscriptionProps {
  /** Called when back is pressed */
  onBack?: () => void;
  /** Called when subscription is selected */
  onSelectPlan?: (plan: string, billing: 'monthly' | 'annual') => void;
  /** Current step */
  currentStep?: number;
  /** Total steps */
  totalSteps?: number;
}

// ============================================
// SUBSCRIPTION PLANS
// ============================================
const PLANS = [
  {
    id: 'essential',
    name: 'Essential',
    description: 'Up to 12 conversations per month',
    monthlyPrice: '$19.99',
    annualPrice: '$199.99',
  },
  {
    id: 'standard',
    name: 'Standard',
    description: 'Up to 33 conversations and unlock \'Manage Anxiety\' program',
    monthlyPrice: '$24.99',
    annualPrice: '$249.99',
  },
  {
    id: 'unlimited',
    name: 'Unlimited',
    description: 'Unlimited conversations + \'Manage Anxiety\' program',
    monthlyPrice: '$39.99',
    annualPrice: '$399.99',
  },
];

// ============================================
// ONBOARDING SUBSCRIPTION SCREEN
// ============================================
export const OnboardingSubscription: React.FC<OnboardingSubscriptionProps> = ({
  onBack,
  onSelectPlan,
  currentStep = 3,
  totalSteps = 5,
}) => {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  const handleContinue = () => {
    if (selectedPlan) {
      onSelectPlan?.(selectedPlan, billing);
    }
  };

  return (
    <Screen>
      {/* Header with Progress */}
      <Flex row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <ProgressBar
          totalSteps={totalSteps}
          currentStep={currentStep}
          style={{ flex: 1, marginHorizontal: 12 }}
        />
        <Box width={48} height={48} />
      </Flex>

      {/* Title - Centered */}
      <Flex align="center" px="default" pt="default" pb="lg">
        <Typography variant="h2" color="primary" style={{ textAlign: 'center' }}>
          Become more steady with us
        </Typography>
        <Typography variant="body" color="secondary" style={{ textAlign: 'center' }}>
          XXXXX
        </Typography>
      </Flex>

      <Flex flex={1} px="default" pb="default" justify="space-between">

        {/* Billing Toggle */}
        <Flex row gap="xs">
          <TouchableOpacity
            style={[
              styles.toggleButton,
              billing === 'monthly' && styles.toggleButtonActive,
            ]}
            onPress={() => setBilling('monthly')}
          >
            <Typography
              variant="body"
              color={billing === 'monthly' ? 'black' : 'secondary'}
            >
              Monthly
            </Typography>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              billing === 'annual' && styles.toggleButtonActive,
            ]}
            onPress={() => setBilling('annual')}
          >
            <Typography
              variant="body"
              color={billing === 'annual' ? 'black' : 'secondary'}
            >
              Annual
            </Typography>
          </TouchableOpacity>
        </Flex>

        {/* Plan Cards */}
        <Flex gap="sm" flex={1} justify="center">
          {PLANS.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            const price = billing === 'monthly' ? plan.monthlyPrice : plan.annualPrice;
            
            return (
              <TouchableOpacity
                key={plan.id}
                onPress={() => setSelectedPlan(plan.id)}
                activeOpacity={0.8}
              >
                <Box
                  borderRadius={radius.md}
                  borderWidth={isSelected ? 2 : 1}
                  borderColor={isSelected ? colors.accent.purple : colors.neutralDark[300]}
                  overflow="hidden"
                >
                  <SafeBlurView
                    intensity={20}
                    tint="dark"
                    style={{
                      padding: 16,
                      backgroundColor: isSelected 
                        ? 'rgba(163, 141, 242, 0.15)' 
                        : 'rgba(42, 42, 42, 0.6)',
                    }}
                  >
                    <Flex row justify="space-between" align="center">
                      <Flex flex={1} gap="xs">
                        <Typography 
                          variant="h2" 
                          color="primary" 
                          style={{ fontSize: 24 }}
                        >
                          {plan.name}
                        </Typography>
                        <Typography variant="body-sm" color="secondary">
                          {plan.description}
                        </Typography>
                      </Flex>
                      <Flex align="flex-end" gap="xxs">
                        <Typography variant="body-lg-semibold" color="primary">
                          {price}
                        </Typography>
                        <Typography variant="body-sm" color="secondary">
                          month
                        </Typography>
                      </Flex>
                    </Flex>
                  </SafeBlurView>
                </Box>
              </TouchableOpacity>
            );
          })}
        </Flex>

        {/* Continue Button */}
        <Button
          label="Start your 7-day free trial"
          variant="filled"
          onPress={handleContinue}
          disabled={!selectedPlan}
          fullWidth
          style={{
            backgroundColor: colors.product.white,
            opacity: selectedPlan ? 1 : 0.5,
          }}
          labelStyle={{
            color: colors.product.black,
          }}
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.button.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleButtonActive: {
    backgroundColor: colors.product.white,
  },
  planCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.neutralDark[300],
    backgroundColor: colors.product.darkElevated,
  },
  planCardSelected: {
    borderColor: colors.accent.purple,
  },
});

export default OnboardingSubscription;
