// photostudio_app/lib/screens/auth_wrapper.dart

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../providers/auth_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/midnight_ui.dart';
import 'onboarding/onboarding_screen.dart';
import 'auth/login_screen.dart';
import 'client/booking_screen.dart';
import 'photographer/photographer_home_screen.dart';
import 'admin/dashboard_screen.dart';
import 'admin/orders_screen.dart';

class AuthWrapper extends StatefulWidget {
  const AuthWrapper({super.key});

  @override
  State<AuthWrapper> createState() => _AuthWrapperState();
}

class _AuthWrapperState extends State<AuthWrapper> {
  late Future<Map<String, bool>> _initFuture;

  @override
  void initState() {
    super.initState();
    _initFuture = _initialize();
  }

  Future<Map<String, bool>> _initialize() async {
    final authProvider = context.read<AuthProvider>();
    final prefs = await SharedPreferences.getInstance();
    final onboardingComplete = prefs.getBool('onboarding_complete') ?? false;
    final isAuthenticated =
        await authProvider.tryAutoLogin();

    return {
      'onboardingComplete': onboardingComplete,
      'isAuthenticated': isAuthenticated,
    };
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Map<String, bool>>(
      future: _initFuture,
      builder: (ctx, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return Scaffold(
            body: SiteBackground(
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Container(
                      width: 92,
                      height: 92,
                      decoration: BoxDecoration(
                        gradient: AppTheme.goldGradient,
                        shape: BoxShape.circle,
                        boxShadow: const [
                          BoxShadow(
                            color: AppTheme.siteAccentGlow,
                            blurRadius: 28,
                            offset: Offset(0, 8),
                          ),
                        ],
                      ),
                      child: const Icon(
                        Icons.camera_alt_rounded,
                        size: 46,
                        color: Color(0xFF08080E),
                      ),
                    ),
                    const SizedBox(height: 24),
                    Text(
                      'StudioFlow',
                      style: AppTheme.display(40),
                    ),
                    const SizedBox(height: 46),
                    const SizedBox(
                      width: 26,
                      height: 26,
                      child: CircularProgressIndicator(strokeWidth: 2.5),
                    ),
                  ],
                ),
              ),
            ),
          );
        }

        final data = snapshot.data!;
        final onboardingComplete = data['onboardingComplete']!;
        final isAuthenticated = data['isAuthenticated']!;

        // Сначала проверяем onboarding
        if (!onboardingComplete) {
          return const OnboardingScreen();
        }

        // Затем проверяем аутентификацию
        final authProvider = Provider.of<AuthProvider>(context);
        if (isAuthenticated && authProvider.isAuthenticated) {
          switch (authProvider.role) {
            case 'superadmin':
            case 'director':
              return const DashboardScreen();
            case 'manager':
              return const AdminOrdersScreen();
            case 'photographer':
              return const PhotographerHomeScreen();
            case 'client':
              return const BookingScreen();
            default:
              return const LoginScreen();
          }
        }

        return const LoginScreen();
      },
    );
  }
}
