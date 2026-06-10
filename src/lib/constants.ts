// ═══════════════════════════════════════════
// OKX DEX Contract Addresses (from docs)
// ═══════════════════════════════════════════

/** OKX DEX PMM Settlement contracts */
export const SETTLEMENT_CONTRACT: Record<string, string> = {
  ETH: "0x5035D128ef482276Aa3bCce4307ffF8961ba30F9",
  ARB: "0xcdC09a6B5211bb51F18A1Af7691B6725bB024434",
  Base: "0x4EFBd630205DD9B987c3BcbEe257600abC1e3C11",
  BSC: "0xdD30339C4b2f7bac319Ef4Fa5c6963cc9F470B2d",
} as const;

/** Uniswap Permit2 contracts (same address across all EVM chains) */
export const PERMIT2_CONTRACT: Record<string, string> = {
  ETH: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
  ARB: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
  Base: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
  BSC: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
} as const;

// ── Chain Constants ──

/** Chain ID mapping — chain name → chain index */
export const CHAIN_IDS: Record<string, string> = {
  ethereum: "1", eth: "1",
  solana: "501", sol: "501",
  base: "8453",
  bsc: "56", bnb: "56",
  arbitrum: "42161", arb: "42161",
  polygon: "137", matic: "137",
  xlayer: "196",
  avalanche: "43114", avax: "43114",
  optimism: "10", op: "10",
  fantom: "250", ftm: "250",
  cronos: "25", cro: "25",
  celo: "42220",
  gnosis: "100", xdai: "100",
  aurora: "1313161554",
  zksync: "324",
  polygon_zkevm: "1101",
  linea: "59144",
  mantle: "5000",
  scroll: "534352",
  sui: "784",
  ton: "607",
} as const;

// ── Solana Constants ──

/** SOL native mint address */
export const SOL_MINT = "11111111111111111111111111111111";
/** USDC on Solana */
export const SOL_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** SOL RPC URL */
export const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
/** Solana chain ID */
export const SOLANA_CHAIN_ID = "501";
/** Default compute units */
export const DEFAULT_COMPUTE_UNITS = 300_000;
/** Default priority fee (microLamports) */
export const DEFAULT_PRIORITY_FEE = 1_000;

// ── Fee Limits ──

/** Max referral fee percentage — Solana */
export const MAX_FEE_PERCENT_SOLANA = 10;
/** Max referral fee percentage — other chains */
export const MAX_FEE_PERCENT_DEFAULT = 3;
/** Max referral fee decimal places */
export const MAX_FEE_DECIMALS = 9;

// ── Intent Order Statuses ──

export const INTENT_ORDER_STATUS: Record<number, string> = {
  [-7]: "已过期",
  [-6]: "已失效",
  [-2]: "已取消",
  [-1]: "交易失败",
  0: "交易中",
  1: "已成交",
  3: "活跃中",
  5: "拍卖中",
} as const;

// ── Swap Mode ──

export type SwapMode = "exactIn" | "exactOut";
export type QuoteMode = "dex" | "intent" | "auto";

// ── Amount Utilities ──

/** Convert human-readable amount ("1.5") to base unit string ("1500000") using token decimals */
export function toBaseUnits(amount: string, decimals: number): string {
  const [integerPart, decimalPart = ""] = amount.split(".");
  const currentDecimals = decimalPart.length;
  let result = integerPart + decimalPart;
  if (currentDecimals < decimals) result += "0".repeat(decimals - currentDecimals);
  else if (currentDecimals > decimals) result = result.slice(0, result.length - (currentDecimals - decimals));
  return result.replace(/^0+/, "") || "0";
}

// ── Intent 结算合约地址 ──

/** Intent 正式环境结算合约 */
export const INTENT_SETTLEMENT_PROD: Record<string, string> = {
  ETH: "0x25ED72C3f671b626810A6dB597DCFD50F215A423",
  ARB: "0x25ED72C3f671b626810A6dB597DCFD50F215A423",
  Base: "0x25ED72C3f671b626810A6dB597DCFD50F215A423",
  BSC: "0x25ED72C3f671b626810A6dB597DCFD50F215A423",
  Xlayer: "0x25ED72C3f671b626810A6dB597DCFD50F215A423",
} as const;

/** Intent Beta 环境结算合约 */
export const INTENT_SETTLEMENT_BETA: Record<string, string> = {
  ETH: "0x1a34E1e604D8a55405172C0717B17F7631d5f265",
  ARB: "0x2889B9b5Bbb92ecF1bCf9E1D29EBb211b147b6E6",
  Base: "0xb18792Ba1dbd677EB300660304E9E71E372DA421",
  BSC: "0xF81805E9034f4F6B3D639517Cf4760D2e924Fc39",
  Xlayer: "0x17eE0a0c329FAB417CAF88Ec812B7579d4397477",
} as const;

/** Intent 正式环境代币授权合约 */
export const INTENT_APPROVE_PROD: Record<string, string> = {
  ETH: "0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f",
  ARB: "0x70cBb871E8f30Fc8Ce23609E9E0Ea87B6b222F58",
  Base: "0x57df6092665eb6058DE53939612413ff4B09114E",
  BSC: "0x2c34A2Fb1d0b4f55de51E1d0bDEfaDDce6b7cDD6",
  Xlayer: "0x8b773D83bc66Be128c60e07E17C8901f7a64F000",
} as const;

/** Intent Beta 环境代币授权合约 */
export const INTENT_APPROVE_BETA: Record<string, string> = {
  ETH: "0xfFb8322DEEeADF0d61589211493Fb2Dc668D3CC0",
  ARB: "0xF828bC75b2b63DAC9dD84642AcCe1bB88E842531",
  Base: "0x67FA2B5E7eF52B422434b512A5790C43766Ef6F3",
  BSC: "0x7d6a100553e1bb2F98f48986381C9e6FD9945Ac6",
  Xlayer: "0x1599CF99B177E844dD182809D7A8F55E39972987",
} as const;

// ── DEX Router 合约地址 (来自 OKX 文档, 可能随升级变更, 优先用 API 返回值) ──

export const DEX_ROUTER: Record<string, string> = {
  Ethereum: "0x28b1Dc1a5E3699A428BC51d234DFab7C9CB2a183",
  Solana: "proVF4pMXVaYqmy4NjniPh4pqKNfMmsihgd4wdkCX3u",
  SUI: "0x4f1f29379f9fff73adb850ecf15513179d9b6a924e8c1d553d25582629778923",
  Sonic: "0x79f7C6C6dc16Ed3154E85A8ef9c1Ef31CEFaEB19",
  Tron: "TAGVH5t42MuofaAfUauPPRe4Qw3i8Z3QHM",
  Ton: "EQAgvOlWk7C0Pz3YgSaX-MA7UDDhE9n6eQgQRwJahOBm4VKr",
  zkSync: "0x6f7c20464258c732577c87a9B467619e03e5C158",
  Optimism: "0xDd5E9B947c99Aa60bab00ca4631Dce63b49983E7",
  Polygon: "0xF6E1B4b201e220FC3741bd7a75675ffEA25c02AD",
  BSC: "0x62cceF0b4545166f721cAa9fEe13c1d3767E27dc",
  Avalanche: "0xa94Fcf9fc56a864f8DE51e6315aee5863AD63C91",
  Fantom: "0x25e7f77F33206d311A0130D4b5B881E5Db1181b1",
  Arbitrum: "0x7CF6b330b437E9fb432B1400DE17B03357Cf049A",
  Linea: "0x2E1Dee213BA8d7af0934C49a23187BabEACa8764",
  Base: "0xC8F6b8Ba0DC0f175B568B99440B0867F69A29265",
  Mantle: "0xcF76984119C7f6ae56fAfE680d39C08278b7eCF4",
  Scroll: "0x5e2F47bD7D4B357fCfd0Bb224Eb665773B1B9801",
  Blast: "0x6F91349e4161068c1cA6BAAce1570621bb00FDeb",
  XLayer: "0x722db4f285F8bD91ef7AF6DA397e83f7fA4E80a7",
  UniChain: "0x6733Eb2E75B1625F1Fe5f18aD2cB2BaBDA510d19",
  Monad: "0x7A7AD9aa93cd0A2D0255326E5Fb145CEc14997FF",
} as const;

/** DEX Router (exactOut) 地址 */
export const DEX_ROUTER_EXACT_OUT: Record<string, string> = {
  Ethereum: "0xa875Fb2204cE71679BE054d97f7fAFFeb6536D67",
  Base: "0x77449Ff075C0A385796Da0762BCB46fd5cc884c6",
  BSC: "0x5cb43Bae4f36E2f9f858232B4Dce0dbE27bb85e3",
  Arbitrum: "0x9736d9a45115E33411390EbD54e5A5C3A6E25aA6",
} as const;

/** ERC-20 代币授权合约地址 (Solana/TON 不需要授权) */
export const APPROVE_CONTRACT: Record<string, string> = {
  Ethereum: "0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f",
  Tron: "THRAE2VhGNAcvPKtT96AqyXtSQwhiU1XL8",
  Sonic: "0xd321ab5589d3e8fa5df985ccfef625022e2dd910",
  zkSync: "0xc67879F4065d3B9fe1C09EE990B891Aa8E3a4c2f",
  Optimism: "0x68D6B739D2020067D1e2F713b999dA97E4d54812",
  Polygon: "0x3B86917369B83a6892f553609F3c2F439C184e31",
  BSC: "0x2c34A2Fb1d0b4f55de51E1d0bDEfaDDce6b7cDD6",
  Avalanche: "0x40aA958dd87FC8305b97f2BA922CDdCa374bcD7f",
  Fantom: "0x70cBb871E8f30Fc8Ce23609E9E0Ea87B6b222F58",
  Arbitrum: "0x70cBb871E8f30Fc8Ce23609E9E0Ea87B6b222F58",
  Linea: "0x57df6092665eb6058DE53939612413ff4B09114E",
  Base: "0x57df6092665eb6058DE53939612413ff4B09114E",
  Mantle: "0x57df6092665eb6058DE53939612413ff4B09114E",
  Scroll: "0x57df6092665eb6058DE53939612413ff4B09114E",
  Blast: "0x5fD2Dc91FF1dE7FF4AEB1CACeF8E9911bAAECa68",
  XLayer: "0x8b773D83bc66Be128c60e07E17C8901f7a64F000",
  UniChain: "0x2e28281Cf3D58f475cebE27bec4B8a23dFC7782c",
  Monad: "0xf534A8a1CAD0543Cd6438f7534CA3486c01998d4",
} as const;

// ── 原生代币地址 ──

export const NATIVE_TOKEN_ADDRESS: Record<string, string> = {
  evm: "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
  solana: "11111111111111111111111111111111",
  sui: "0x2::sui::SUI",
  tron: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb",
  ton: "EQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM9c",
} as const;

// ── 错误码 ──

export const SWAP_ERROR_CODES: Record<string, string> = {
  "50011": "请求频率过快",
  "50014": "必填参数不能为空",
  "50026": "系统错误，请稍后重试",
  "50103": "OK_ACCESS_KEY 不能为空",
  "50104": "OK_ACCESS_PASSPHRASE 不能为空",
  "50105": "OK_ACCESS_PASSPHRASE 错误",
  "50106": "OK_ACCESS_SIGN 不能为空",
  "50107": "OK_ACCESS_TIMESTAMP 不能为空",
  "50111": "无效的 OK_ACCESS_KEY",
  "50112": "无效的 OK_ACCESS_TIMESTAMP",
  "50113": "无效的签名",
  "51000": "参数错误",
  "80000": "重复提交",
  "82000": "流动性不足",
  "82003": "toToken 分佣地址有误",
  "80001": "callData 超出最大限制",
  "80002": "请求的代币 Object 数量达到上限",
  "80003": "请求的主网代币 Object 数量达到上限",
  "82102": "小于最小跨链数",
  "82103": "超出最大跨链数",
  "82104": "不支持该币种",
  "82105": "不支持该链",
  "82112": "价差超过保护阈值",
  "82116": "callData 超出最大限制",
  "82130": "该链不需要授权交易",
  "82004": "Four.meme 协议不支持分佣",
  "82005": "Aspecta 协议不支持分佣",
} as const;

/** 交易上链 API 错误码 */
export const ONCHAIN_ERROR_CODES: Record<string, string> = {
  "50001": "服务暂时不可用，请稍后重试",
  "81001": "参数错误",
  "81108": "钱包类型不匹配",
  "81104": "该链不支持",
  "81152": "币种不存在",
  "81451": "节点返回失败",
} as const;
