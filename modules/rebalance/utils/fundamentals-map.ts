/**
 * Token symbol -> the listed company behind it and its SEC CIK. Only US filers that file 10-Ks are listed; funds and
 * commodity tokens (SPYX, QQQX, GLDX) and foreign filers have no company statements and are left out on purpose.
 * Checked against SEC with `node modules/rebalance/backtest/verify-cik.mjs`.
 */
export const FUNDAMENTALS_MAP: Record<string, { ticker: string; cik: number }> = {
  NVDAX: { ticker: "NVDA", cik: 1045810 },
  TSLAX: { ticker: "TSLA", cik: 1318605 },
  AAPLX: { ticker: "AAPL", cik: 320193 },
  MSFTX: { ticker: "MSFT", cik: 789019 },
  GOOGLX: { ticker: "GOOGL", cik: 1652044 },
  AMZNX: { ticker: "AMZN", cik: 1018724 },
  METAX: { ticker: "META", cik: 1326801 },
  NFLXX: { ticker: "NFLX", cik: 1065280 },
  AMDX: { ticker: "AMD", cik: 2488 },
  AVGOX: { ticker: "AVGO", cik: 1730168 },
  PLTRX: { ticker: "PLTR", cik: 1321655 },
  ORCLX: { ticker: "ORCL", cik: 1341439 },
  JPMX: { ticker: "JPM", cik: 19617 },
  KOX: { ticker: "KO", cik: 21344 },
  LLYX: { ticker: "LLY", cik: 59478 },
  COINX: { ticker: "COIN", cik: 1679788 },
  MSTRX: { ticker: "MSTR", cik: 1050446 },
  INTCX: { ticker: "INTC", cik: 50863 },
  WMTX: { ticker: "WMT", cik: 104169 },
};
