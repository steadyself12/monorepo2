/**
 * Managing Anxiety - Reflection Jar Detail
 *
 * Full-screen view of a single past journal entry, fetched by id from the
 * `journal_entries` table. Lets the user re-read a reflection they saved
 * earlier — entries never disappear.
 */
import React, { useEffect, useState } from "react";
import { ScrollView } from "react-native";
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
} from "../../primitives";
import { IconButton } from "../../components/IconButton";
import { useJournal } from "../../services/hooks";
import type { JournalEntry } from "../../services/api";

// ============================================
// TYPES
// ============================================
export interface ReflectionJarDetailProps {
  /** The journal entry id to display */
  entryId: string;
  /** Called when back button is pressed */
  onBack?: () => void;
}

// ============================================
// HELPERS
// ============================================
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const formatLongDate = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

// ============================================
// REFLECTION JAR DETAIL SCREEN
// ============================================
export const ReflectionJarDetail: React.FC<ReflectionJarDetailProps> = ({
  entryId,
  onBack,
}) => {
  const { getEntry } = useJournal();
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    getEntry(entryId)
      .then((data) => {
        if (!cancelled) setEntry(data);
      })
      .catch((err) => {
        if (__DEV__) console.error("Failed to load reflection:", err);
        if (!cancelled) setError("Couldn't load this reflection.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [entryId, getEntry]);

  return (
    <Screen>
      {/* Header */}
      <Row align="center" justify="space-between" px="default" py="xxs">
        <IconButton
          icon={<ArrowLeftIcon />}
          variant="ghost"
          size="medium"
          onPress={onBack}
          accessibilityLabel="Go back"
        />
        <Typography variant="h4">Reflection</Typography>
        {/* Spacer to balance the row */}
        <Box width={48} height={48} />
      </Row>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.default,
          paddingTop: spacing.lg,
          paddingBottom: spacing.xl,
        }}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <Flex py="xl" align="center">
            <Typography variant="body-default" color="tertiary">
              Loading…
            </Typography>
          </Flex>
        ) : error ? (
          <Flex py="xl" align="center">
            <Typography variant="body-default" color="tertiary" align="center">
              {error}
            </Typography>
          </Flex>
        ) : (
          <Box
            bg={colors.product.darkSurface}
            borderRadius={radius.card}
            p="lg"
          >
            <Typography variant="body-sm" color="tertiary">
              {formatLongDate(entry?.created_at)}
            </Typography>
            <Box mt="md">
              <Typography variant="body-lg" color="primary">
                {entry?.text?.trim() || "Untitled reflection"}
              </Typography>
            </Box>
          </Box>
        )}
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

export default ReflectionJarDetail;