/**
 * Settings - Mental Health Hotlines
 *
 * Screen displaying mental health crisis resources
 * Also accessible from Samsara flow lifebuoy icon
 * Based on Figma design: node 92-1286
 */
import React from 'react';
import { ScrollView, Linking, TouchableOpacity, View } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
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

// ============================================
// TYPES
// ============================================
export interface Hotline {
  /** Name of the hotline */
  name: string;
  /** Phone number */
  number: string;
  /** Description (e.g., "24/7") */
  description?: string;
}

export interface MentalHealthHotlinesProps {
  /** User's country for displaying relevant hotlines */
  country?: string;
  /** List of hotlines to display */
  hotlines?: Hotline[];
  /** Called when back button is pressed */
  onBack?: () => void;
}

// ============================================
// LOCATION PIN ICON COMPONENT
// ============================================
const LocationPinIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = colors.text.primary,
}) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2C8.13 2 5 5.13 5 9C5 14.25 12 22 12 22C12 22 19 14.25 19 9C19 5.13 15.87 2 12 2ZM12 11.5C10.62 11.5 9.5 10.38 9.5 9C9.5 7.62 10.62 6.5 12 6.5C13.38 6.5 14.5 7.62 14.5 9C14.5 10.38 13.38 11.5 12 11.5Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// HOTLINE CARD COMPONENT
// ============================================
interface HotlineCardProps {
  hotline: Hotline;
}

const HotlineCard: React.FC<HotlineCardProps> = ({ hotline }) => {
  const handlePress = () => {
    // Format number for tel: link (remove spaces)
    const phoneNumber = hotline.number.replace(/\s/g, '');
    Linking.openURL(`tel:${phoneNumber}`);
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.7}>
      <Box
        bg={colors.product.darkElevated}
        borderRadius={16}
        px="lg"
        py="md"
      >
        <Typography variant="body-default">
          {hotline.name}
          {hotline.description && ` (${hotline.description})`}
        </Typography>
        <Typography
          variant="body-default"
          style={{ fontFamily: 'Rubik-Bold', fontWeight: '700' }}
        >
          {hotline.number}
        </Typography>
      </Box>
    </TouchableOpacity>
  );
};

// ============================================
// DEFAULT HOTLINES DATA (Australia)
// ============================================
const defaultHotlines: Hotline[] = [
  {
    name: 'Lifeline Australia',
    number: '13 11 14',
    description: '24/7',
  },
  {
    name: 'Beyond Blue',
    number: '1300 224 636',
  },
  {
    name: 'Lifeline Text',
    number: '0477 13 11 14',
    description: '24/7',
  },
  {
    name: '13 YARN (Aboriginal & Torres Strait Islanders)',
    number: '13 92 76',
  },
  {
    name: 'Emergency Services',
    number: '000',
  },
];

// ============================================
// MENTAL HEALTH HOTLINES SCREEN
// ============================================
export const MentalHealthHotlines: React.FC<MentalHealthHotlinesProps> = ({
  country = 'Australia',
  hotlines = defaultHotlines,
  onBack,
}) => {
  return (
    <Screen>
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
          Mental health hotlines
        </Typography>
        <Box width={48} height={48} />
      </Row>

      {/* Content */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Box px="default" pt="xl" pb="xxl">
          <Flex gap={16}>
            {/* Location */}
            <Row align="center" gap={4}>
              <LocationPinIcon size={24} color={colors.text.primary} />
              <Typography variant="body-lg-semibold">{country}</Typography>
            </Row>

            {/* Description */}
            <Typography variant="body-lg">
              If I need immediate support, I can contact:
            </Typography>

            {/* Hotline Cards */}
            {hotlines.map((hotline, index) => (
              <HotlineCard key={index} hotline={hotline} />
            ))}
          </Flex>
        </Box>
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

export default MentalHealthHotlines;
