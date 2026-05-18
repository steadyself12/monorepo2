/**
 * Settings - Frequently Asked Questions
 *
 * Screen with collapsible FAQ accordion
 * Based on Figma design: node 92-1311
 */
import React, { useState } from 'react';
import { ScrollView, TouchableOpacity, LayoutAnimation, Platform, UIManager } from 'react-native';
import {
  Screen,
  HomeIndicator,
  Row,
  Flex,
  Box,
  Typography,
  colors,
  spacing,
  ArrowLeftIcon,
  ChevronDownIcon,
} from '../../primitives';
import { IconButton } from '../../components/IconButton';

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ============================================
// TYPES
// ============================================
export interface FAQItem {
  /** Question text */
  question: string;
  /** Answer text */
  answer: string;
}

export interface FAQProps {
  /** List of FAQ items */
  items?: FAQItem[];
  /** Called when back button is pressed */
  onBack?: () => void;
}

// ============================================
// FAQ ACCORDION ITEM COMPONENT
// ============================================
interface FAQAccordionItemProps {
  item: FAQItem;
  isExpanded: boolean;
  onToggle: () => void;
}

const FAQAccordionItem: React.FC<FAQAccordionItemProps> = ({
  item,
  isExpanded,
  onToggle,
}) => {
  return (
    <TouchableOpacity onPress={onToggle} activeOpacity={0.7}>
      <Row align="center" justify="space-between">
        <Box style={{ flex: 1, paddingRight: spacing.sm }}>
          <Typography variant="body-default" style={{ width: 280 }}>
            {item.question}
          </Typography>
        </Box>
        <IconButton
          icon={
            <ChevronDownIcon
              size={24}
              color={colors.text.primary}
              style={{
                transform: [{ rotate: isExpanded ? '180deg' : '0deg' }],
              }}
            />
          }
          variant="ghost"
          size="medium"
          onPress={onToggle}
          accessibilityLabel={isExpanded ? 'Collapse answer' : 'Expand answer'}
        />
      </Row>
      {isExpanded && (
        <Box pt="sm" pb="md">
          <Typography variant="body-small" color="secondary">
            {item.answer}
          </Typography>
        </Box>
      )}
    </TouchableOpacity>
  );
};

// ============================================
// DEFAULT FAQ DATA
// ============================================
const defaultFAQItems: FAQItem[] = [
  {
    question: "Why I can't skip ahead in the 33-day program?",
    answer:
      "The 33-day program is designed to build skills progressively. Each day builds on the previous one, creating lasting habits and deeper understanding. Skipping ahead might mean missing foundational techniques that support later exercises.",
  },
  {
    question: 'Does steadyself work offline?',
    answer:
      "Yes! Most features work offline. Your journal entries, breathing exercises, and meditation timers are available without an internet connection. Some features like syncing and audio content may require connectivity.",
  },
  {
    question: 'How does Samsara work?',
    answer:
      "Samsara is our AI-powered companion designed to provide empathetic support during difficult moments. It uses conversational guidance to help you process emotions and find grounding techniques tailored to your current state.",
  },
  {
    question: 'How is my data stored and managed?',
    answer:
      "Your data is encrypted and stored securely. We use industry-standard encryption for data at rest and in transit. You can export or delete your data at any time from the settings menu.",
  },
  {
    question: 'Is my data secure?',
    answer:
      "Absolutely. We employ end-to-end encryption, secure servers, and follow best practices for data security. We never sell your personal information and you maintain full control over your data.",
  },
  {
    question: 'Is anything from my crisis sessions recorded or stored?',
    answer:
      "No. Crisis sessions with Samsara are not recorded or stored. We prioritize your privacy and safety during vulnerable moments. Once a session ends, the conversation content is not retained.",
  },
  {
    question: 'Can I use steadyself while wearing headphones?',
    answer:
      "Yes, steadyself works great with headphones! In fact, we recommend using headphones for meditation and breathing exercises for an immersive experience.",
  },
  {
    question: 'Does steadyself replace therapy?',
    answer:
      "No. steadyself is a supportive tool designed to complement professional mental health care, not replace it. If you're experiencing severe symptoms, please reach out to a licensed mental health professional.",
  },
];

// ============================================
// FAQ SCREEN
// ============================================
export const FAQ: React.FC<FAQProps> = ({
  items = defaultFAQItems,
  onBack,
}) => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const handleToggle = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIndex(expandedIndex === index ? null : index);
  };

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
          Frequently asked questions
        </Typography>
        <Box width={32} height={32} />
      </Row>

      {/* Content */}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Box px="default" pt="xl" pb="xxl">
          <Flex gap={20}>
            {items.map((item, index) => (
              <FAQAccordionItem
                key={index}
                item={item}
                isExpanded={expandedIndex === index}
                onToggle={() => handleToggle(index)}
              />
            ))}
          </Flex>
        </Box>
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

export default FAQ;
