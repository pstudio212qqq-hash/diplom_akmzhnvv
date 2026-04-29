// photostudio_app/lib/main.dart

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'providers/auth_provider.dart';
import 'providers/order_provider.dart';
import 'providers/user_provider.dart';
import 'providers/report_provider.dart';
import 'providers/schedule_provider.dart';
import 'providers/service_provider.dart';
import 'providers/studio_provider.dart';
import 'providers/language_provider.dart';
import 'providers/gallery_provider.dart';

import 'screens/auth_wrapper.dart';
import 'screens/onboarding/onboarding_screen.dart';
import 'screens/auth/login_screen.dart';
import 'screens/auth/register_screen.dart';
import 'screens/client/my_orders_screen.dart';
import 'screens/client/booking_screen.dart';
import 'screens/client/client_profile_screen.dart';
import 'screens/client/gallery_screen.dart';
import 'screens/photographer/photographer_home_screen.dart';
import 'screens/photographer/photographer_profile_screen.dart';
import 'screens/admin/dashboard_screen.dart';
import 'screens/admin/director_profile_screen.dart';
import 'screens/admin/studio_screen.dart';
import 'screens/admin/users_screen.dart' as users;
import 'screens/admin/orders_screen.dart' as orders;
import 'screens/admin/reports_screen.dart' as reports;
import 'screens/admin/services_screen.dart';
import 'screens/admin/gallery_management_screen.dart';
import 'screens/admin/locations_management_screen.dart';
import 'screens/admin/create_photographer_screen.dart';
import 'screens/shared/reviews_screen.dart';
import 'screens/client/studio_reviews_screen.dart';
import 'screens/manager/manager_profile_screen.dart';
import 'theme/app_theme.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (ctx) => AuthProvider()),
        ChangeNotifierProxyProvider<AuthProvider, OrderProvider>(
          create: (ctx) => OrderProvider(),
          update: (ctx, auth, previous) {
            if (previous == null) {
              return OrderProvider()..update(auth);
            }
            return previous..update(auth);
          },
        ),
        ChangeNotifierProxyProvider<AuthProvider, UserProvider>(
          create: (ctx) => UserProvider(),
          update: (ctx, auth, previous) {
            if (previous == null) {
              return UserProvider()..update(auth);
            }
            return previous..update(auth);
          },
        ),
        ChangeNotifierProxyProvider<AuthProvider, ReportProvider>(
          create: (ctx) => ReportProvider(),
          update: (ctx, auth, previous) {
            if (previous == null) {
              return ReportProvider()..update(auth);
            }
            return previous..update(auth);
          },
        ),
        ChangeNotifierProxyProvider<AuthProvider, ScheduleProvider>(
          create: (ctx) => ScheduleProvider(),
          update: (ctx, auth, previous) {
            if (previous == null) {
              return ScheduleProvider()..update(auth);
            }
            return previous..update(auth);
          },
        ),
        ChangeNotifierProvider(create: (ctx) => ServiceProvider()),
        ChangeNotifierProvider(create: (ctx) => StudioProvider()),
        ChangeNotifierProvider(create: (ctx) => GalleryProvider()),
      ],
      child: ChangeNotifierProvider(
        create: (ctx) => LanguageProvider()..load(),
        child: Consumer<LanguageProvider>(
          builder: (context, language, child) {
            return MaterialApp(
              title: 'StudioFlow',
              theme: AppTheme.lightTheme,
              debugShowCheckedModeBanner: false,
              localizationsDelegates: const [
                GlobalMaterialLocalizations.delegate,
                GlobalWidgetsLocalizations.delegate,
                GlobalCupertinoLocalizations.delegate,
              ],
              supportedLocales: const [Locale('kk'), Locale('ru')],
              locale: language.locale,
              home: const AuthWrapper(),
              routes: {
                '/onboarding': (context) => const OnboardingScreen(),
                '/login': (context) => const LoginScreen(),
                '/register': (context) => const RegisterScreen(),
                '/home': (context) => const BookingScreen(),
                '/client/orders': (context) => const MyOrdersScreen(),
                '/client/gallery': (context) => const GalleryScreen(),
                '/booking': (context) => const BookingScreen(),
                '/client-profile': (context) => const ClientProfileScreen(),
                '/photographer/home': (context) => const PhotographerHomeScreen(),
                '/photographer/profile': (context) =>
                    const PhotographerProfileScreen(),
                '/manager/profile': (context) => const ManagerProfileScreen(),
                '/director/profile': (context) => const DirectorProfileScreen(),
                '/admin/dashboard': (context) => const DashboardScreen(),
                '/admin/users': (context) => const users.AdminUsersScreen(),
                '/admin/orders': (context) => const orders.AdminOrdersScreen(),
                '/admin/reports': (context) => const reports.AdminReportsScreen(),
                '/admin/services': (context) => const ServicesScreen(),
                '/admin/create-photographer': (context) =>
                    const CreatePhotographerScreen(),
                '/admin/studio': (context) => const StudioScreen(),
                '/admin/gallery': (context) => const GalleryManagementScreen(),
                '/admin/locations': (context) => const LocationsManagementScreen(),
                '/admin/reviews': (context) => const ReviewsScreen(),
                '/studio-reviews': (context) => const StudioReviewsScreen(),
              },
            );
          },
        ),
      ),
    );
  }
}
