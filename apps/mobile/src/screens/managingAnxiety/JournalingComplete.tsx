/**
 * Managing Anxiety - Journaling Complete Screen
 *
 * Quote card screen with share functionality
 * Based on Figma design: node 39-1716
 */
import React, { useRef } from "react";
import { View, Text, Alert, Share, Platform } from "react-native";
import { captureRef } from "react-native-view-shot";
import * as FileSystem from "expo-file-system";
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Ellipse,
  Path,
} from "react-native-svg";
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Center,
  Typography,
  colors,
  radius,
  spacing,
  XMarkIcon,
  Logo,
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { Button } from "../../components/Button";

// ============================================
// TYPES
// ============================================
export interface JournalingCompleteProps {
  /** The quote to display */
  quote?: string;
  /** Word to highlight in the quote */
  highlight?: string;
  /** User's name for personalization */
  userName?: string;
  /** Called when close button is pressed */
  onClose?: () => void;
  /** Called when "Go to the next exercise" is pressed */
  onNextExercise?: () => void;
}

// ============================================
// QUOTE MARK ICON COMPONENT
// ============================================
interface QuoteMarkProps {
  variant: "open" | "close";
  color?: string;
}

const QuoteMark: React.FC<QuoteMarkProps> = ({
  variant,
  color = colors.secondary.amber,
}) => {
  return (
    <View
      style={{
        width: 40,
        height: 40,
        transform: variant === "close" ? [{ rotate: "180deg" }] : [],
      }}
    >
      <Svg width="40" height="40" viewBox="0 0 40 40" fill="none">
        <Path
          d="M8.93733 35.0206C6.24886 35.0206 4.06903 34.0676 2.39782 32.1615C0.799273 30.1821 0 27.6162 0 24.4639C0 20.3585 1.19891 16.5464 3.59673 13.0275C5.99455 9.43528 8.97366 6.75945 12.5341 5L13.188 6.31958C11.6621 7.49255 10.3179 8.99541 9.15531 10.8282C7.99273 12.6609 7.15713 14.9335 6.6485 17.646L8.93733 18.1959C11.4805 18.7823 13.4423 19.882 14.8229 21.4948C16.2761 23.0344 17.0027 24.9038 17.0027 27.1031C17.0027 29.449 16.2035 31.3551 14.6049 32.8213C13.079 34.2875 11.1898 35.0206 8.93733 35.0206ZM31.9346 35.0206C29.2461 35.0206 27.0663 34.0676 25.3951 32.1615C23.7965 30.1821 22.9973 27.6162 22.9973 24.4639C22.9973 20.3585 24.1962 16.5464 26.594 13.0275C28.9918 9.43528 31.9709 6.75945 35.5313 5L36.1853 6.31958C34.6594 7.49255 33.3152 8.99541 32.1526 10.8282C30.99 12.6609 30.1544 14.9335 29.6458 17.646L31.9346 18.1959C34.4777 18.7823 36.4396 19.882 37.8202 21.4948C39.2734 23.0344 40 24.9038 40 27.1031C40 29.449 39.2007 31.3551 37.6022 32.8213C36.0763 34.2875 34.1871 35.0206 31.9346 35.0206Z"
          fill={color}
        />
      </Svg>
    </View>
  );
};

// ============================================
// SHARE ICON COMPONENT
// ============================================
const ShareIcon: React.FC<{ color?: string }> = ({
  color = colors.text.black,
}) => {
  return (
    <View style={{ width: 24, height: 24 }}>
      <Svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <Path
          d="M18 16.08C17.24 16.08 16.56 16.38 16.04 16.85L8.91 12.7C8.96 12.47 9 12.24 9 12C9 11.76 8.96 11.53 8.91 11.3L15.96 7.19C16.5 7.69 17.21 8 18 8C19.66 8 21 6.66 21 5C21 3.34 19.66 2 18 2C16.34 2 15 3.34 15 5C15 5.24 15.04 5.47 15.09 5.7L8.04 9.81C7.5 9.31 6.79 9 6 9C4.34 9 3 10.34 3 12C3 13.66 4.34 15 6 15C6.79 15 7.5 14.69 8.04 14.19L15.16 18.35C15.11 18.56 15.08 18.78 15.08 19C15.08 20.61 16.39 21.92 18 21.92C19.61 21.92 20.92 20.61 20.92 19C20.92 17.39 19.61 16.08 18 16.08Z"
          fill={color}
        />
      </Svg>
    </View>
  );
};

// ============================================
// AMBER GRADIENT ELLIPSE COMPONENT
// ============================================
const AmberGradientEllipse: React.FC = () => {
  return (
    <View
      style={{
        position: "absolute",
        top: -50,
        left: -100,
        width: 300,
        height: 300,
        zIndex: 0,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 300 300">
        <Defs>
          <RadialGradient
            id="amberGradientQuote"
            cx="50%"
            cy="50%"
            rx="50%"
            ry="50%"
          >
            <Stop
              offset="0%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.35"
            />
            <Stop
              offset="25%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.25"
            />
            <Stop
              offset="50%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.15"
            />
            <Stop
              offset="75%"
              stopColor={colors.secondary.amber}
              stopOpacity="0.06"
            />
            <Stop
              offset="100%"
              stopColor={colors.secondary.amber}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="150"
          cy="150"
          rx="150"
          ry="150"
          fill="url(#amberGradientQuote)"
        />
      </Svg>
    </View>
  );
};

// ============================================
// JOURNALING COMPLETE SCREEN
// ============================================
export const JournalingComplete: React.FC<JournalingCompleteProps> = ({
  quote = "It's easy to miss the quiet good things. Today you noticed them",
  highlight = "you",
  userName = "Kailash Sarma",
  onClose,
  onNextExercise,
}) => {
  const viewShotRef = useRef<View>(null);

  // Share the quote card as an image
  const handleShare = async () => {
    try {
      if (!viewShotRef.current) {
        // Fallback to text share
        await Share.share({
          message: `"${quote}"\n\n— Curated by steadyself for ${userName}`,
          title: "Quote of the day",
        });
        return;
      }

      let uri: string | null = null;

      if (Platform.OS === "android") {
        // Use Skia's makeImageFromView for Android (more reliable with SVGs)
        // Dynamic import to avoid crash if Skia native modules aren't linked
        try {
          const { makeImageFromView } =
            await import("@shopify/react-native-skia");
          const skImage = await makeImageFromView(viewShotRef);
          if (skImage) {
            // Encode to base64 directly using Skia's method
            const base64 = skImage.encodeToBase64();
            if (base64) {
              // Save to a temporary file
              const filePath = `${FileSystem.cacheDirectory}quote_${Date.now()}.png`;
              await FileSystem.writeAsStringAsync(filePath, base64, {
                encoding: FileSystem.EncodingType.Base64,
              });
              uri = filePath;
            }
          }
        } catch (skiaError) {
          if (__DEV__) console.error("Skia capture failed:", skiaError);
          // Skia failed, will fall through to text share
        }
      } else {
        // iOS: Use react-native-view-shot (works reliably on iOS)
        try {
          uri = await captureRef(viewShotRef, {
            format: "png",
            quality: 1.0,
            result: "tmpfile",
          });
        } catch (captureError) {
          if (__DEV__) console.error("View capture failed:", captureError);
        }
      }

      // Share the image if we captured it
      if (uri) {
        if (Platform.OS === "ios") {
          await Share.share({ url: uri });
        } else {
          // Android: Share file URI
          await Share.share({
            url: `file://${uri}`,
            title: "Quote of the day",
          });
        }
        return;
      }

      // Fallback to text share
      await Share.share({
        message: `"${quote}"\n\n— Curated by steadyself for ${userName}`,
        title: "Quote of the day",
      });
    } catch (error: any) {
      if (
        error?.message?.includes("cancel") ||
        error?.message?.includes("dismissed")
      ) {
        return; // User cancelled
      }
      // On any error, fall back to text sharing
      try {
        await Share.share({
          message: `"${quote}"\n\n— Curated by steadyself for ${userName}`,
          title: "Quote of the day",
        });
      } catch (shareError: any) {
        if (
          !shareError?.message?.includes("cancel") &&
          !shareError?.message?.includes("dismissed")
        ) {
          if (__DEV__) console.error("Error sharing quote:", shareError);
        }
      }
    }
  };

  // Parse quote to highlight the specified word in italic
  const renderQuote = () => {
    const quoteStyle = {
      fontFamily: "DMSerifDisplay-Regular",
      fontSize: 36,
      lineHeight: 44,
      color: colors.text.primary,
    };
    const highlightStyle = {
      fontFamily: "DMSerifDisplay-Italic",
      fontSize: 36,
      lineHeight: 44,
      color: colors.secondary.amber,
      // Note: fontStyle removed - Android doesn't handle both fontFamily italic AND fontStyle italic well
    };

    if (!highlight) {
      return <Text style={quoteStyle}>{quote}</Text>;
    }

    // Find the highlight word (case-insensitive)
    const lowerQuote = quote.toLowerCase();
    const lowerHighlight = highlight.toLowerCase();
    const index = lowerQuote.indexOf(lowerHighlight);

    if (index === -1) {
      return <Text style={quoteStyle}>{quote}</Text>;
    }

    const before = quote.substring(0, index);
    const word = quote.substring(index, index + highlight.length);
    const after = quote.substring(index + highlight.length);

    return (
      <Text style={quoteStyle}>
        {before}
        <Text style={highlightStyle}>{word}</Text>
        {after}
      </Text>
    );
  };

  return (
    <Screen bgColor="black">
      {/* Header */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <Box width={48} />
        <Text
          style={{
            fontFamily: "DMSerifText-Regular",
            fontSize: 24,
            fontWeight: "400",
            color: colors.text.primary,
          }}
        >
          Quote of the day
        </Text>
        <IconButton
          icon={<XMarkIcon />}
          variant="ghost"
          size="medium"
          onPress={onClose}
          accessibilityLabel="Close"
        />
      </Row>

      {/* Quote Card */}
      <Flex flex={1} px="default" py="lg" justify="center">
        <View
          ref={viewShotRef}
          collapsable={false}
          style={{
            borderRadius: radius.card,
            overflow: "hidden",
          }}
        >
          <View style={{ backgroundColor: "#080808" }}>
            <Box p="lg">
              {/* Decorative gradient */}
              <AmberGradientEllipse />

              {/* Opening quote mark */}
              <Box mb="md" style={{ zIndex: 1 }}>
                <QuoteMark variant="open" />
              </Box>

              {/* Quote text */}
              <Box style={{ zIndex: 1 }}>{renderQuote()}</Box>

              {/* Closing quote mark */}
              <Row justify="flex-end" mt="md" mb="lg" style={{ zIndex: 1 }}>
                <QuoteMark variant="close" />
              </Row>

              {/* Attribution */}
              <Row style={{ zIndex: 1 }}>
                <Text
                  style={{
                    fontFamily: "Rubik-SemiBold",
                    fontSize: 18,
                    lineHeight: 27,
                    color: colors.text.secondary,
                  }}
                >
                  —{" "}
                </Text>
                <Flex>
                  <Text
                    style={{
                      fontFamily: "Rubik-SemiBold",
                      fontSize: 18,
                      lineHeight: 27,
                      color: colors.text.secondary,
                    }}
                  >
                    Curated by steadyself for
                  </Text>
                  <Text
                    style={{
                      fontFamily: "Rubik-SemiBold",
                      fontSize: 18,
                      lineHeight: 27,
                      color: colors.secondary.amber,
                    }}
                  >
                    {userName}
                  </Text>
                </Flex>
              </Row>

              {/* Logo */}
              <Row justify="flex-end" mt="md" style={{ zIndex: 1 }}>
                <Logo size="lg" />
              </Row>
            </Box>
          </View>
        </View>
      </Flex>

      {/* CTAs */}
      <Flex px="default" py="default" gap="sm">
        <Button
          label="Share"
          variant="filled"
          iconLeft={<ShareIcon />}
          onPress={handleShare}
          fullWidth
        />
        <Button
          label="Go to the next exercise"
          variant="outlined"
          onPress={onNextExercise}
          fullWidth
        />
      </Flex>

      <HomeIndicator />
    </Screen>
  );
};

export default JournalingComplete;
