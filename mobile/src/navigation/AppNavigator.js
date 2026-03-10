import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import auth from '@react-native-firebase/auth';
import useAuthStore from '../store/authStore';

// Screens
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import HomeScreen from '../screens/HomeScreen';
import LobbyScreen from '../screens/LobbyScreen';
import WaitingRoomScreen from '../screens/WaitingRoomScreen';
import GameScreen from '../screens/GameScreen';
import ProfileScreen from '../screens/ProfileScreen';
import MatchHistoryScreen from '../screens/MatchHistoryScreen';
import LeaderboardScreen from '../screens/LeaderboardScreen';
import WalletScreen from '../screens/WalletScreen';

const Stack = createNativeStackNavigator();

/**
 * Branded Splash Screen Component
 */
const SplashScreen = () => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // Pulse animation for loading dots
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={splashStyles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0a1a" />

      {/* Background glow */}
      <View style={splashStyles.glowCircle} />

      <Animated.View
        style={[
          splashStyles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}>
        {/* Dice icon */}
        <View style={splashStyles.diceContainer}>
          <View style={splashStyles.dice}>
            <Text style={splashStyles.diceEmoji}>🎲</Text>
          </View>
        </View>

        {/* App Name */}
        <Text style={splashStyles.appName}>LUDO</Text>
        <Text style={splashStyles.tagline}>Multiplayer</Text>

        {/* Color dots representing player colors */}
        <View style={splashStyles.dotsRow}>
          {['#E53935', '#43A047', '#FDD835', '#1E88E5'].map((color, i) => (
            <View
              key={i}
              style={[splashStyles.colorDot, { backgroundColor: color }]}
            />
          ))}
        </View>
      </Animated.View>

      {/* Loading indicator */}
      <Animated.View style={[splashStyles.loadingContainer, { opacity: pulseAnim }]}>
        <Text style={splashStyles.loadingText}>Loading...</Text>
      </Animated.View>
    </View>
  );
};

const splashStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glowCircle: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#6C5CE7',
    opacity: 0.08,
  },
  content: {
    alignItems: 'center',
  },
  diceContainer: {
    marginBottom: 24,
  },
  dice: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: '#141428',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#6C5CE7',
    shadowColor: '#6C5CE7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  diceEmoji: {
    fontSize: 40,
  },
  appName: {
    fontSize: 52,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 12,
  },
  tagline: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6C5CE7',
    letterSpacing: 8,
    marginTop: 4,
    textTransform: 'uppercase',
  },
  dotsRow: {
    flexDirection: 'row',
    marginTop: 30,
    gap: 12,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  loadingContainer: {
    position: 'absolute',
    bottom: 60,
  },
  loadingText: {
    fontSize: 14,
    color: '#555',
    letterSpacing: 2,
  },
});

const AppNavigator = () => {
  const { isAuthenticated, isLoading, setUser, setToken, setLoading } =
    useAuthStore();

  useEffect(() => {
    // Listen for Firebase auth state changes
    const unsubscribe = auth().onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          setToken(token);
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
          });

          // Refresh token every 50 minutes
          const refreshInterval = setInterval(async () => {
            try {
              const newToken = await firebaseUser.getIdToken(true);
              setToken(newToken);
            } catch (err) {
              console.error('Token refresh failed:', err);
              // Graceful re-auth: if token refresh fails, log out
              try {
                await auth().signOut();
              } catch (signOutErr) {
                console.error('Sign out after token failure:', signOutErr);
              }
              setUser(null);
              setToken(null);
            }
          }, 50 * 60 * 1000);

          return () => clearInterval(refreshInterval);
        } catch (tokenErr) {
          console.error('Initial token fetch failed:', tokenErr);
          // If we can't get a token, sign out gracefully
          try {
            await auth().signOut();
          } catch (signOutErr) {
            console.error('Sign out error:', signOutErr);
          }
          setUser(null);
          setToken(null);
        }
      } else {
        setUser(null);
        setToken(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}>
        {!isAuthenticated ? (
          // Auth screens
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Signup" component={SignupScreen} />
          </>
        ) : (
          // App screens
          <>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="Lobby" component={LobbyScreen} />
            <Stack.Screen name="WaitingRoom" component={WaitingRoomScreen} />
            <Stack.Screen
              name="Game"
              component={GameScreen}
              options={{ gestureEnabled: false }}
            />
            <Stack.Screen name="Profile" component={ProfileScreen} />
            <Stack.Screen name="MatchHistory" component={MatchHistoryScreen} />
            <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
            <Stack.Screen name="Wallet" component={WalletScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
