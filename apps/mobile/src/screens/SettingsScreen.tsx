import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ACCENT_OPTIONS,
  BACKGROUND_OPTIONS,
  FONT_OPTIONS,
  LAYOUT,
  THEME_PRESETS,
  ThemePreset,
  resolveFontFamilies,
  SPACING,
  BORDER_RADIUS,
  ICON_SIZE,
} from '../theme/tokens';
import {
  AppText,
  Button,
  Icon,
  IconName,
  Screen,
  SectionHeader,
  Sheet,
  Surface,
  TextField,
} from '../components/ui';

const SETTINGS_KEY = 'devcard.settings';

type LocalSettings = {
  discoverableViaBle: boolean;
  inAppConnect: boolean;
};

const DEFAULT_SETTINGS: LocalSettings = {
  discoverableViaBle: true,
  inAppConnect: true,
};

/** Accepts #RGB or #RRGGBB and returns a normalised #RRGGBB, or null. */
function normaliseHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw.split('').map(c => c + c).join('')}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw}`.toUpperCase();
  return null;
}

export default function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { logout } = useAuth();
  const {
    colors,
    accentColor,
    backgroundColor,
    fontId,
    setAccentColor,
    setBackgroundColor,
    setThemePair,
    setFontId,
  } = useTheme();

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [showFonts, setShowFonts] = useState(false);
  const [bgInput, setBgInput] = useState(backgroundColor);
  const [accentInput, setAccentInput] = useState(accentColor);
  const [bgError, setBgError] = useState<string | null>(null);
  const [accentError, setAccentError] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(SETTINGS_KEY)
      .then(raw => setSettings(raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS))
      .catch(() => setSettings(DEFAULT_SETTINGS));
  }, []);

  useEffect(() => setBgInput(backgroundColor), [backgroundColor]);
  useEffect(() => setAccentInput(accentColor), [accentColor]);

  const updateSettings = async (patch: Partial<LocalSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  const deleteAllData = () => {
    Alert.alert('Delete all my data?', 'This clears local app data and signs you out.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.clear();
          await logout();
        },
      },
    ]);
  };

  const applyBackground = async () => {
    const hex = normaliseHex(bgInput);
    if (!hex) {
      setBgError('Use a hex value like #FFFFFF');
      return;
    }
    setBgError(null);
    await setBackgroundColor(hex);
  };

  const applyAccent = async () => {
    const hex = normaliseHex(accentInput);
    if (!hex) {
      setAccentError('Use a hex value like #111111');
      return;
    }
    setAccentError(null);
    await setAccentColor(hex);
  };

  const activePreset = THEME_PRESETS.find(
    preset =>
      preset.background.toLowerCase() === backgroundColor.toLowerCase() &&
      preset.accent.toLowerCase() === accentColor.toLowerCase(),
  );

  const switchColors = {
    trackColor: { false: colors.border, true: colors.accent },
    thumbColor: colors.textPrimary,
    ios_backgroundColor: colors.border,
  };

  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Section title="Account">
          <SettingRow
            icon="account-multiple-outline"
            label="Connected Platforms"
            onPress={() => navigation.navigate('ConnectPlatforms')}
          />
        </Section>

        <Section title="Privacy">
          <SettingRow
            icon="key-outline"
            label="OAuth Tokens"
            detail="View / Revoke"
            onPress={() => Alert.alert('OAuth Tokens', 'Token management will be available here.')}
          />
          <SettingRow
            icon="bluetooth"
            label="Discoverable via BLE"
            subtitle="Who can detect your DevCard nearby"
            right={
              <Switch
                value={settings.discoverableViaBle}
                onValueChange={value => updateSettings({ discoverableViaBle: value })}
                {...switchColors}
              />
            }
          />
          <SettingRow
            icon="web"
            label="In-app Connect"
            subtitle="Enable WebView platform connections"
            right={
              <Switch
                value={settings.inAppConnect}
                onValueChange={value => updateSettings({ inAppConnect: value })}
                {...switchColors}
              />
            }
          />
        </Section>

        {/* ---------- Preset themes ---------- */}
        <Section title="Theme">
          <View style={styles.presetGrid}>
            {THEME_PRESETS.map(preset => (
              <PresetCard
                key={preset.id}
                preset={preset}
                active={activePreset?.id === preset.id}
                onPress={() => setThemePair(preset.background, preset.accent)}
              />
            ))}
          </View>
          <AppText variant="caption" tone="muted" style={styles.presetHint}>
            {activePreset
              ? `Using ${activePreset.name}.`
              : 'Using a custom theme.'}
          </AppText>
        </Section>

        {/* ---------- Custom theme ---------- */}
        <Section title="Custom theme">
          <Surface variant="default" radius="lg" padding="md" style={styles.customCard}>
            <View
              style={[
                styles.preview,
                { backgroundColor, borderColor: colors.border },
              ]}>
              <AppText style={[styles.previewText, { color: colors.textPrimary }]}>
                Aa
              </AppText>
              <View style={styles.previewRight}>
                <View style={[styles.previewDot, { backgroundColor: accentColor }]} />
                <View style={[styles.previewPill, { backgroundColor: accentColor }]} />
              </View>
            </View>

            <AppText variant="label" tone="secondary" style={styles.groupLabel}>
              Background
            </AppText>
            <View style={styles.swatchRow}>
              {BACKGROUND_OPTIONS.map(option => (
                <ColorSwatch
                  key={option.id}
                  hex={option.hex}
                  label={`Use ${option.name} background`}
                  active={backgroundColor.toLowerCase() === option.hex.toLowerCase()}
                  borderColor={colors.border}
                  activeBorder={colors.textPrimary}
                  onPress={() => setBackgroundColor(option.hex)}
                />
              ))}
            </View>
            <TextField
              value={bgInput}
              onChangeText={setBgInput}
              onSubmitEditing={applyBackground}
              placeholder="#FFFFFF"
              autoCapitalize="characters"
              autoCorrect={false}
              monospace
              maxLength={7}
              error={bgError}
              returnKeyType="done"
            />
            <Button
              label="Apply background"
              variant="secondary"
              onPress={applyBackground}
              style={styles.applyBtn}
            />

            <AppText variant="label" tone="secondary" style={[styles.groupLabel, styles.groupLabelSpaced]}>
              Accent
            </AppText>
            <View style={styles.swatchRow}>
              {ACCENT_OPTIONS.map(option => (
                <ColorSwatch
                  key={option.id}
                  hex={option.hex}
                  label={`Use ${option.name} accent`}
                  active={accentColor.toLowerCase() === option.hex.toLowerCase()}
                  borderColor={colors.border}
                  activeBorder={colors.textPrimary}
                  onPress={() => setAccentColor(option.hex)}
                />
              ))}
            </View>
            <TextField
              value={accentInput}
              onChangeText={setAccentInput}
              onSubmitEditing={applyAccent}
              placeholder="#111111"
              autoCapitalize="characters"
              autoCorrect={false}
              monospace
              maxLength={7}
              error={accentError}
              returnKeyType="done"
            />
            <Button
              label="Apply accent"
              variant="secondary"
              onPress={applyAccent}
              style={styles.applyBtn}
            />
          </Surface>
        </Section>

        {/* ---------- Type ---------- */}
        <Section title="Text">
          <SettingRow
            icon="format-font"
            label="Font"
            detail={FONT_OPTIONS.find(f => f.id === fontId)?.name ?? 'Medium'}
            onPress={() => setShowFonts(true)}
          />
        </Section>

        <Section title="Danger Zone">
          <Button
            label="Delete All My Data"
            variant="destructive"
            icon="trash-can-outline"
            onPress={deleteAllData}
          />
        </Section>

        <Button
          label="Sign Out"
          variant="secondary"
          icon="logout-variant"
          onPress={logout}
          style={styles.signOut}
        />

        <View style={styles.footer}>
          <AppText variant="caption" tone="muted" align="center">
            Self-hosting: devcard.dev/self-host
          </AppText>
          <AppText variant="caption" tone="muted" align="center">
            Docker Compose - Apache 2.0 - community-owned
          </AppText>
        </View>
      </ScrollView>

      {/* ---------- Font picker ---------- */}
      <Sheet
        visible={showFonts}
        onClose={() => setShowFonts(false)}
        eyebrow="Appearance"
        title="Choose a font"
        scrollable>
        {FONT_OPTIONS.map(option => {
          const active = option.id === fontId;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Use ${option.name}`}
              onPress={() => {
                setFontId(option.id);
                setShowFonts(false);
              }}
              style={[
                styles.fontRow,
                {
                  borderColor: active ? colors.accentBorder : colors.border,
                  backgroundColor: active ? colors.accentSoft : colors.bgCard,
                },
              ]}>
              <View style={styles.fontRowText}>
                <AppText variant="title" style={{ fontFamily: resolveFontFamilies(option.id).sans }}>
                  {option.name}
                </AppText>
                <AppText
                  variant="caption"
                  tone="muted"
                  style={{ fontFamily: resolveFontFamilies(option.id).sans }}>
                  The quick brown fox
                </AppText>
              </View>
              {active ? <Icon name="check" size={18} color={colors.accent} /> : null}
            </Pressable>
          );
        })}
      </Sheet>
    </Screen>
  );
}

function PresetCard({
  preset,
  active,
  onPress,
}: {
  preset: ThemePreset;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Use ${preset.name} theme`}
      onPress={onPress}
      style={[
        styles.presetCard,
        {
          borderColor: active ? colors.textPrimary : colors.border,
        },
        active && styles.presetCardActive,
      ]}>
      <View style={[styles.presetPreview, { backgroundColor: preset.background }]}>
        <View style={[styles.presetDot, { backgroundColor: preset.accent }]} />
        <View style={[styles.presetLine, { backgroundColor: preset.accent }]} />
        <View style={[styles.presetLine, styles.presetLineShort, styles.presetLineFaint, { backgroundColor: preset.accent }]} />
      </View>
      <View style={styles.presetMeta}>
        <AppText variant="caption" numberOfLines={1}>
          {preset.name}
        </AppText>
        {active ? <Icon name="check" size={14} color={colors.accent} /> : null}
      </View>
    </Pressable>
  );
}

function ColorSwatch({
  hex,
  label,
  active,
  borderColor,
  activeBorder,
  onPress,
}: {
  hex: string;
  label: string;
  active: boolean;
  borderColor: string;
  activeBorder: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.swatch,
        { backgroundColor: hex, borderColor: active ? activeBorder : borderColor },
        active && styles.swatchActive,
      ]}
    />
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      {children}
    </View>
  );
}

function SettingRow({
  icon,
  label,
  detail,
  subtitle,
  right,
  onPress,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Surface variant="default" radius="lg" padding="md" onPress={onPress} style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
        <Icon name={icon} size={ICON_SIZE.sm} color={colors.textSecondary} />
      </View>

      <View style={styles.rowText}>
        <AppText variant="title">{label}</AppText>
        {subtitle ? (
          <AppText variant="caption" tone="muted" style={styles.rowSubtitle}>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {detail ? (
        <AppText variant="caption" tone="secondary" style={styles.rowDetail}>
          {detail}
        </AppText>
      ) : null}

      {right ?? (onPress ? <Icon name="chevron-right" size={ICON_SIZE.md} color={colors.textMuted} /> : null)}
    </Surface>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: LAYOUT.screenPadding,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  section: { marginBottom: SPACING.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: LAYOUT.cardGap,
    minHeight: 62,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, marginLeft: SPACING.md, marginRight: SPACING.sm },
  rowSubtitle: { marginTop: 2 },
  rowDetail: { marginRight: SPACING.sm },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  presetCard: {
    width: '48.5%',
    borderRadius: LAYOUT.cardRadius,
    marginBottom: LAYOUT.cardGap,
    padding: SPACING.sm,
    borderWidth: 1,
  },
  presetCardActive: {
    borderWidth: 2,
  },
  presetPreview: {
    height: 64,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
    justifyContent: 'center',
  },
  presetDot: {
    width: 14,
    height: 14,
    borderRadius: BORDER_RADIUS.full,
    marginBottom: SPACING.xs,
  },
  presetLine: {
    height: 4,
    borderRadius: 2,
    width: '62%',
  },
  presetLineShort: {
    width: '38%',
    marginTop: SPACING.xxs * 2,
  },
  presetLineFaint: {
    opacity: 0.4,
  },
  presetMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
    gap: SPACING.xs,
  },
  presetHint: { marginTop: SPACING.xs },
  customCard: { gap: SPACING.xs },
  preview: {
    height: 72,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewText: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  previewRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  previewDot: { width: 18, height: 18, borderRadius: BORDER_RADIUS.full },
  previewPill: { width: 64, height: 26, borderRadius: BORDER_RADIUS.sm },
  groupLabel: { marginBottom: SPACING.sm },
  groupLabelSpaced: { marginTop: SPACING.lg },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: SPACING.sm },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: BORDER_RADIUS.full,
    borderWidth: 1.5,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  swatchActive: { borderWidth: 3 },
  applyBtn: { marginTop: SPACING.xs },
  fontRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.sm,
  },
  fontRowText: { flex: 1 },
  signOut: { marginTop: SPACING.xs },
  footer: { alignItems: 'center', marginTop: SPACING.lg, gap: SPACING.xxs },
});
