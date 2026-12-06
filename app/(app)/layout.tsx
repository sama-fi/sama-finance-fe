import { MatchProvider } from "@/modules/match/components/match-provider";
import { AssetsProvider } from "@/modules/assets/components/assets-provider";
import { PortfolioProvider } from "@/modules/portfolio/components/portfolio-provider";
import { AppShell } from "@/components/shell/app-shell";

/** Every product screen sits inside the sidebar + top bar frame, with the wallet's portfolio and the running order shared. */
export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return (
    <AssetsProvider>
      <PortfolioProvider>
        <MatchProvider>
          <AppShell>{children}</AppShell>
        </MatchProvider>
      </PortfolioProvider>
    </AssetsProvider>
  );
}
