import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { walletService } from '../services/api';

const WalletScreen = ({ navigation }) => {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [balanceRes, txRes] = await Promise.all([
        walletService.getBalance(),
        walletService.getTransactions(30, 0),
      ]);
      setBalance(balanceRes.data.balance);
      setTransactions(txRes.data || []);
    } catch (error) {
      console.error('Failed to fetch wallet data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const renderTransaction = ({ item }) => {
    const isCredit = item.type === 'credit';
    const date = item.created_at
      ? new Date(item.created_at).toLocaleDateString()
      : '—';
    const time = item.created_at
      ? new Date(item.created_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <View style={styles.txCard}>
        <View style={styles.txLeft}>
          <View
            style={[
              styles.txIcon,
              isCredit ? styles.creditIcon : styles.debitIcon,
            ]}>
            <Text style={styles.txIconText}>{isCredit ? '↓' : '↑'}</Text>
          </View>
          <View>
            <Text style={styles.txDescription}>
              {item.description || (isCredit ? 'Credit' : 'Debit')}
            </Text>
            <Text style={styles.txDate}>
              {date} · {time}
            </Text>
          </View>
        </View>
        <Text
          style={[
            styles.txAmount,
            isCredit ? styles.creditAmount : styles.debitAmount,
          ]}>
          {isCredit ? '+' : '-'}
          {item.amount}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Wallet</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Balance Card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total Balance</Text>
        <Text style={styles.balanceAmount}>
          💰 {balance.toLocaleString()}
        </Text>
        <Text style={styles.balanceSub}>coins</Text>
      </View>

      {/* Transactions */}
      <Text style={styles.sectionTitle}>TRANSACTION HISTORY</Text>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6C5CE7" />
        </View>
      ) : (
        <FlatList
          data={transactions}
          renderItem={renderTransaction}
          keyExtractor={(item) => item.id?.toString()}
          contentContainerStyle={styles.txList}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyEmoji}>💎</Text>
              <Text style={styles.emptyText}>No transactions yet</Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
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
  balanceCard: {
    backgroundColor: '#141428',
    marginHorizontal: 20,
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFD700',
    marginBottom: 24,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  balanceLabel: {
    fontSize: 14,
    color: '#888',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 8,
  },
  balanceAmount: {
    fontSize: 42,
    fontWeight: '900',
    color: '#FFD700',
  },
  balanceSub: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#666',
    letterSpacing: 3,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  txList: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  txCard: {
    backgroundColor: '#141428',
    borderRadius: 14,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  creditIcon: {
    backgroundColor: 'rgba(0,184,148,0.15)',
  },
  debitIcon: {
    backgroundColor: 'rgba(229,57,53,0.15)',
  },
  txIconText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
  },
  txDescription: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 3,
  },
  txDate: {
    fontSize: 12,
    color: '#666',
  },
  txAmount: {
    fontSize: 18,
    fontWeight: '800',
  },
  creditAmount: {
    color: '#00B894',
  },
  debitAmount: {
    color: '#E53935',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 60,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
});

export default WalletScreen;
