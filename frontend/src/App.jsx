import React, { useCallback, useEffect, useState } from 'react';
import AppLayout from './layouts/AppLayout';
import ActivityPage from './pages/ActivityPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ChatPage from './pages/ChatPage';
import ComparisonPage from './pages/ComparisonPage';
import CustomersPage from './pages/CustomersPage';
import DashboardPage from './pages/DashboardPage';
import HistoryPage from './pages/HistoryPage';
import MemoryCenterPage from './pages/MemoryCenterPage';
import PlatformGuidePage from './pages/PlatformGuidePage';
import { api } from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('CUST001');
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checkingHealth, setCheckingHealth] = useState(true);
  const [syncingData, setSyncingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  const refreshHealth = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const h = await api.getHealth(true);
      setHealth(h);
      return true;
    } catch (err) {
      setHealth(null);
      setLoadError(err.message || 'Backend API is not reachable.');
      return false;
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  const loadAllData = useCallback(async () => {
    setSyncingData(true);
    try {
      const [custRes, convRes, analyticsRes, activityRes] = await Promise.all([
        api.getCustomers(),
        api.getConversations(),
        api.getAnalytics(),
        api.getActivityLogs(),
      ]);
      setCustomers(custRes.customers || []);
      setConversations(convRes.conversations || []);
      setAnalytics(analyticsRes);
      setActivityLogs(activityRes.logs || []);
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Failed to load data from backend.');
    } finally {
      setSyncingData(false);
    }
  }, []);

  const handleSyncAndVerify = useCallback(async () => {
    await Promise.all([refreshHealth(), loadAllData()]);
  }, [refreshHealth, loadAllData]);

  useEffect(() => {
    document.title = 'RecallDesk AI — Intelligent Customer Support';
    let active = true;
    setLoading(true);
    Promise.all([refreshHealth(), loadAllData()]).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshHealth, loadAllData]);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      setSelectedCustomerId('CUST001');
      setActiveConversationId(null);
      await Promise.all([loadAllData(), refreshHealth()]);
    } finally {
      setResetting(false);
    }
  };

  const handleContinueConversation = (customerId, conversationId) => {
    setSelectedCustomerId(customerId);
    setActiveConversationId(conversationId);
    setActiveTab('chat');
  };

  const handleOpenCustomerFromSearch = (customerId) => {
    setSelectedCustomerId(customerId);
    setActiveConversationId(null);
    setActiveTab('chat');
  };

  return (
    <AppLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      customers={customers}
      activityLogs={activityLogs}
      health={health}
      backendOnline={!loadError && Boolean(health?.ok)}
      checkingHealth={checkingHealth}
      syncingData={syncingData}
      onSyncData={loadAllData}
      onRefreshHealth={refreshHealth}
      onResetDemo={handleResetDemo}
      onSelectCustomer={handleOpenCustomerFromSearch}
      resetting={resetting}
    >
      {loadError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <strong>Backend Connection Issue:</strong> {loadError}. Ensure the Express server is
          running on port 5000.
        </div>
      )}

      {activeTab === 'dashboard' && (
        <DashboardPage
          analytics={analytics}
          customers={customers}
          conversations={conversations}
          activityLogs={activityLogs}
          health={health}
          backendOnline={!loadError && Boolean(health?.ok)}
          loading={loading}
          error={loadError}
          onRetry={handleSyncAndVerify}
          onNavigate={setActiveTab}
          onContinueConversation={handleContinueConversation}
          onSelectCustomerForChat={handleOpenCustomerFromSearch}
        />
      )}

      {activeTab === 'chat' && (
        <ChatPage
          customers={customers}
          selectedCustomerId={selectedCustomerId}
          onSelectCustomerId={setSelectedCustomerId}
          activeConversationId={activeConversationId}
          onSelectConversationId={setActiveConversationId}
          onDataUpdated={async () => {
            await Promise.all([loadAllData(), refreshHealth()]);
          }}
        />
      )}

      {activeTab === 'customers' && (
        <CustomersPage
          customers={customers}
          conversations={conversations}
          onSelectCustomerForChat={handleOpenCustomerFromSearch}
          onNavigate={setActiveTab}
          onDataUpdated={loadAllData}
        />
      )}

      {activeTab === 'memory' && (
        <MemoryCenterPage
          customers={customers}
          onDataUpdated={async () => {
            await Promise.all([loadAllData(), refreshHealth()]);
          }}
        />
      )}

      {activeTab === 'history' && (
        <HistoryPage
          customers={customers}
          conversations={conversations}
          onContinueConversation={handleContinueConversation}
          onDataUpdated={loadAllData}
        />
      )}

      {activeTab === 'comparison' && (
        <ComparisonPage
          customers={customers}
          onDataUpdated={async () => {
            await Promise.all([loadAllData(), refreshHealth()]);
          }}
        />
      )}

      {activeTab === 'analytics' && <AnalyticsPage analytics={analytics} />}

      {activeTab === 'activity' && (
        <ActivityPage
          customers={customers}
          activityLogs={activityLogs}
          recentTraces={analytics?.recentTraces || []}
          health={health}
          onRefresh={loadAllData}
        />
      )}

      {activeTab === 'guide' && (
        <PlatformGuidePage
          onNavigate={setActiveTab}
          onStartSarahChat={() => handleOpenCustomerFromSearch('CUST001')}
        />
      )}
    </AppLayout>
  );
}
