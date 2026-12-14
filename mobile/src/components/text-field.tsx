import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { colors, fonts, radius } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface Props extends TextInputProps {
  label: string;
  icon?: IconName;
  secure?: boolean;
}

/** Champ de saisie sombre avec libellé, icône et bordure dégradée au focus. */
export const TextField = forwardRef<TextInputInstance, Props>(function TextField({ label, icon, secure, style, ...rest }, ref) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secure);
  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused]}>
        {icon ? <Ionicons name={icon} size={18} color={focused ? colors.pink : colors.textMute} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textMute}
          selectionColor={colors.rose}
          cursorColor={colors.rose}
          style={styles.input}
          secureTextEntry={hidden}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          {...rest}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textDim} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textDim, marginBottom: 8, marginLeft: 2 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 54,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: 'rgba(21,24,33,0.85)',
    borderWidth: 1,
    borderColor: colors.line,
  },
  boxFocused: { borderColor: colors.rose, backgroundColor: 'rgba(29,33,48,0.95)' },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, height: '100%', outlineStyle: 'none' } as object,
});
