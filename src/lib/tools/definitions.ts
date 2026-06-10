import type { Tool } from "@anthropic-ai/sdk/resources/messages";
import { CEX_TOOL_DEFS } from "./cex";
import { ONCHAIN_FULL_DEFS } from "./onchain-full";

const ONCHAIN_BASE: Tool[] = [
  {
    name: "token_price",
    description: "获取代币当前价格。用户问'ETH多少钱'、'BTC价格'时调用。",
    input_schema: {
      type: "object",
      properties: {
        address: { type: "string", description: "代币合约地址" },
        chain: { type: "string", description: "链名: ethereum, solana, bsc, xlayer, base, arbitrum, polygon" },
      },
      required: ["address"],
    },
  },
  {
    name: "token_search",
    description: "按名称或符号搜索代币。用户问'找一下XX代币'时调用。",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "搜索关键词（代币名称或符号）" },
        chains: { type: "string", description: "链 ID，逗号分隔，如 '1,501'" },
      },
      required: ["query"],
    },
  },
  {
    name: "token_hot",
    description: "获取热门代币排行。用户问'最近什么币火'、'热门代币'时调用。",
    input_schema: { type: "object", properties: { chain: { type: "string" }, limit: { type: "number" } } },
  },
  {
    name: "token_kline",
    description: "获取代币 K线/价格走势数据。用户问'ETH走势'、'BTC K线图'时调用。",
    input_schema: {
      type: "object",
      properties: {
        address: { type: "string", description: "代币合约地址" },
        bar: { type: "string", description: "K线周期: 1s,1m,5m,15m,30m,1H,4H,1D,1W（注意H/D/W必须大写）" },
        limit: { type: "number", description: "K线数量" },
        chain: { type: "string", description: "链名" },
      },
      required: ["address"],
    },
  },
  {
    name: "token_info",
    description: "获取代币详细信息：市值、流动性、24h成交量、持有人数等。用户问'这个币怎么样'时调用。",
    input_schema: {
      type: "object",
      properties: { address: { type: "string" }, chain: { type: "string" } },
      required: ["address"],
    },
  },
  {
    name: "swap_quote",
    description: "获取代币兑换报价。用户说'换100 USDC到ETH'时调用此工具获取报价，不要直接执行。",
    input_schema: {
      type: "object",
      properties: {
        from: { type: "string", description: "卖出代币合约地址" },
        to: { type: "string", description: "买入代币合约地址" },
        readableAmount: { type: "string", description: "卖出金额" },
        chain: { type: "string", description: "链名" },
      },
      required: ["from", "to", "readableAmount", "chain"],
    },
  },
  {
    name: "swap_execute",
    description: "执行代币兑换。必须在用户明确确认报价后才调用。",
    input_schema: {
      type: "object",
      properties: {
        from: { type: "string" }, to: { type: "string" }, readableAmount: { type: "string" },
        chain: { type: "string" }, wallet: { type: "string" }, slippage: { type: "string" },
      },
      required: ["from", "to", "readableAmount", "chain", "wallet"],
    },
  },
  {
    name: "swap_simulate",
    description: "模拟兑换交易（不实际执行）。返回报价、模拟结果、预估Gas。在执行真实交易前调用以验证可行性。",
    input_schema: {
      type: "object",
      properties: {
        from: { type: "string", description: "卖出代币合约地址" },
        to: { type: "string", description: "买入代币合约地址" },
        amount: { type: "string", description: "卖出金额（原始单位）" },
        chain: { type: "string", description: "链名，如 solana" },
        slippage: { type: "string", description: "滑点百分比，默认0.5" },
        userWalletAddress: { type: "string", description: "用户钱包地址" },
      },
      required: ["from", "to", "amount", "chain"],
    },
  },
  {
    name: "swap_instruction",
    description: "使用兑换指令接口构建并执行交易。相比swap_execute，允许自定义交易签名流程、添加自定义指令、使用查找表优化交易大小。需要更多控制时使用。",
    input_schema: {
      type: "object",
      properties: {
        from: { type: "string", description: "卖出代币合约地址" },
        to: { type: "string", description: "买入代币合约地址" },
        amount: { type: "string", description: "卖出金额（原始单位）" },
        chain: { type: "string", description: "链名，如 solana" },
        slippage: { type: "string", description: "滑点百分比，默认0.5" },
        userWalletAddress: { type: "string", description: "用户钱包地址" },
        feePercent: { type: "string", description: "分佣百分比，默认0" },
        pathNum: { type: "string", description: "最大路由数，默认3" },
      },
      required: ["from", "to", "amount", "chain"],
    },
  },
  {
    name: "wallet_status",
    description: "检查钱包登录状态。用户问'我的钱包连上了吗'时调用。",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "wallet_balance",
    description: "查询钱包余额。用户问'我有多少钱'、'我的持仓'时调用。",
    input_schema: { type: "object", properties: { chain: { type: "string" } } },
  },
  {
    name: "wallet_send",
    description: "发送代币。用户说'转0.1 ETH给0x...'时调用。必须先展示确认信息。",
    input_schema: {
      type: "object",
      properties: { chain: { type: "string" }, recipient: { type: "string" }, readableAmount: { type: "string" }, contractToken: { type: "string" } },
      required: ["chain", "recipient", "readableAmount"],
    },
  },
  {
    name: "wallet_login",
    description: "发送钱包登录验证邮件。用户说'登录钱包'、'连接钱包'时调用。",
    input_schema: {
      type: "object",
      properties: { email: { type: "string", description: "用户邮箱" }, locale: { type: "string" } },
      required: ["email"],
    },
  },
  {
    name: "wallet_verify",
    description: "验证钱包登录 OTP 验证码。",
    input_schema: { type: "object", properties: { code: { type: "string" } }, required: ["code"] },
  },
];

export const ALL_TOOLS: Tool[] = [...CEX_TOOL_DEFS, ...ONCHAIN_BASE, ...ONCHAIN_FULL_DEFS];

export const MVP_TOOLS: Tool[] = ALL_TOOLS;
