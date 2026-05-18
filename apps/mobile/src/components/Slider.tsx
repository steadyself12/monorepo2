/**
 * steadyself Design System - Slider Component
 *
 * A styled slider with number labels for rating scales.
 */
import React from 'react';
import RNSlider from '@react-native-community/slider';
import { colors } from '../primitives/colors';
import { Flex, Row } from '../primitives/Flex';
import { Typography } from '../primitives/Typography';

// ============================================
// TYPES
// ============================================
export interface SliderProps {
  /** Current value */
  value: number;
  /** Called when value changes */
  onValueChange: (value: number) => void;
  /** Minimum value */
  min?: number;
  /** Maximum value */
  max?: number;
  /** Step increment */
  step?: number;
  /** Show number labels */
  showLabels?: boolean;
  /** Left label text */
  minLabel?: string;
  /** Right label text */
  maxLabel?: string;
  /** Track color */
  trackColor?: string;
  /** Thumb color */
  thumbColor?: string;
}

// ============================================
// SLIDER COMPONENT
// ============================================
export const Slider: React.FC<SliderProps> = ({
  value,
  onValueChange,
  min = 0,
  max = 5,
  step = 1,
  showLabels = true,
  minLabel = 'Not great',
  maxLabel = 'Great',
  trackColor = colors.neutralDark[400],
  thumbColor = colors.product.white,
}) => {
  // Generate number labels
  const numbers = [];
  for (let i = min; i <= max; i += step) {
    numbers.push(i);
  }

  return (
    <Flex gap="sm" width="100%">
      <RNSlider
        style={{ width: '100%', height: 40 }}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onValueChange}
        minimumTrackTintColor={trackColor}
        maximumTrackTintColor={trackColor}
        thumbTintColor={thumbColor}
      />

      {showLabels && (
        <>
          {/* Number Labels */}
          <Row justify="space-between" px={4}>
            {numbers.map((num) => (
              <Typography
                key={num}
                variant="body"
                style={{ width: 20, textAlign: 'center' }}
              >
                {num}
              </Typography>
            ))}
          </Row>

          {/* Text Labels */}
          <Row justify="space-between">
            <Typography variant="body-lg">{minLabel}</Typography>
            <Typography variant="body-lg">{maxLabel}</Typography>
          </Row>
        </>
      )}
    </Flex>
  );
};

export default Slider;
