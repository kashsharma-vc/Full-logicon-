import { useState, useEffect } from "react";
import { TopNavigation } from "@/components/layout/TopNavigation";
import { KPICards } from "@/components/layout/KPICards";
import { DailyTrackingTab } from "@/components/tabs/DailyTrackingTab";
import { LiveTrackingMap } from "@/components/tracking/LiveTrackingMap";
import { MasterDataProvider } from "@/contexts/MasterDataContext";

const Index = () => {
  const [activeTab, setActiveTab] = useState("tracking");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  const handleThemeToggle = () => {
    setIsDark(!isDark);
  };

  return (
    <MasterDataProvider>
      <div className="min-h-screen">
        <TopNavigation
          activeTab={activeTab}
          onTabChange={setActiveTab}
          isDark={isDark}
          onThemeToggle={handleThemeToggle}
        />

        <main className="pt-24 px-4 pb-24">
          <div className="max-w-[1600px] mx-auto space-y-8">
            <KPICards />

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
              {/* Left Column: Daily Tracking Logs Section (Takes up 7 columns out of 12) */}
              <div className="xl:col-span-7 space-y-6">
                <div>
                  <h2 className="text-2xl font-bold font-display">Daily Operations Log</h2>
                  <p className="text-muted-foreground text-sm">Review check-in/out records, attendance logs, and geofence breach reports.</p>
                </div>
                <DailyTrackingTab />
              </div>

              {/* Right Column: Live Tracking Map Section (Takes up 5 columns out of 12) */}
              <div className="xl:col-span-5 space-y-6">
                <div>
                  <h2 className="text-2xl font-bold font-display">Live Tracking & Route History</h2>
                  <p className="text-muted-foreground text-sm">Monitor field operations, calculate distances, and automate travel reimbursements.</p>
                </div>
                <div className="sticky top-24">
                  <LiveTrackingMap />
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </MasterDataProvider>
  );
};

export default Index;