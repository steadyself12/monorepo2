/**
 * steadyself Design System - Flex Component
 *
 * A flexbox layout primitive with design system tokens.
 * Extends Box with flexbox-specific properties.
 */
import React from 'react';
import { View, ViewStyle, StyleProp, DimensionValue } from 'react-native';
import { spacing, SpacingKey } from './spacing';
import { radius, RadiusKey } from './radius';
import { colors } from './colors';

// ============================================
// TYPES
// ============================================
export interface FlexProps {
  children?: React.ReactNode;

  // Flex direction
  direction?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  row?: boolean; // Shorthand for direction="row"
  column?: boolean; // Shorthand for direction="column"

  // Alignment
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  wrap?: ViewStyle['flexWrap'];

  // Gap
  gap?: SpacingKey | number;
  rowGap?: SpacingKey | number;
  columnGap?: SpacingKey | number;

  // Padding
  p?: SpacingKey | number;
  px?: SpacingKey | number;
  py?: SpacingKey | number;
  pt?: SpacingKey | number;
  pb?: SpacingKey | number;
  pl?: SpacingKey | number;
  pr?: SpacingKey | number;

  // Margin
  m?: SpacingKey | number;
  mx?: SpacingKey | number;
  my?: SpacingKey | number;
  mt?: SpacingKey | number;
  mb?: SpacingKey | number;
  ml?: SpacingKey | number;
  mr?: SpacingKey | number;

  // Size
  width?: DimensionValue;
  height?: DimensionValue;
  minWidth?: DimensionValue;
  minHeight?: DimensionValue;
  maxWidth?: DimensionValue;
  maxHeight?: DimensionValue;
  flex?: number;

  // Background
  bg?: string;
  bgColor?: 'black' | 'white' | 'surface' | 'elevated' | 'transparent' | 'input';
  opacity?: number;

  // Border
  borderRadius?: RadiusKey | number;
  borderWidth?: number;
  borderColor?: string;

  // Position
  position?: 'relative' | 'absolute';
  top?: DimensionValue;
  bottom?: DimensionValue;
  left?: DimensionValue;
  right?: DimensionValue;
  zIndex?: number;

  // Transform
  rotate?: string;
  transform?: ViewStyle['transform'];

  // Overflow
  overflow?: 'visible' | 'hidden' | 'scroll';

  // Alignment (for flex children)
  alignSelf?: ViewStyle['alignSelf'];

  // Additional style override
  style?: StyleProp<ViewStyle>;

  // Accessibility
  testID?: string;
  accessibilityLabel?: string;
}

// ============================================
// HELPER FUNCTIONS
// ============================================
const getSpacingValue = (value: SpacingKey | number | undefined): number | undefined => {
  if (value === undefined) return undefined;
  if (typeof value === 'number') return value;
  return spacing[value];
};

const getRadiusValue = (value: RadiusKey | number | undefined): number | undefined => {
  if (value === undefined) return undefined;
  if (typeof value === 'number') return value;
  return radius[value];
};

const getBgColor = (bgColor: FlexProps['bgColor']): string | undefined => {
  switch (bgColor) {
    case 'black': return colors.product.black;
    case 'white': return colors.product.white;
    case 'surface': return colors.product.darkSurface;
    case 'elevated': return colors.product.darkElevated;
    case 'transparent': return 'transparent';
    case 'input': return colors.background.input;
    default: return undefined;
  }
};

// ============================================
// FLEX COMPONENT
// ============================================
export const Flex: React.FC<FlexProps> = ({
  children,
  direction, row, column,
  align, justify, wrap,
  gap, rowGap, columnGap,
  p, px, py, pt, pb, pl, pr,
  m, mx, my, mt, mb, ml, mr,
  width, height, minWidth, minHeight, maxWidth, maxHeight, flex,
  bg, bgColor, opacity,
  borderRadius, borderWidth, borderColor,
  position, top, bottom, left, right, zIndex,
  rotate, transform,
  overflow,
  alignSelf,
  style,
  testID,
  accessibilityLabel,
}) => {
  // Determine flex direction
  let flexDirection: ViewStyle['flexDirection'] = 'column';
  if (direction) flexDirection = direction;
  else if (row) flexDirection = 'row';
  else if (column) flexDirection = 'column';

  const computedStyle: ViewStyle = {
    // Flex properties
    flexDirection,
    ...(align !== undefined && { alignItems: align }),
    ...(justify !== undefined && { justifyContent: justify }),
    ...(wrap !== undefined && { flexWrap: wrap }),
    ...(gap !== undefined && { gap: getSpacingValue(gap) }),
    ...(rowGap !== undefined && { rowGap: getSpacingValue(rowGap) }),
    ...(columnGap !== undefined && { columnGap: getSpacingValue(columnGap) }),

    // Padding
    ...(p !== undefined && { padding: getSpacingValue(p) }),
    ...(px !== undefined && { paddingHorizontal: getSpacingValue(px) }),
    ...(py !== undefined && { paddingVertical: getSpacingValue(py) }),
    ...(pt !== undefined && { paddingTop: getSpacingValue(pt) }),
    ...(pb !== undefined && { paddingBottom: getSpacingValue(pb) }),
    ...(pl !== undefined && { paddingLeft: getSpacingValue(pl) }),
    ...(pr !== undefined && { paddingRight: getSpacingValue(pr) }),

    // Margin
    ...(m !== undefined && { margin: getSpacingValue(m) }),
    ...(mx !== undefined && { marginHorizontal: getSpacingValue(mx) }),
    ...(my !== undefined && { marginVertical: getSpacingValue(my) }),
    ...(mt !== undefined && { marginTop: getSpacingValue(mt) }),
    ...(mb !== undefined && { marginBottom: getSpacingValue(mb) }),
    ...(ml !== undefined && { marginLeft: getSpacingValue(ml) }),
    ...(mr !== undefined && { marginRight: getSpacingValue(mr) }),

    // Size
    ...(width !== undefined && { width }),
    ...(height !== undefined && { height }),
    ...(minWidth !== undefined && { minWidth }),
    ...(minHeight !== undefined && { minHeight }),
    ...(maxWidth !== undefined && { maxWidth }),
    ...(maxHeight !== undefined && { maxHeight }),
    ...(flex !== undefined && { flex }),

    // Background
    ...(bg !== undefined && { backgroundColor: bg }),
    ...(bgColor !== undefined && { backgroundColor: getBgColor(bgColor) }),
    ...(opacity !== undefined && { opacity }),

    // Border
    ...(borderRadius !== undefined && { borderRadius: getRadiusValue(borderRadius) }),
    ...(borderWidth !== undefined && { borderWidth }),
    ...(borderColor !== undefined && { borderColor }),

    // Position
    ...(position !== undefined && { position }),
    ...(top !== undefined && { top }),
    ...(bottom !== undefined && { bottom }),
    ...(left !== undefined && { left }),
    ...(right !== undefined && { right }),
    ...(zIndex !== undefined && { zIndex }),

    // Transform
    ...(rotate !== undefined && { transform: [{ rotate }] }),
    ...(transform !== undefined && { transform }),

    // Overflow
    ...(overflow !== undefined && { overflow }),

    // Alignment
    ...(alignSelf !== undefined && { alignSelf }),
  };

  return (
    <View
      style={[computedStyle, style]}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    >
      {children}
    </View>
  );
};

// ============================================
// CONVENIENCE COMPONENTS
// ============================================

/** Row - Horizontal flex container */
export const Row: React.FC<Omit<FlexProps, 'direction' | 'row' | 'column'>> = (props) => (
  <Flex {...props} row />
);

/** Column - Vertical flex container */
export const Column: React.FC<Omit<FlexProps, 'direction' | 'row' | 'column'>> = (props) => (
  <Flex {...props} column />
);

/** Center - Centered flex container */
export const Center: React.FC<Omit<FlexProps, 'align' | 'justify'>> = (props) => (
  <Flex {...props} align="center" justify="center" />
);

export default Flex;
