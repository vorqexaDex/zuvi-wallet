import { useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { OrderlyAppProvider } from "@orderly.network/react-app";
import { TradingPage } from "@orderly.network/trading";
import { OverviewModule, PositionsModule, OrdersModule } from "@orderly.network/portfolio";
import { MarketsHomePage } from "@orderly.network/markets";
import { OrderlyWallet, TRADE_CHAINS } from "./OrderlyWallet";
import "./trade.css";

const chains = TRADE_CHAINS.map((id) => ({ id }));

export default function TradePage() {
  const { tab, symbol: fromUrl } = useParams();
  const navigate = useNavigate();
  const [symbol, setSymbol] = useState(fromUrl ?? "PERP_BTC_USDC");
  const open = (next: { symbol: string }) => { setSymbol(next.symbol); navigate(`/trade/perp/${next.symbol}`); };

  return (
    <div className="trade">
      <nav className="trade-tabs" aria-label="Trading">
        <NavLink to={`/trade/perp/${symbol}`}>Trade</NavLink>
        <NavLink to="/trade/portfolio">Portfolio</NavLink>
        <NavLink to="/trade/markets">Markets</NavLink>
      </nav>
      <OrderlyWallet>
        {/* brokerId is the registered Orderly ID that receives fees. */}
        <OrderlyAppProvider brokerId="vorqexa" brokerName="Zuvi" networkId="mainnet"
          chainFilter={{ mainnet: chains }} appIcons={{ main: { img: "/brand/zuvi-favicon.svg" } }}>
          {tab === "portfolio" ? <><OverviewModule.OverviewPage /><PositionsModule.PositionsPage /><OrdersModule.OrdersPage /></>
            : tab === "markets" ? <MarketsHomePage onSymbolChange={open} />
            : <TradingPage symbol={symbol} onSymbolChange={open} tradingViewConfig={{ scriptSRC: "/tradingview/charting_library/charting_library.js", library_path: "/tradingview/charting_library/", customCssUrl: "/tradingview/chart.css" }} />}
        </OrderlyAppProvider>
      </OrderlyWallet>
    </div>
  );
}
