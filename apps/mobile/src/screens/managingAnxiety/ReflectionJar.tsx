/**
 * Managing Anxiety - Reflection Jar (library)
 *
 * The "Micro-journaling" exercise was renamed to "Reflection Jar": a
 * collection of everything you've written. This screen IS that jar — a list
 * of all past journal entries (newest first), pulled from the
 * `journal_entries` table via useJournal. Tap any entry to read it full
 * screen. Entries persist in the backend, so reflections never disappear.
 */
import React, { useEffect, useMemo } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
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
export interface ReflectionJarProps {
  /** Called when back button is pressed */
  onBack?: () => void;
  /** Called when a past entry is tapped — receives the full entry so the
   *  caller can render the fancy reflection card with its text and date. */
  onOpenEntry?: (entry: JournalEntry) => void;
}

// ============================================
// HELPERS
// ============================================
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Format an ISO timestamp as "Jul 26" (falls back to the raw date string). */
const formatShortDate = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};

/** One-line preview of an entry's text, capped for the list row. */
const previewText = (text: string | null, max = 90): string => {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "Untitled reflection";
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
};

// ============================================
// REFLECTION JAR SCREEN
// ============================================
export const ReflectionJar: React.FC<ReflectionJarProps> = ({
  onBack,
  onOpenEntry,
}) => {
  const { entries, isLoading, error, fetchEntries } = useJournal();

  // Load every reflection on mount (and when the screen re-mounts after
  // writing a new one, so the just-saved entry appears at the top).
  useEffect(() => {
    fetchEntries(100);
  }, [fetchEntries]);

  // Copy before sorting — `sort` mutates in place, and `entries` is the array
  // held in useJournal's state.
  const sorted = useMemo(
    () =>
      [...entries].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    [entries],
  );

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
        <Typography variant="h4">Reflection Jar</Typography>
        {/* Spacer to balance the row */}
        <Box width={48} height={48} />
      </Row>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.default,
          paddingTop: spacing.sm,
          paddingBottom: spacing.xl,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Library section */}
        <Box mb="md">
          <Typography variant="body-sm-semibold" color="secondary">
            YOUR REFLECTIONS
          </Typography>
        </Box>

        {isLoading && entries.length === 0 ? (
          <Flex py="xl" align="center">
            <Typography variant="body-default" color="tertiary">
              Loading your reflections…
            </Typography>
          </Flex>
        ) : error ? (
          <Flex py="xl" align="center">
            <Typography variant="body-default" color="tertiary">
              {error}
            </Typography>
          </Flex>
        ) : sorted.length === 0 ? (
          <Flex py="xl" align="center">
            <Typography variant="body-default" color="tertiary" align="center">
              Your reflections will collect here over time.
            </Typography>
          </Flex>
        ) : (
          <View style={{ gap: spacing.default }}>
            {sorted.map((entry) => (
              <ReflectionRow
                key={entry.id}
                entry={entry}
                onPress={() => onOpenEntry?.(entry)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <HomeIndicator />
    </Screen>
  );
};

// ============================================
// ROW COMPONENT
// ============================================
const ReflectionRow: React.FC<{
  entry: JournalEntry;
  onPress?: () => void;
}> = ({ entry, onPress }) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{
        backgroundColor: colors.product.darkSurface,
        borderRadius: radius.card,
        padding: spacing.default,
      }}
    >
      <Typography variant="body-sm" color="tertiary">
        {formatShortDate(entry.created_at)}
      </Typography>
      <Box mt="xs">
        <Typography
          variant="body-default"
          color="primary"
          numberOfLines={2}
        >
          {previewText(entry.text)}
        </Typography>
      </Box>
    </TouchableOpacity>
  );
};

export default ReflectionJar;