/**
 * SteadySelf Design System - Icons
 *
 * Icon system using react-native-heroicons
 * All icons are 24x24 by default
 * Based on Figma design specifications
 */
import React from 'react';
import { ViewStyle } from 'react-native';
import {
  // System UI
  Cog6ToothIcon as Cog6ToothOutline,
  ArrowRightIcon as ArrowRightOutline,
  ArrowLeftIcon as ArrowLeftOutline,
  BellIcon as BellOutline,
  XMarkIcon as XMarkOutline,
  PaperAirplaneIcon as PaperAirplaneOutline,
  // Password/Eye
  EyeIcon as EyeOutline,
  EyeSlashIcon as EyeSlashOutline,
  // Edit
  PencilSquareIcon as PencilSquareOutline,
  // Senses (Reframe & Refocus)
  FingerPrintIcon as FingerPrintOutline,
  MusicalNoteIcon as MusicalNoteOutline,
  // Settings
  LockClosedIcon as LockClosedOutline,
  LifebuoyIcon as LifebuoyOutline,
  QuestionMarkCircleIcon as QuestionMarkCircleOutline,
  ChatBubbleLeftIcon as ChatBubbleLeftOutline,
  EnvelopeOpenIcon as EnvelopeOpenOutline,
  CalendarDaysIcon as CalendarDaysOutline,
  ArrowDownTrayIcon as ArrowDownTrayOutline,
  ExclamationTriangleIcon as ExclamationTriangleOutline,
  SpeakerWaveIcon as SpeakerWaveOutline,
  PencilIcon as PencilOutline,
  // Media
  PauseIcon as PauseOutline,
  PlayIcon as PlayOutline,
  BackwardIcon as BackwardOutline,
  ForwardIcon as ForwardOutline,
  // Common
  CheckIcon as CheckOutline,
  PlusIcon as PlusOutline,
  ChevronDownIcon as ChevronDownOutline,
  ChevronUpIcon as ChevronUpOutline,
  ChevronRightIcon as ChevronRightOutline,
  ChevronLeftIcon as ChevronLeftOutline,
  // Quotes
  ChatBubbleBottomCenterTextIcon as ChatBubbleBottomCenterTextOutline,
} from 'react-native-heroicons/outline';

import {
  Cog6ToothIcon as Cog6ToothSolid,
  ArrowRightIcon as ArrowRightSolid,
  ArrowLeftIcon as ArrowLeftSolid,
  BellIcon as BellSolid,
  XMarkIcon as XMarkSolid,
  PaperAirplaneIcon as PaperAirplaneSolid,
  EyeIcon as EyeSolid,
  EyeSlashIcon as EyeSlashSolid,
  PencilSquareIcon as PencilSquareSolid,
  FingerPrintIcon as FingerPrintSolid,
  MusicalNoteIcon as MusicalNoteSolid,
  LockClosedIcon as LockClosedSolid,
  LifebuoyIcon as LifebuoySolid,
  QuestionMarkCircleIcon as QuestionMarkCircleSolid,
  ChatBubbleLeftIcon as ChatBubbleLeftSolid,
  EnvelopeOpenIcon as EnvelopeOpenSolid,
  CalendarDaysIcon as CalendarDaysSolid,
  PauseIcon as PauseSolid,
  PlayIcon as PlaySolid,
  CheckIcon as CheckSolid,
  PlusIcon as PlusSolid,
  ChevronDownIcon as ChevronDownSolid,
  ChevronUpIcon as ChevronUpSolid,
  ChevronRightIcon as ChevronRightSolid,
  ChevronLeftIcon as ChevronLeftSolid,
} from 'react-native-heroicons/solid';

import { View } from 'react-native';
import Svg, { Path, Rect, G } from 'react-native-svg';
import { colors } from '../colors';

// ============================================
// ICON PROPS
// ============================================
export interface IconProps {
  /** Size of the icon */
  size?: number;
  /** Color of the icon */
  color?: string;
  /** Stroke width (for outline icons) */
  strokeWidth?: number;
  /** Custom style for container */
  style?: ViewStyle;
}

// Default values
const defaultSize = 24;
const defaultColor = colors.product.white;

// ============================================
// CUSTOM ICONS (not in Heroicons)
// ============================================

/** Audio wave icon - Samsara: Voice Input */
export const AudioWaveIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <G>
        <Rect x="4" y="9" width="2" height="6" rx="1" fill={color} />
        <Rect x="8" y="6" width="2" height="12" rx="1" fill={color} />
        <Rect x="12" y="4" width="2" height="16" rx="1" fill={color} />
        <Rect x="16" y="7" width="2" height="10" rx="1" fill={color} />
        <Rect x="20" y="9" width="2" height="6" rx="1" fill={color} />
      </G>
    </Svg>
  </View>
);

/** Google icon - Onboarding: Create Account via Google */
export const GoogleIcon: React.FC<IconProps> = ({
  size = defaultSize,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62Z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
        fill="#EA4335"
      />
    </Svg>
  </View>
);

/** Apple icon - Onboarding: Create Account via Apple */
export const AppleIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// EXERCISE ICONS (Managing Anxiety)
// ============================================

/** Flower/Lotus icon - Breathing exercises */
export const FlowerIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = colors.primary.blue,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 48 60" fill="none">
      <Path
        d="M24 60C24 60 24 45 24 36C24 27 18 18 12 12C6 6 0 6 0 6C0 6 6 0 12 0C18 0 24 6 24 12C24 18 24 30 24 36C24 42 24 60 24 60Z"
        fill={color}
      />
      <Path
        d="M24 60C24 60 24 45 24 36C24 27 30 18 36 12C42 6 48 6 48 6C48 6 42 0 36 0C30 0 24 6 24 12C24 18 24 30 24 36C24 42 24 60 24 60Z"
        fill={color}
      />
      <Path
        d="M24 36C24 36 24 24 24 18C24 12 24 6 24 0C24 6 24 12 24 18C24 24 24 36 24 36Z"
        fill={color}
      />
    </Svg>
  </View>
);

/** Yin Yang icon - Guided meditation */
export const YinYangIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = colors.accent.purple,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M30 60C46.5685 60 60 46.5685 60 30C60 13.4315 46.5685 0 30 0C13.4315 0 0 13.4315 0 30C0 46.5685 13.4315 60 30 60ZM30 45C38.2843 45 45 38.2843 45 30C45 21.7157 38.2843 15 30 15C21.7157 15 15 21.7157 15 30C15 38.2843 21.7157 45 30 45ZM30 52.5C21.7157 52.5 15 45.7843 15 37.5C15 29.2157 21.7157 22.5 30 22.5C38.2843 22.5 45 29.2157 45 37.5C45 45.7843 38.2843 52.5 30 52.5ZM30 7.5C38.2843 7.5 45 14.2157 45 22.5C45 30.7843 38.2843 37.5 30 37.5C21.7157 37.5 15 30.7843 15 22.5C15 14.2157 21.7157 7.5 30 7.5ZM30 33.75C32.0711 33.75 33.75 32.0711 33.75 30C33.75 27.9289 32.0711 26.25 30 26.25C27.9289 26.25 26.25 27.9289 26.25 30C26.25 32.0711 27.9289 33.75 30 33.75Z"
        fill={color}
      />
    </Svg>
  </View>
);

/** Hourglass icon - Micro-journalling */
export const HourglassIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = colors.secondary.amber,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 44 60" fill="none">
      <Path
        d="M0 0H44V8C44 16.8366 36.8366 24 28 24H16C7.16344 24 0 16.8366 0 8V0Z"
        fill={color}
      />
      <Path
        d="M0 60H44V52C44 43.1634 36.8366 36 28 36H16C7.16344 36 0 43.1634 0 52V60Z"
        fill={color}
      />
      <Path
        d="M16 24L22 30L28 24H16Z"
        fill={color}
      />
      <Path
        d="M16 36L22 30L28 36H16Z"
        fill={color}
      />
    </Svg>
  </View>
);

/** Spiral icon - Reframe & refocus */
export const SpiralIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = '#F2E4BB',
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Path
        d="M30 0C13.4315 0 0 13.4315 0 30C0 46.5685 13.4315 60 30 60C38.2843 60 45.7843 56.5685 51.1716 51.1716C56.5685 45.7843 60 38.2843 60 30"
        stroke={color}
        strokeWidth="4"
        fill="none"
      />
      <Path
        d="M30 10C18.9543 10 10 18.9543 10 30C10 41.0457 18.9543 50 30 50C36.6274 50 42.5228 46.8389 46.1803 41.8197C49.8377 36.8006 50 30 50 30"
        stroke={color}
        strokeWidth="4"
        fill="none"
      />
      <Path
        d="M30 20C24.4772 20 20 24.4772 20 30C20 35.5228 24.4772 40 30 40C33.3137 40 36.3137 38.3137 38.2843 35.7157C40.2549 33.1177 40 30 40 30"
        stroke={color}
        strokeWidth="4"
        fill="none"
      />
    </Svg>
  </View>
);

/** Eye icon - Reframe 5 things you see */
export const EyeOpenIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4.5C7 4.5 2.73 7.61 1 12C2.73 16.39 7 19.5 12 19.5C17 19.5 21.27 16.39 23 12C21.27 7.61 17 4.5 12 4.5ZM12 17C9.24 17 7 14.76 7 12C7 9.24 9.24 7 12 7C14.76 7 17 9.24 17 12C17 14.76 14.76 17 12 17ZM12 9C10.34 9 9 10.34 9 12C9 13.66 10.34 15 12 15C13.66 15 15 13.66 15 12C15 10.34 13.66 9 12 9Z"
        fill={color}
      />
    </Svg>
  </View>
);

/** Nose icon - Reframe 2 things you smell */
export const NoseIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2C10.5 2 9 3.5 9 5V14C9 16.5 10 19 7 21C6.5 21.5 7 22 7.5 22H16.5C17 22 17.5 21.5 17 21C14 19 15 16.5 15 14V5C15 3.5 13.5 2 12 2Z"
        fill={color}
      />
    </Svg>
  </View>
);

/** Tongue icon - Reframe 1 thing you taste */
export const TongueIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2C7 2 4 6 4 10V14C4 18 7 22 12 22C17 22 20 18 20 14V10C20 6 17 2 12 2ZM12 20C8 20 6 17 6 14V12H18V14C18 17 16 20 12 20Z"
        fill={color}
      />
    </Svg>
  </View>
);

// ============================================
// OUTLINE ICONS (Re-exported with consistent API)
// ============================================
export {
  // System UI
  Cog6ToothOutline as CogIcon,
  ArrowRightOutline as ArrowRightIcon,
  ArrowLeftOutline as ArrowLeftIcon,
  BellOutline as BellIcon,
  XMarkOutline as XMarkIcon,
  PaperAirplaneOutline as PaperAirplaneIcon,
  // Password/Eye
  EyeOutline as EyeIcon,
  EyeSlashOutline as EyeSlashIcon,
  // Edit
  PencilSquareOutline as PencilSquareIcon,
  PencilOutline as PencilIcon,
  // Senses (Reframe & Refocus)
  FingerPrintOutline as FingerPrintIcon,
  MusicalNoteOutline as MusicalNoteIcon,
  // Settings
  LockClosedOutline as LockClosedIcon,
  LifebuoyOutline as LifebuoyIcon,
  QuestionMarkCircleOutline as QuestionMarkCircleIcon,
  ChatBubbleLeftOutline as ChatBubbleLeftIcon,
  EnvelopeOpenOutline as EnvelopeOpenIcon,
  CalendarDaysOutline as CalendarDaysIcon,
  ArrowDownTrayOutline as ArrowDownTrayIcon,
  ExclamationTriangleOutline as ExclamationTriangleIcon,
  SpeakerWaveOutline as SpeakerWaveIcon,
  // Media
  PauseOutline as PauseIcon,
  PlayOutline as PlayIcon,
  BackwardOutline as BackwardIcon,
  ForwardOutline as ForwardIcon,
  // Common
  CheckOutline as CheckIcon,
  PlusOutline as PlusIcon,
  ChevronDownOutline as ChevronDownIcon,
  ChevronUpOutline as ChevronUpIcon,
  ChevronRightOutline as ChevronRightIcon,
  ChevronLeftOutline as ChevronLeftIcon,
  // Quotes
  ChatBubbleBottomCenterTextOutline as QuoteIcon,
};

// ============================================
// SOLID ICONS (Re-exported with consistent API)
// ============================================
export {
  Cog6ToothSolid as CogIconSolid,
  ArrowRightSolid as ArrowRightIconSolid,
  ArrowLeftSolid as ArrowLeftIconSolid,
  BellSolid as BellIconSolid,
  XMarkSolid as XMarkIconSolid,
  PaperAirplaneSolid as PaperAirplaneIconSolid,
  EyeSolid as EyeIconSolid,
  EyeSlashSolid as EyeSlashIconSolid,
  PencilSquareSolid as PencilSquareIconSolid,
  FingerPrintSolid as FingerPrintIconSolid,
  MusicalNoteSolid as MusicalNoteIconSolid,
  LockClosedSolid as LockClosedIconSolid,
  LifebuoySolid as LifebuoyIconSolid,
  QuestionMarkCircleSolid as QuestionMarkCircleIconSolid,
  ChatBubbleLeftSolid as ChatBubbleLeftIconSolid,
  EnvelopeOpenSolid as EnvelopeOpenIconSolid,
  CalendarDaysSolid as CalendarDaysIconSolid,
  PauseSolid as PauseIconSolid,
  PlaySolid as PlayIconSolid,
  CheckSolid as CheckIconSolid,
  PlusSolid as PlusIconSolid,
  ChevronDownSolid as ChevronDownIconSolid,
  ChevronUpSolid as ChevronUpIconSolid,
  ChevronRightSolid as ChevronRightIconSolid,
  ChevronLeftSolid as ChevronLeftIconSolid,
};

// ============================================
// ICON DEFAULTS
// ============================================
export const iconDefaults = {
  size: defaultSize,
  color: defaultColor,
  strokeWidth: 1.5,
} as const;
