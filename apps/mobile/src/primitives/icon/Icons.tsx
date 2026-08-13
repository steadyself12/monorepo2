/**
 * steadyself Design System - Icons
 *
 * Icon system using react-native-heroicons
 * All icons are 24x24 by default
 * Based on Figma design specifications
 */
import React from "react";
import { ViewStyle } from "react-native";
import {
  // System UI
  Cog6ToothIcon as Cog6ToothOutline,
  ArrowRightIcon as ArrowRightOutline,
  ArrowLeftIcon as ArrowLeftOutline,
  ArrowUpIcon as ArrowUpOutline,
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
  PhoneIcon as PhoneOutline,
  QuestionMarkCircleIcon as QuestionMarkCircleOutline,
  ChatBubbleLeftIcon as ChatBubbleLeftOutline,
  EnvelopeOpenIcon as EnvelopeOpenOutline,
  EnvelopeIcon as EnvelopeOutline,
  CalendarDaysIcon as CalendarDaysOutline,
  ArrowDownTrayIcon as ArrowDownTrayOutline,
  ExclamationTriangleIcon as ExclamationTriangleOutline,
  SpeakerWaveIcon as SpeakerWaveOutline,
  PencilIcon as PencilOutline,
  // Settings - Additional
  UserIcon as UserOutline,
  CreditCardIcon as CreditCardOutline,
  ShieldCheckIcon as ShieldCheckOutline,
  DocumentTextIcon as DocumentTextOutline,
  GlobeAltIcon as GlobeAltOutline,
  ArrowUpRightIcon as ArrowUpRightOutline,
  HeartIcon as HeartOutline,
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
  // Share
  ShareIcon as ShareOutline,
  // Voice
  MicrophoneIcon as MicrophoneOutline,
} from "react-native-heroicons/outline";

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
  PhoneIcon as PhoneSolid,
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
  MicrophoneIcon as MicrophoneSolid,
} from "react-native-heroicons/solid";

import { View } from "react-native";
import Svg, { Path, Rect, G } from "react-native-svg";
import { colors } from "../colors";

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
        d="M28.5941 59.9677C46.2454 60.7782 60.7811 46.2417 59.9674 28.5926C59.2614 13.2042 46.7963 0.738428 31.4088 0.0323377C13.7576 -0.778241 -0.778197 13.7583 0.0323358 31.4106C0.741552 46.7989 13.2035 59.2647 28.5909 59.9708L28.5941 59.9677ZM15.4799 9.03419C23.3636 3.55645 33.9132 3.50579 41.5405 9.33816C41.7114 9.46798 41.8824 9.60097 42.0502 9.74029C43.8739 11.2158 50.3455 16.9025 50.7571 26.2273C50.8394 28.0986 50.8964 35.0234 45.8369 40.8526C44.8649 41.9734 41.8254 45.3804 36.5316 46.8369C34.9676 47.2675 29.9271 48.5689 24.5003 46.039C23.6898 45.6591 19.8777 43.8004 17.2561 39.4562C16.4266 38.0852 15.0462 35.7326 14.929 32.408C14.7264 26.6009 18.5606 22.776 18.9849 22.3707C19.8017 21.5823 23.275 18.2292 28.1572 18.7136C29.2242 18.8181 33.1502 19.3849 35.0625 22.5987C36.9147 25.7144 35.6293 29.2702 35.2462 29.7609C35.1417 29.8971 34.9802 29.9794 34.8061 29.9794C34.5243 29.9794 34.2805 29.7673 34.2583 29.4855C34.2425 29.2987 34.214 29.0928 34.1633 28.8712C33.6536 26.6579 31.374 24.66 28.7904 24.4922C26.5361 24.3465 24.9056 25.6511 24.4338 26.0247C24.0887 26.3002 23.2592 27.0189 22.6228 28.2284C21.5779 30.2201 21.8091 32.1072 21.8914 32.6961C22.1447 34.5199 22.9932 35.7421 23.4523 36.4039C23.7657 36.8535 25.2317 38.8736 27.9735 39.9122C31.5956 41.2864 34.8757 39.9755 35.7844 39.6114C41.1194 37.4773 42.8829 32.1547 43.1362 31.3473C44.6908 26.392 42.8006 22.2188 42.161 20.8667C41.8159 20.1385 40.2328 16.9563 36.6171 14.5088C31.7951 11.2443 26.6913 11.5799 24.5921 11.8807C19.0545 12.6723 15.6193 15.8861 14.2863 17.1685C13.1877 18.226 9.34397 22.1808 8.30864 28.6116C7.02952 36.5464 11.0062 42.5054 12.2663 44.3324C15.7997 49.4523 20.4381 51.7289 22.4265 52.568C23.8861 53.1822 29.3255 55.3005 36.1137 53.958C46.391 51.9284 51.5645 43.5946 52.4415 42.1254C47.9646 50.3737 39.074 55.8894 28.9614 55.4841C15.7459 54.9554 5.02217 44.2184 4.51243 30.999C4.16098 21.9116 8.58726 13.8217 15.4799 9.03419Z"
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
        d="M19.6744 29.4904C20.9979 30.1686 22.5671 30.1686 23.8874 29.4904C29.1323 26.7975 42.4296 18.4208 43.5565 2.2209C43.6417 1.0186 42.6753 -0.000244141 41.4697 -0.000244141H2.09205C0.886475 -0.000244141 -0.0799468 1.0186 0.00522954 2.2209C1.13545 18.4175 14.4328 26.7975 19.6744 29.4904ZM7.8218 4.65497H35.74C37.0209 4.65497 37.9971 5.79502 37.8071 7.05956C36.6441 14.8696 29.9119 20.8581 21.7809 20.8581C13.6498 20.8581 6.91762 14.8696 5.75464 7.05956C5.56463 5.79502 6.54088 4.65497 7.8218 4.65497Z"
        fill={color}
      />
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M19.6781 30.509C20.9983 29.8311 22.5674 29.831 23.8908 30.509C29.1324 33.2019 42.4296 41.582 43.56 57.7783H43.5636C43.6488 58.9806 42.6818 60 41.4762 60H2.09514C0.889766 59.9998 -0.07621 58.9805 0.00895618 57.7783C1.1361 41.5787 14.4333 33.2019 19.6781 30.509ZM7.70793 50.7031C6.48939 50.7031 5.4999 51.6917 5.49968 52.9102V53.1372C5.5 54.3556 6.48945 55.3443 7.70793 55.3443H35.861C37.0795 55.3443 38.0689 54.3556 38.0693 53.1372V52.9102C38.069 51.6917 37.0795 50.7031 35.861 50.7031H7.70793ZM21.8803 35.4993C18.8533 35.4994 16.3993 37.9544 16.3993 40.9815C16.3996 44.0083 18.8534 46.4623 21.8803 46.4624C24.9073 46.4624 27.361 44.0084 27.3612 40.9815C27.3612 37.9543 24.9074 35.4993 21.8803 35.4993Z"
        fill={color}
      />
    </Svg>
  </View>
);

/** Spiral icon - Reframe & refocus */
export const SpiralIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = "#F2E4BB",
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 60 60" fill="none">
      <Path
        d="M28.5941 59.9677C46.2454 60.7782 60.7811 46.2417 59.9674 28.5926C59.2614 13.2042 46.7963 0.738428 31.4088 0.0323377C13.7576 -0.778241 -0.778197 13.7583 0.0323358 31.4106C0.741552 46.7989 13.2035 59.2647 28.5909 59.9708L28.5941 59.9677ZM15.4799 9.03419C23.3636 3.55645 33.9132 3.50579 41.5405 9.33816C41.7114 9.46798 41.8824 9.60097 42.0502 9.74029C43.8739 11.2158 50.3455 16.9025 50.7571 26.2273C50.8394 28.0986 50.8964 35.0234 45.8369 40.8526C44.8649 41.9734 41.8254 45.3804 36.5316 46.8369C34.9676 47.2675 29.9271 48.5689 24.5003 46.039C23.6898 45.6591 19.8777 43.8004 17.2561 39.4562C16.4266 38.0852 15.0462 35.7326 14.929 32.408C14.7264 26.6009 18.5606 22.776 18.9849 22.3707C19.8017 21.5823 23.275 18.2292 28.1572 18.7136C29.2242 18.8181 33.1502 19.3849 35.0625 22.5987C36.9147 25.7144 35.6293 29.2702 35.2462 29.7609C35.1417 29.8971 34.9802 29.9794 34.8061 29.9794C34.5243 29.9794 34.2805 29.7673 34.2583 29.4855C34.2425 29.2987 34.214 29.0928 34.1633 28.8712C33.6536 26.6579 31.374 24.66 28.7904 24.4922C26.5361 24.3465 24.9056 25.6511 24.4338 26.0247C24.0887 26.3002 23.2592 27.0189 22.6228 28.2284C21.5779 30.2201 21.8091 32.1072 21.8914 32.6961C22.1447 34.5199 22.9932 35.7421 23.4523 36.4039C23.7657 36.8535 25.2317 38.8736 27.9735 39.9122C31.5956 41.2864 34.8757 39.9755 35.7844 39.6114C41.1194 37.4773 42.8829 32.1547 43.1362 31.3473C44.6908 26.392 42.8006 22.2188 42.161 20.8667C41.8159 20.1385 40.2328 16.9563 36.6171 14.5088C31.7951 11.2443 26.6913 11.5799 24.5921 11.8807C19.0545 12.6723 15.6193 15.8861 14.2863 17.1685C13.1877 18.226 9.34397 22.1808 8.30864 28.6116C7.02952 36.5464 11.0062 42.5054 12.2663 44.3324C15.7997 49.4523 20.4381 51.7289 22.4265 52.568C23.8861 53.1822 29.3255 55.3005 36.1137 53.958C46.391 51.9284 51.5645 43.5946 52.4415 42.1254C47.9646 50.3737 39.074 55.8894 28.9614 55.4841C15.7459 54.9554 5.02217 44.2184 4.51243 30.999C4.16098 21.9116 8.58726 13.8217 15.4799 9.03419Z"
        fill={color}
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

/** Nose icon - Reframe 2 things you smell (legacy) */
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

/** Wind icon - Reframe 2 things you smell (scent of air) */
export const WindIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12.5 6C12.5 4.067 14.067 2.5 16 2.5C17.933 2.5 19.5 4.067 19.5 6C19.5 7.933 17.933 9.5 16 9.5H3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M8.5 18C8.5 19.933 10.067 21.5 12 21.5C13.933 21.5 15.5 19.933 15.5 18C15.5 16.067 13.933 14.5 12 14.5H3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M4.5 12H18C19.933 12 21.5 10.433 21.5 8.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  </View>
);

/** Tongue icon - Reframe 1 thing you taste (legacy) */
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

/** Cup with steam icon - Reframe 1 thing you taste (drink) */
export const CupSteamIcon: React.FC<IconProps> = ({
  size = defaultSize,
  color = defaultColor,
  style,
}) => (
  <View style={[{ width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Steam wisps */}
      <Path
        d="M8 5C8 5 8.5 3 8 2"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Path
        d="M12 5C12 5 12.5 3 12 2"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Path
        d="M16 5C16 5 16.5 3 16 2"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      {/* Cup body */}
      <Path
        d="M5 8H19V12C19 16.4183 15.4183 20 11 20H13C8.58172 20 5 16.4183 5 12V8Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Cup handle */}
      <Path
        d="M19 10H20C21.1046 10 22 10.8954 22 12C22 13.1046 21.1046 14 20 14H19"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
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
  ArrowUpOutline as ArrowUpIcon,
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
  // Telephone handset — the crisis-hotline / help entry point.
  PhoneOutline as PhoneIcon,
  QuestionMarkCircleOutline as QuestionMarkCircleIcon,
  ChatBubbleLeftOutline as ChatBubbleLeftIcon,
  EnvelopeOpenOutline as EnvelopeOpenIcon,
  EnvelopeOutline as EnvelopeIcon,
  CalendarDaysOutline as CalendarDaysIcon,
  ArrowDownTrayOutline as ArrowDownTrayIcon,
  ExclamationTriangleOutline as ExclamationTriangleIcon,
  SpeakerWaveOutline as SpeakerWaveIcon,
  // Settings - Additional
  UserOutline as UserIcon,
  CreditCardOutline as CreditCardIcon,
  ShieldCheckOutline as ShieldCheckIcon,
  DocumentTextOutline as DocumentTextIcon,
  GlobeAltOutline as GlobeAltIcon,
  ArrowUpRightOutline as ExternalLinkIcon,
  HeartOutline as HeartIcon,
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
  // Share
  ShareOutline as ShareIcon,
  // Voice
  MicrophoneOutline as MicrophoneIcon,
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
  PhoneSolid as PhoneIconSolid,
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
  MicrophoneSolid as MicrophoneIconSolid,
};

// ============================================
// ICON DEFAULTS
// ============================================
export const iconDefaults = {
  size: defaultSize,
  color: defaultColor,
  strokeWidth: 1.5,
} as const;
