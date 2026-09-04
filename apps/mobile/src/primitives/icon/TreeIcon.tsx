/**
 * steadyself Design System - Tree Icon
 *
 * Drawn as a leafy canopy of three overlapping circles over a straight trunk —
 * the same solid-fill, single-colour style as the other exercise icons
 * (SproutIcon, YinYangIcon).
 *
 * Currently unused: it belonged to the Confidence garden, which Mindfulness
 * sounds replaced. Kept as a design-system asset.
 */
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { colors } from '../colors';

// ============================================
// TYPES
// ============================================
export interface TreeIconProps {
  /** Size of the icon */
  size?: number;
  /** Color of the icon */
  color?: string;
  /** Custom style for container */
  style?: ViewStyle;
}

// ============================================
// TREE ICON COMPONENT
// ============================================
export const TreeIcon: React.FC<TreeIconProps> = ({
  size = 24,
  color = colors.product.white,
  style,
}) => {
  // Maintain aspect ratio: 24:30 (width:height) — a tree is taller than wide,
  // matching SproutIcon so the two read as the same family.
  const height = size * (30 / 24);
  return (
    <View style={[{ width: size, height }, style]}>
      <Svg width={size} height={height} viewBox="0 0 24 30" fill="none">
        {/* Trunk — drawn first so the canopy overlaps and hides its top. */}
        <Rect x="10.5" y="13" width="3" height="16.2" rx="1.5" fill={color} />
        {/* Canopy: one large crown with two lower side clusters, so the
            silhouette is wider at the bottom like a real tree rather than a
            perfect circle. */}
        <Circle cx="6.2" cy="13.6" r="5.4" fill={color} />
        <Circle cx="17.8" cy="13.6" r="5.4" fill={color} />
        <Circle cx="12" cy="9" r="7.2" fill={color} />
      </Svg>
    </View>
  );
};

export default TreeIcon;
