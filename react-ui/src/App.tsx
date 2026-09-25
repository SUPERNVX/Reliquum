import { useEffect } from 'react';
import { useStore } from './hooks/useStore';
import SVGSprite from './components/icons/SVGSprite';
import { StatusBar } from './components/layout/StatusBar';
import { AppBar } from './components/layout/AppBar';
import { TabBar } from './components/layout/TabBar';
import { HomeView } from './pages/HomeView';
import { InsightsView } from './pages/InsightsView';
import { ActivityView } from './pages/ActivityView';
import { ProfileView } from './pages/ProfileView';
import { OnboardingView } from './pages/OnboardingView';
import { BottomSheet } from './components/ui/BottomSheet';
import { TransactionDetail } from './components/ui/TransactionDetail';
import { ExportModal } from './components/ui/ExportModal';
import { ImportModal } from './components/ui/ImportModal';
import { Modal } from './components/ui/Modal';
import { Toast } from './components/ui/Toast';
import { PermissionBanner } from './components/ui/PermissionBanner';

export default function App() {
  const { state, actions } = useStore();

  // ── Bridge init + notification permission auto-refresh ────

  // Load real data from Android backend on mount
  useEffect(() => {
    if (state.bridgeAvailable) {
      actions.loadFromBridge();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh notification permission + data when user returns from Settings
  // (visibilitychange fires when user switches back to the app)
  useEffect(() => {
    if (!state.bridgeAvailable) return;
    const handler = () => {
      if (document.visibilityState === 'visible') {
        actions.refreshNotificationPermission();
        actions.loadFromBridge();
      }
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, [state.bridgeAvailable, actions]);

  // Push: Android calls window.__reliquumOnNewTransaction() when a
  // PaymentNotificationListener saves a new transaction to Room DB.
  useEffect(() => {
    if (!state.bridgeAvailable) return;
    window.__reliquumOnNewTransaction = () => {
      actions.loadFromBridge();
    };
    return () => {
      delete window.__reliquumOnNewTransaction;
    };
  }, [state.bridgeAvailable, actions]);

  // Periodic refresh every 5 seconds when permission is not granted
  // (auto-detects when user enables it in Settings without leaving the app)
  useEffect(() => {
    if (!state.bridgeAvailable || state.notificationGranted) return;
    const interval = setInterval(() => {
      actions.refreshNotificationPermission();
    }, 5000);
    return () => clearInterval(interval);
  }, [state.bridgeAvailable, state.notificationGranted, actions]);

  if (!state.userProfile) {
    return (
      <>
        <SVGSprite />
        <div className="glow glow-a" />
        <div className="glow glow-b" />
        <div className="stage">
          <div className="phone">
            <span className="side side-l1" />
            <span className="side side-l2" />
            <span className="side side-r" />
            <div className="screen">
              <div className="island" />
              <StatusBar />
              <OnboardingView state={state} actions={actions} />
            </div>
          </div>
        </div>
      </>
    );
  }

  const viewMap = {
    home: <HomeView state={state} actions={actions} />,
    insights: <InsightsView state={state} />,
    activity: <ActivityView state={state} actions={actions} />,
    profile: <ProfileView state={state} actions={actions} />,
  };

  return (
    <>
      <SVGSprite />
      <div className="glow glow-a" />
      <div className="glow glow-b" />
      <div className="stage">
        <div className="phone">
          <span className="side side-l1" />
          <span className="side side-l2" />
          <span className="side side-r" />
          <div className="screen">
            <div className="island" />
            <StatusBar />
            <AppBar userName={state.userProfile.name} onBell={actions.toast} onAvatar={() => actions.setView('profile')} hasNotif={state.notif} />
            {/* Notification permission banner — sits below AppBar in natural flow */}
            <PermissionBanner
              bridgeAvailable={state.bridgeAvailable}
              notificationGranted={state.notificationGranted}
              onOpenSettings={actions.openNotificationSettings}
              onDismiss={() => {}}
            />
            <main className="views">
              <section className={`view${state.view === 'home' ? ' is-active' : ''}`} data-view="home">
                {viewMap.home}
              </section>
              <section className={`view${state.view === 'insights' ? ' is-active' : ''}`} data-view="insights">
                {viewMap.insights}
              </section>
              <section className={`view${state.view === 'activity' ? ' is-active' : ''}`} data-view="activity">
                {viewMap.activity}
              </section>
              <section className={`view${state.view === 'profile' ? ' is-active' : ''}`} data-view="profile">
                {viewMap.profile}
              </section>
            </main>
            <TabBar active={state.view} onTab={actions.setView} onFab={actions.openSheet} />
            <BottomSheet
              open={state.sheetOpen}
              type={state.type}
              amtStr={state.amtStr}
              chip={state.chip}
              currency={state.currency}
              userCats={state.userCats}
              onClose={actions.closeSheet}
              onTypeChange={actions.setType}
              onAmtChange={actions.setAmtStr}
              onChipChange={actions.setChip}
              onConfirm={actions.addTx}
            />
            <TransactionDetail
              tx={state.detailTx}
              userCats={state.userCats}
              currency={state.currency}
              onClose={actions.closeDetail}
              onRemove={actions.removeTx}
              // "Revert" is a confirmed hard delete (product decision) — same as onRemove
              onReverse={actions.removeTx}
              onUpdateTxCat={actions.updateTxCat}
              onAddCat={actions.addCat}
              onUpdateCat={actions.updateCat}
              onRemoveCat={actions.removeCat}
              onUpdateTx={actions.updateTx}
            />
            <ExportModal state={state} actions={actions} />
            <ImportModal state={state} actions={actions} />
            <Modal
              open={state.resetOpen}
              onClose={actions.closeReset}
              title="Reset all data?"
              message="This will permanently erase all transactions, balance, and settings. The app will restart as if freshly installed."
            >
              <div className="confirm-btns">
                <button className="confirm-cancel" onClick={actions.closeReset}>Cancel</button>
                <button className="confirm-danger" onClick={() => { actions.closeReset(); actions.resetAllData(); }}>Reset</button>
              </div>
            </Modal>
            <Toast message={state.toastMsg} />
          </div>
        </div>
      </div>
    </>
  );
}
