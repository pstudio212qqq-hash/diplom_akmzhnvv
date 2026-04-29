import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Midnight Premium theme — mirrors the StudioFlow web frontend
/// (`web-site/frontend/src/index.css`). Token names are kept the same as
/// the previous light theme so all existing screens keep compiling, but
/// the values are now dark + gold.
class AppTheme {
  // ─── Core palette ──────────────────────────────────────────────────────
  /// Page background `#080810`.
  static const Color siteBg = Color(0xFF080810);

  /// Solid card surface (used when blur is unavailable) `#0e0e16`.
  static const Color sitePaper = Color(0xFF0E0E16);

  /// Primary text — warm off-white `#f0ede8`.
  static const Color siteInk = Color(0xFFF0EDE8);

  /// Muted secondary text `#8a8799`.
  static const Color siteMuted = Color(0xFF8A8799);

  /// Brand gold accent `#c8a55c`.
  static const Color siteAccent = Color(0xFFC8A55C);

  /// Subtle border on glass surfaces — gold @ 18%.
  static const Color siteBorder = Color(0x2EC8A55C);

  // ─── Extra tokens (parallel to the site's CSS variables) ───────────────
  /// Translucent glass fill `rgba(20,20,32,0.6)`.
  static const Color siteGlass = Color(0x99141420);

  /// Slightly brighter glass on hover/press.
  static const Color siteGlassHover = Color(0xBF1C1C2A);

  /// Faint white border for non-gold glass edges (8%).
  static const Color siteBorderLight = Color(0x14FFFFFF);

  /// Gold glow for shadows/halos.
  static const Color siteAccentGlow = Color(0x59C8A55C);

  /// Gold light tint for shimmer / hover.
  static const Color siteAccentLight = Color(0xFFE0C07A);

  // Status colours (mirroring the dashboard chips on the site)
  static const Color siteSuccess = Color(0xFF22C55E);
  static const Color siteWarning = Color(0xFFF59E0B);
  static const Color siteDanger  = Color(0xFFEF4444);
  static const Color siteInfo    = Color(0xFF60A5FA);
  static const Color siteViolet  = Color(0xFFA78BFA);

  // ─── Gold gradient ─────────────────────────────────────────────────────
  static const LinearGradient goldGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [siteAccent, siteAccentLight, siteAccent],
    stops: [0.0, 0.5, 1.0],
  );

  // ─── Typography helpers ────────────────────────────────────────────────
  static TextStyle display(double size, {Color? color, FontStyle? style}) =>
      GoogleFonts.cormorantGaramond(
        color: color ?? siteInk,
        fontSize: size,
        fontStyle: style ?? FontStyle.italic,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.4,
        height: 1.1,
      );

  static TextStyle eyebrow({Color? color}) => GoogleFonts.manrope(
        color: color ?? siteAccent,
        fontSize: 11,
        fontWeight: FontWeight.w600,
        letterSpacing: 4.0,
      );

  // ─── Theme ─────────────────────────────────────────────────────────────
  static final ThemeData lightTheme = darkTheme; // backward compat alias

  static final ThemeData darkTheme = ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: siteBg,
    canvasColor: siteBg,
    splashFactory: InkRipple.splashFactory,
    colorScheme: const ColorScheme.dark(
      brightness: Brightness.dark,
      primary: siteAccent,
      onPrimary: Color(0xFF08080E),
      secondary: siteAccent,
      onSecondary: Color(0xFF08080E),
      surface: sitePaper,
      onSurface: siteInk,
      error: siteDanger,
      onError: Colors.white,
      outline: siteBorder,
    ),
    textTheme: TextTheme(
      displayLarge: GoogleFonts.cormorantGaramond(
        color: siteInk,
        fontStyle: FontStyle.italic,
        fontWeight: FontWeight.w500,
        fontSize: 38,
        letterSpacing: 0.4,
        height: 1.1,
      ),
      displayMedium: GoogleFonts.cormorantGaramond(
        color: siteInk,
        fontStyle: FontStyle.italic,
        fontWeight: FontWeight.w500,
        fontSize: 32,
        height: 1.1,
      ),
      displaySmall: GoogleFonts.cormorantGaramond(
        color: siteInk,
        fontStyle: FontStyle.italic,
        fontWeight: FontWeight.w500,
        fontSize: 28,
        height: 1.15,
      ),
      headlineMedium: GoogleFonts.cormorantGaramond(
        color: siteInk,
        fontStyle: FontStyle.italic,
        fontWeight: FontWeight.w500,
        fontSize: 24,
      ),
      headlineSmall: GoogleFonts.cormorantGaramond(
        color: siteInk,
        fontStyle: FontStyle.italic,
        fontWeight: FontWeight.w500,
        fontSize: 20,
      ),
      titleLarge: GoogleFonts.manrope(
        color: siteInk,
        fontWeight: FontWeight.w600,
        fontSize: 18,
        letterSpacing: 0.2,
      ),
      titleMedium: GoogleFonts.manrope(
        color: siteInk,
        fontWeight: FontWeight.w600,
        fontSize: 15,
      ),
      titleSmall: GoogleFonts.manrope(
        color: siteInk,
        fontWeight: FontWeight.w600,
        fontSize: 13,
        letterSpacing: 0.4,
      ),
      bodyLarge: GoogleFonts.manrope(
        color: siteInk,
        fontSize: 15,
        height: 1.55,
      ),
      bodyMedium: GoogleFonts.manrope(
        color: siteMuted,
        fontSize: 13.5,
        height: 1.55,
      ),
      bodySmall: GoogleFonts.manrope(
        color: siteMuted,
        fontSize: 12,
        height: 1.45,
      ),
      labelLarge: GoogleFonts.manrope(
        color: siteInk,
        fontSize: 13,
        fontWeight: FontWeight.w600,
        letterSpacing: 1.6,
      ),
      labelMedium: GoogleFonts.manrope(
        color: siteMuted,
        fontSize: 11,
        fontWeight: FontWeight.w600,
        letterSpacing: 2.0,
      ),
      labelSmall: GoogleFonts.manrope(
        color: siteAccent,
        fontSize: 10.5,
        fontWeight: FontWeight.w600,
        letterSpacing: 3.4,
      ),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      foregroundColor: siteInk,
      iconTheme: const IconThemeData(color: siteInk),
      titleTextStyle: GoogleFonts.cormorantGaramond(
        color: siteInk,
        fontStyle: FontStyle.italic,
        fontSize: 24,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.4,
      ),
      systemOverlayStyle: null,
    ),
    cardTheme: CardThemeData(
      color: siteGlass,
      elevation: 0,
      shadowColor: Colors.black.withValues(alpha: 0.4),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: siteBorder),
      ),
      margin: const EdgeInsets.symmetric(vertical: 8),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ButtonStyle(
        backgroundColor: WidgetStateProperty.all(siteAccent),
        foregroundColor: WidgetStateProperty.all(const Color(0xFF08080E)),
        elevation: WidgetStateProperty.all(0),
        shape: WidgetStateProperty.all(
          RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
        ),
        padding: WidgetStateProperty.all(
          const EdgeInsets.symmetric(horizontal: 28, vertical: 14),
        ),
        textStyle: WidgetStateProperty.all(
          GoogleFonts.manrope(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            letterSpacing: 3.0,
          ),
        ),
        overlayColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.pressed)) {
            return Colors.black.withValues(alpha: 0.15);
          }
          return null;
        }),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: siteInk,
        side: const BorderSide(color: siteBorder),
        backgroundColor: Colors.white.withValues(alpha: 0.02),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
        textStyle: GoogleFonts.manrope(
          fontSize: 12,
          fontWeight: FontWeight.w600,
          letterSpacing: 2.5,
        ),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: siteAccent,
        textStyle: GoogleFonts.manrope(
          fontSize: 13,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.4,
        ),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white.withValues(alpha: 0.03),
      contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
      hintStyle: GoogleFonts.manrope(color: siteMuted, fontSize: 14),
      labelStyle: GoogleFonts.manrope(
        color: siteMuted,
        fontWeight: FontWeight.w500,
      ),
      floatingLabelStyle: GoogleFonts.manrope(
        color: siteAccent,
        fontWeight: FontWeight.w600,
      ),
      prefixIconColor: siteMuted,
      suffixIconColor: siteMuted,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(999),
        borderSide: const BorderSide(color: siteBorder),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(999),
        borderSide: const BorderSide(color: siteBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(999),
        borderSide: const BorderSide(color: siteAccent, width: 1.4),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(999),
        borderSide: const BorderSide(color: siteDanger, width: 1.2),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(999),
        borderSide: const BorderSide(color: siteDanger, width: 1.4),
      ),
    ),
    chipTheme: ChipThemeData(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(999),
        side: const BorderSide(color: siteBorder),
      ),
      showCheckmark: false,
      backgroundColor: Colors.white.withValues(alpha: 0.03),
      selectedColor: siteAccent.withValues(alpha: 0.16),
      labelStyle: GoogleFonts.manrope(
        color: siteInk,
        fontWeight: FontWeight.w600,
        fontSize: 12,
        letterSpacing: 1.6,
      ),
      secondaryLabelStyle: GoogleFonts.manrope(
        color: siteAccent,
        fontWeight: FontWeight.w700,
        fontSize: 12,
        letterSpacing: 1.6,
      ),
      side: const BorderSide(color: siteBorder),
      padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 6.0),
    ),
    dividerTheme: const DividerThemeData(
      color: siteBorder,
      thickness: 1,
      space: 1,
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: const Color(0xFF0E0E16),
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(22),
        side: const BorderSide(color: siteBorder),
      ),
      titleTextStyle: GoogleFonts.cormorantGaramond(
        color: siteInk,
        fontStyle: FontStyle.italic,
        fontSize: 22,
        fontWeight: FontWeight.w500,
      ),
      contentTextStyle: GoogleFonts.manrope(
        color: siteMuted,
        fontSize: 14,
        height: 1.5,
      ),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Color(0xFF0E0E16),
      surfaceTintColor: Colors.transparent,
      modalBackgroundColor: Color(0xFF0E0E16),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        side: BorderSide(color: siteBorder),
      ),
      showDragHandle: true,
      dragHandleColor: siteBorder,
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: const Color(0xFF14141F),
      contentTextStyle: GoogleFonts.manrope(color: siteInk, fontSize: 13.5),
      actionTextColor: siteAccent,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: siteBorder),
      ),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: siteAccent,
      linearTrackColor: Color(0x33C8A55C),
    ),
    floatingActionButtonTheme: const FloatingActionButtonThemeData(
      backgroundColor: siteAccent,
      foregroundColor: Color(0xFF08080E),
      elevation: 6,
    ),
    iconTheme: const IconThemeData(color: siteInk),
    listTileTheme: ListTileThemeData(
      iconColor: siteMuted,
      textColor: siteInk,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith(
        (s) => s.contains(WidgetState.selected) ? const Color(0xFF08080E) : siteMuted,
      ),
      trackColor: WidgetStateProperty.resolveWith(
        (s) => s.contains(WidgetState.selected)
            ? siteAccent
            : Colors.white.withValues(alpha: 0.1),
      ),
      trackOutlineColor: WidgetStateProperty.all(siteBorder),
    ),
    radioTheme: RadioThemeData(
      fillColor: WidgetStateProperty.resolveWith(
        (s) => s.contains(WidgetState.selected) ? siteAccent : siteMuted,
      ),
    ),
    checkboxTheme: CheckboxThemeData(
      side: const BorderSide(color: siteBorder),
      fillColor: WidgetStateProperty.resolveWith(
        (s) => s.contains(WidgetState.selected) ? siteAccent : Colors.transparent,
      ),
      checkColor: WidgetStateProperty.all(const Color(0xFF08080E)),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
    ),
    tabBarTheme: TabBarThemeData(
      labelColor: siteAccent,
      unselectedLabelColor: siteMuted,
      indicatorColor: siteAccent,
      labelStyle: GoogleFonts.manrope(
        fontSize: 12,
        fontWeight: FontWeight.w700,
        letterSpacing: 2.0,
      ),
      unselectedLabelStyle: GoogleFonts.manrope(
        fontSize: 12,
        fontWeight: FontWeight.w500,
        letterSpacing: 2.0,
      ),
    ),
  );

  // ─── Common decorations ────────────────────────────────────────────────
  static BoxDecoration glassDecoration({
    double radius = 20,
    Color? borderColor,
    double borderWidth = 1,
  }) =>
      BoxDecoration(
        color: siteGlass,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: borderColor ?? siteBorder,
          width: borderWidth,
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x66000000),
            blurRadius: 24,
            offset: Offset(0, 4),
          ),
        ],
      );

  /// Backdrop image filter used for glass surfaces. Wrap your widget in
  /// `BackdropFilter(filter: AppTheme.glassBlur, child: ...)`.
  static ImageFilter glassBlur = ImageFilter.blur(sigmaX: 12, sigmaY: 12);
}

