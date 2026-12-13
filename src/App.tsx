import { useProjectStore } from './store/useProjectStore';
import { WelcomePage } from './features/welcome/WelcomePage';
import { TopBar } from './features/workspace/TopBar';
import { Sidebar } from './features/workspace/Sidebar';
import { EntryList } from './features/workspace/EntryList';
import { EntryInspector } from './features/workspace/EntryInspector';
import { DashboardView } from './features/dashboard/DashboardView';

export function App() {
  const { project, activeView, lastError, clearError } = useProjectStore();

  if (!project) {
    return <WelcomePage />;
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-white text-gray-900">
      <TopBar />

      {lastError && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 flex items-center justify-between text-xs text-red-700">
          <span>{lastError}</span>
          <button
            type="button"
            onClick={clearError}
            className="px-2 py-0.5 rounded border border-red-300 bg-white hover:bg-red-50 cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex">
        <Sidebar />
        {activeView === 'dashboard' ? (
          <DashboardView />
        ) : (
          <>
            <EntryList />
            <EntryInspector />
          </>
        )}
      </div>
    </div>
  );
}

export default App;
