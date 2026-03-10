import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import auth from '@react-native-firebase/auth';
import { userService } from '../services/api';
import useAuthStore from '../store/authStore';

const ProfileScreen = ({ navigation }) => {
  const { profile, setProfile } = useAuthStore();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const [profileRes, statsRes] = await Promise.all([
        userService.getProfile(),
        userService.getStats(),
      ]);
      setProfile(profileRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {profile?.username?.[0]?.toUpperCase() || '?'}
          </Text>
        </View>
        <Text style={styles.username}>{profile?.username || 'Player'}</Text>
        <Text style={styles.email}>{auth().currentUser?.email}</Text>
        <Text style={styles.memberSince}>
          Member since{' '}
          {profile?.created_at
            ? new Date(profile.created_at).toLocaleDateString()
            : '—'}
        </Text>
      </View>

      {/* Stats */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>🎮</Text>
          <Text style={styles.statNumber}>{stats?.games_played || 0}</Text>
          <Text style={styles.statLabel}>Games Played</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>🏆</Text>
          <Text style={styles.statNumber}>{stats?.games_won || 0}</Text>
          <Text style={styles.statLabel}>Games Won</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>📊</Text>
          <Text style={styles.statNumber}>{stats?.win_rate || 0}%</Text>
          <Text style={styles.statLabel}>Win Rate</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statEmoji}>💰</Text>
          <Text style={styles.statNumber}>
            {stats?.wallet_balance?.toLocaleString() || 0}
          </Text>
          <Text style={styles.statLabel}>Coins</Text>
        </View>
      </View>

      {/* Actions */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate('MatchHistory')}>
        <Text style={styles.menuIcon}>📜</Text>
        <Text style={styles.menuText}>Match History</Text>
        <Text style={styles.menuArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate('Leaderboard')}>
        <Text style={styles.menuIcon}>🏆</Text>
        <Text style={styles.menuText}>Leaderboard</Text>
        <Text style={styles.menuArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => navigation.navigate('Wallet')}>
        <Text style={styles.menuIcon}>💎</Text>
        <Text style={styles.menuText}>Wallet</Text>
        <Text style={styles.menuArrow}>→</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },
  content: {
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
  },
  backBtn: {
    fontSize: 16,
    color: '#6C5CE7',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#6C5CE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 3,
    borderColor: '#FFD700',
  },
  avatarText: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
  },
  username: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: '#888',
    marginBottom: 4,
  },
  memberSince: {
    fontSize: 12,
    color: '#555',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#141428',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 10,
    marginHorizontal: '1%',
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  statEmoji: {
    fontSize: 28,
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141428',
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  menuIcon: {
    fontSize: 22,
    marginRight: 14,
  },
  menuText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  menuArrow: {
    fontSize: 18,
    color: '#666',
  },
});

export default ProfileScreen;
