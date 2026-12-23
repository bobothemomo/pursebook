import { dateLocale, percent, tt } from '../i18n/text';
import { Coin } from './CategoryIcon';
import React,{ useState,useMemo } from 'react';
import { InvestmentAsset, Transaction, InvestmentCategory } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { calculateInvestmentStats, calculateLiquidCashBalance } from '../utils/storage';
import { useBackHandler } from '../utils/backButton';
import { TrendingUp, DollarSign, Coins, PieChart as ChartIcon, Wallet, Sparkles, X, Check, Briefcase, AlertCircle, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface InvestmentsViewProps {
  assets: InvestmentAsset[];
  transactions: Transaction[];
  initialCashBalance?: number;
  onAddAsset: (asset: Omit<InvestmentAsset, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateAsset: (asset: InvestmentAsset) => void;
  onDeleteAsset: (id: string) => void;
  onAddTransaction: (transaction: Omit<Transaction, 'id' | 'createdAt'>) => void;
  onUpdateTransaction: (transaction: Transaction) => void;
}

const CATEGORY_LABELS: Record<InvestmentCategory, { label: string; icon: any; color: string }> = {
  gold: { label: 'Gold & Metals', icon: Coins, color: '#f59e0b' },
  forex: { label: 'Forex & Cash', icon: DollarSign, color: '#10b981' },
  stock: { label: 'Stocks & Equities', icon: TrendingUp, color: '#3b82f6' },
  fund: { label: 'Mutual Funds', icon: ChartIcon, color: '#8b5cf6' },
  crypto: { label: 'Crypto', icon: Sparkles, color: '#ec4899' },
  deposit: { label: 'Time Deposit', icon: Briefcase, color: '#06b6d4' },
  other: { label: 'Other Assets', icon: Wallet, color: '#64748b' },
};

export const InvestmentsView: React.FC<InvestmentsViewProps> = ({
  assets,
  transactions,
  initialCashBalance = 0,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
  onAddTransaction,
}) => {
  const { t: i18n, formatCurrency, currency } = useI18n();

  const getCategoryLabel = (category: InvestmentCategory): string => {
    switch (category) {
      case 'gold': return i18n.assetGold;
      case 'forex': return i18n.assetForex;
      case 'stock': return i18n.assetStock;
      case 'fund': return i18n.assetFund;
      case 'crypto': return i18n.assetCrypto;
      case 'deposit': return i18n.assetDeposit;
      default: return i18n.assetOther;
    }
  };

  // Active Modals
  const [showDepositModal, setShowDepositModal] = useState<boolean>(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState<boolean>(false);
  const [showValuationModal, setShowValuationModal] = useState<boolean>(false);
  const [showNewAssetModal, setShowNewAssetModal] = useState<boolean>(false);
  const [assetToDelete, setAssetToDelete] = useState<InvestmentAsset | null>(null);

  useBackHandler(() => {
    if (assetToDelete) {
      setAssetToDelete(null);
      return;
    }
    if (showDepositModal) {
      setShowDepositModal(false);
      return;
    }
    if (showWithdrawModal) {
      setShowWithdrawModal(false);
      return;
    }
    if (showValuationModal) {
      setShowValuationModal(false);
      return;
    }
    if (showNewAssetModal) {
      setShowNewAssetModal(false);
      return;
    }
  }, Boolean(assetToDelete || showDepositModal || showWithdrawModal || showValuationModal || showNewAssetModal), 15);

  // Deposit Form State
  const [depositAssetId, setDepositAssetId] = useState<string>('');
  const [depositAmountStr, setDepositAmountStr] = useState<string>('');
  const [depositNote, setDepositNote] = useState<string>('');

  // Withdraw Form State
  const [withdrawAssetId, setWithdrawAssetId] = useState<string>('');
  const [withdrawAmountStr, setWithdrawAmountStr] = useState<string>(''); // Cash received
  const [withdrawCostBasisStr, setWithdrawCostBasisStr] = useState<string>(''); // Cost basis (principal)
  const [withdrawNote, setWithdrawNote] = useState<string>('');

  // Valuation Form State
  const [valuationAssetId, setValuationAssetId] = useState<string>('');
  const [valuationAmountStr, setValuationAmountStr] = useState<string>('');

  // New Asset Form State
  const [newAssetName, setNewAssetName] = useState<string>('');
  const [newAssetCategory, setNewAssetCategory] = useState<InvestmentCategory>('gold');
  const [newAssetColor, setNewAssetColor] = useState<string>('#f59e0b');

  // Stats Calculations
  const stats = useMemo(() => calculateInvestmentStats(assets, transactions), [assets, transactions]);
  const availableCash = useMemo(() => calculateLiquidCashBalance(transactions, initialCashBalance), [transactions, initialCashBalance]);

  // Recent withdrawals with profit / loss
  const recentWithdrawals = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'investment_withdraw')
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [transactions]);

  // --- Handlers ---

  // 1. Deposit (cash to investment)
  const handleOpenDeposit = (asset?: InvestmentAsset) => {
    const targetAsset = asset || assets[0];
    setDepositAssetId(targetAsset?.id || '');
    setDepositAmountStr('');
    setDepositNote('');
    setShowDepositModal(true);
  };

  const handleConfirmDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(depositAmountStr);
    const asset = assets.find((a) => a.id === depositAssetId);
    if (!asset || !amount || amount <= 0) return;

    // Update asset principal and current value
    const updatedAsset: InvestmentAsset = {
      ...asset,
      investedAmount: (Number(asset.investedAmount) || 0) + amount,
      currentValue: (Number(asset.currentValue) || 0) + amount,
      updatedAt: new Date().toISOString(),
    };
    onUpdateAsset(updatedAsset);

    // Record transaction
    onAddTransaction({
      type: 'investment_deposit',
      amount,
      categoryId: 'cat-investment',
      sourceType: 'cash_bank',
      investmentAssetId: asset.id,
      date: new Date().toISOString(),
      note: depositNote.trim() || `${asset.name} (${i18n.investCash})`,
    });

    setShowDepositModal(false);
  };

  // 2. Withdraw (investment to cash, realizes the gain or loss)
  const handleOpenWithdraw = (asset?: InvestmentAsset) => {
    const targetAsset = asset || assets[0];
    setWithdrawAssetId(targetAsset?.id || '');
    setWithdrawAmountStr('');
    setWithdrawCostBasisStr('');
    setWithdrawNote('');
    setShowWithdrawModal(true);
  };

  // Auto-calculate suggested cost basis when withdraw amount changes
  const handleWithdrawAmountChange = (val: string) => {
    setWithdrawAmountStr(val);
    const amount = parseFloat(val);
    const asset = assets.find((a) => a.id === withdrawAssetId);
    if (asset && amount > 0 && asset.currentValue > 0) {
      // Proportional cost basis
      const ratio = Math.min(1, amount / asset.currentValue);
      const estimatedCost = Math.round(asset.investedAmount * ratio);
      setWithdrawCostBasisStr(String(estimatedCost));
    }
  };

  const handleConfirmWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    const cashReceived = parseFloat(withdrawAmountStr);
    const costBasis = parseFloat(withdrawCostBasisStr) || cashReceived;
    const asset = assets.find((a) => a.id === withdrawAssetId);
    if (!asset || !cashReceived || cashReceived <= 0) return;

    const profitOrLoss = cashReceived - costBasis;

    // Update asset
    const updatedAsset: InvestmentAsset = {
      ...asset,
      investedAmount: Math.max(0, (Number(asset.investedAmount) || 0) - costBasis),
      currentValue: Math.max(0, (Number(asset.currentValue) || 0) - cashReceived),
      updatedAt: new Date().toISOString(),
    };
    onUpdateAsset(updatedAsset);

    // Record transaction (Cash enters cash_bank with profit/loss tracked)
    onAddTransaction({
      type: 'investment_withdraw',
      amount: cashReceived,
      categoryId: 'cat-investment',
      sourceType: 'cash_bank',
      investmentAssetId: asset.id,
      profitOrLoss,
      date: new Date().toISOString(),
      note: withdrawNote.trim() || `${asset.name} (${i18n.withdrawCashTitle})`,
    });

    setShowWithdrawModal(false);
  };

  // 3. Update Valuation
  const handleOpenValuation = (asset: InvestmentAsset) => {
    setValuationAssetId(asset.id);
    setValuationAmountStr(String(asset.currentValue || ''));
    setShowValuationModal(true);
  };

  const handleConfirmValuation = (e: React.FormEvent) => {
    e.preventDefault();
    const newValuation = parseFloat(valuationAmountStr);
    const asset = assets.find((a) => a.id === valuationAssetId);
    if (!asset || isNaN(newValuation) || newValuation < 0) return;

    const updatedAsset: InvestmentAsset = {
      ...asset,
      currentValue: newValuation,
      updatedAt: new Date().toISOString(),
    };
    onUpdateAsset(updatedAsset);
    setShowValuationModal(false);
  };

  // 4. Create New Asset
  const handleConfirmNewAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssetName.trim()) return;

    onAddAsset({
      name: newAssetName.trim(),
      category: newAssetCategory,
      investedAmount: 0,
      currentValue: 0,
      color: newAssetColor,
      icon: CATEGORY_LABELS[newAssetCategory]?.icon?.name || 'Coins',
      notes: '',
    });

    setNewAssetName('');
    setShowNewAssetModal(false);
  };

  // 5. Delete Asset Handler
  const handleConfirmDeleteAsset = () => {
    if (!assetToDelete) return;
    onDeleteAsset(assetToDelete.id);
    setAssetToDelete(null);
  };

  const gain = (value: number, rate: number) =>
    `${value >= 0 ? '+' : ''}${formatCurrency(value)} (${value >= 0 ? '+' : ''}${percent(rate.toFixed(1))})`;
  const tone = (value: number) => (value > 0 ? 'text-emerald-600 dark:text-emerald-400' : value < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-gray-500 dark:text-slate-400');

  return (
    <div className="space-y-4">
      <section className="px-1">
        <p className="text-[15px] text-gray-500 dark:text-slate-400">{i18n.portfolioValue}</p>
        <p className="figure text-[44px] leading-tight font-semibold">{formatCurrency(stats.totalCurrentValue)}</p>
        <p className="text-[15px]">
          <span className={`figure font-semibold ${tone(stats.totalProfitLoss)}`}>{gain(stats.totalProfitLoss, stats.returnPercentage)}</span>{' '}
          {tt('on {amount} invested', { amount: formatCurrency(stats.totalInvested) })}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => handleOpenDeposit()} className="h-13 rounded-2xl bg-blue-600 text-white text-base font-semibold cursor-pointer active:opacity-90">
          {i18n.invBuy}
        </button>
        <button type="button" onClick={() => handleOpenWithdraw()} className="h-13 rounded-2xl bg-white dark:bg-slate-850 text-base font-semibold cursor-pointer active:opacity-80">
          {i18n.invSell}
        </button>
      </div>

      <section className="bg-white dark:bg-slate-850 rounded-3xl px-4 pt-2 pb-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{tt('What you own')}</h2>
          <button type="button" onClick={() => setShowNewAssetModal(true)} className="min-h-11 pl-4 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
            {i18n.newAsset}
          </button>
        </div>
        {assets.length === 0 && <p className="py-3 text-[15px] text-gray-500 dark:text-slate-400">{i18n.noAssetsDesc}</p>}
        {[...assets]
          .sort((a, b) => b.currentValue - a.currentValue)
          .map((asset) => {
            const diff = asset.currentValue - asset.investedAmount;
            return (
              <div key={asset.id} className="flex items-center gap-1">
                <button type="button" onClick={() => handleOpenValuation(asset)} className="flex-1 min-w-0 flex items-center gap-3 py-2.5 text-left cursor-pointer active:opacity-70">
                  <Coin icon={asset.icon} color={asset.color} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold truncate">{asset.name}</span>
                    <span className="block text-[13px] text-gray-500 dark:text-slate-400 truncate">{getCategoryLabel(asset.category)}</span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="figure block text-base font-semibold leading-snug">{formatCurrency(asset.currentValue)}</span>
                    {asset.investedAmount > 0 && (
                      <span className={`figure block text-[13px] ${tone(diff)}`}>{gain(diff, (diff / asset.investedAmount) * 100)}</span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setAssetToDelete(asset)}
                  aria-label={i18n.deleteAssetTitle}
                  className="w-10 h-11 -mr-2 flex items-center justify-center text-gray-400 dark:text-slate-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        {assets.length > 0 && <p className="pt-1 pb-2 text-[13px] text-gray-500 dark:text-slate-400">{tt('Tap an asset to enter its value today.')}</p>}
      </section>

      {recentWithdrawals.length > 0 && (
        <section className="bg-white dark:bg-slate-850 rounded-3xl px-4 pt-4 pb-2">
          <h2 className="text-lg font-semibold">{tt('Sold')}</h2>
          {recentWithdrawals.map((t) => {
            const result = Number(t.profitOrLoss) || 0;
            return (
              <div key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold truncate">{t.note || i18n.investmentWithdrawal}</span>
                  <span className="block text-[13px] text-gray-500 dark:text-slate-400">
                    {new Date(t.date).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' })}, {formatCurrency(t.amount)}
                  </span>
                </span>
                <span className={`figure text-base font-semibold shrink-0 ${tone(result)}`}>{result >= 0 ? '+' : ''}{formatCurrency(result)}</span>
              </div>
            );
          })}
        </section>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: DEPOSIT CASH INTO INVESTMENT                                    */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {showDepositModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{i18n.investCash}</h3>
                    <p className="text-[13px] text-gray-500">{i18n.transferFromCashDesc}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDepositModal(false)}
                  className="w-7 h-7 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleConfirmDeposit} className="space-y-3">
                {/* Available Cash banner */}
                <div className="bg-teal-50 dark:bg-teal-950/40 border border-teal-200/60 dark:border-teal-900/40 p-2.5 rounded-2xl flex items-center justify-between text-[15px]">
                  <span className="text-teal-800 dark:text-teal-200 font-medium">{i18n.availableCash}:</span>
                  <span className="font-semibold text-teal-900 dark:text-teal-100">{formatCurrency(availableCash)}</span>
                </div>

                {/* Target Asset */}
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.investmentAssetLabel}
                  </label>
                  <select
                    value={depositAssetId}
                    onChange={(e) => setDepositAssetId(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-2 text-[15px] font-semibold"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatCurrency(a.currentValue)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Amount */}
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.amountToTransfer} ({currency.symbol})
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    value={depositAmountStr}
                    onChange={(e) => setDepositAmountStr(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border-2 border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-xl py-2 px-3 text-xl font-semibold"
                  />

                  {/* Quick percentage chips */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {[0.25, 0.5, 1].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          const val = Math.max(0, Math.floor(availableCash * pct));
                          setDepositAmountStr(String(val));
                        }}
                        className="text-[13px] font-semibold py-1 px-2.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-300 border border-gray-200 dark:border-slate-700 hover:bg-emerald-50"
                      >
                        {percent(pct * 100)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Note */}
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.noteOptional}
                  </label>
                  <input
                    type="text"
                    placeholder={i18n.transferPlaceholder}
                    value={depositNote}
                    onChange={(e) => setDepositNote(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-[15px]"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDepositModal(false)}
                    className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-800 rounded-xl font-semibold text-[15px] text-gray-600 dark:text-slate-300"
                  >
                    {i18n.cancel}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-[15px] flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{i18n.confirmInvestment}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 2: WITHDRAW FROM INVESTMENT */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {showWithdrawModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{i18n.withdrawCash}</h3>
                    <p className="text-[13px] text-gray-500">{i18n.cashOutSubtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="w-7 h-7 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleConfirmWithdraw} className="space-y-3">
                {/* Source Asset */}
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.assetToCashOut}
                  </label>
                  <select
                    value={withdrawAssetId}
                    onChange={(e) => {
                      setWithdrawAssetId(e.target.value);
                      handleWithdrawAmountChange(withdrawAmountStr);
                    }}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-2 text-[15px] font-semibold"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatCurrency(a.currentValue)} • {i18n.investedPrincipal} {formatCurrency(a.investedAmount)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Cash Received */}
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.cashReceived} ({currency.symbol})
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    value={withdrawAmountStr}
                    onChange={(e) => handleWithdrawAmountChange(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border-2 border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-xl py-2 px-3 text-xl font-semibold"
                  />
                </div>

                {/* Cost Basis (Principal) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-semibold text-gray-400">
                      {i18n.principalCost} ({currency.symbol})
                    </label>
                    <span className="text-[13px] text-gray-400">{i18n.investedAmountHelp}</span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    value={withdrawCostBasisStr}
                    onChange={(e) => setWithdrawCostBasisStr(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl py-1.5 px-3 text-base font-semibold"
                  />
                </div>

                {/* Real-time Profit/Loss Preview Banner */}
                {parseFloat(withdrawAmountStr) > 0 && parseFloat(withdrawCostBasisStr) > 0 && (
                  <div
                    className={`p-3 rounded-2xl border text-center space-y-0.5 ${
 parseFloat(withdrawAmountStr) - parseFloat(withdrawCostBasisStr) >= 0
 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-800 dark:text-emerald-200'
 : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-800 dark:text-rose-200'
 }`}
                  >
                    <span className="text-[13px] font-semibold block">
                      {i18n.realizedResult}
                    </span>
                    <p className="text-lg font-semibold">
                      {parseFloat(withdrawAmountStr) - parseFloat(withdrawCostBasisStr) >= 0 ? '+' : ''}
                      {formatCurrency(parseFloat(withdrawAmountStr) - parseFloat(withdrawCostBasisStr))}
                      <span className="text-[15px] font-semibold ml-1">
                        ({(
                          ((parseFloat(withdrawAmountStr) - parseFloat(withdrawCostBasisStr)) /
                            parseFloat(withdrawCostBasisStr)) *
                          100
                        ).toFixed(1)}
                        % ${i18n.returnPctLabel})
                      </span>
                    </p>
                    <p className="text-[13px] opacity-80">{i18n.cashAddedNotice}</p>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowWithdrawModal(false)}
                    className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-800 rounded-xl font-semibold text-[15px] text-gray-600 dark:text-slate-300"
                  >
                    {i18n.cancel}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-[15px] flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{i18n.convertToCash}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 3: UPDATE MARKET VALUATION                                          */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {showValuationModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{i18n.updateValuation}</h3>
                    <p className="text-[13px] text-gray-500">{i18n.updateValuationSubtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowValuationModal(false)}
                  className="w-7 h-7 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleConfirmValuation} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.selectAssetLabel}
                  </label>
                  <select
                    value={valuationAssetId}
                    onChange={(e) => {
                      setValuationAssetId(e.target.value);
                      const a = assets.find((x) => x.id === e.target.value);
                      if (a) setValuationAmountStr(String(a.currentValue));
                    }}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-2 text-[15px] font-semibold"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.newCurrentValue} ({currency.symbol})
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    value={valuationAmountStr}
                    onChange={(e) => setValuationAmountStr(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border-2 border-gray-200 dark:border-slate-700 focus:border-blue-500 rounded-xl py-2 px-3 text-xl font-semibold"
                  />
                  <p className="text-[13px] text-gray-400 pt-1">
                    {i18n.valuationNotice}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowValuationModal(false)}
                    className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-800 rounded-xl font-semibold text-[15px] text-gray-600 dark:text-slate-300"
                  >
                    {i18n.cancel}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-[15px] flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{i18n.confirmValuation}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL 4: CREATE NEW ASSET                                                 */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {showNewAssetModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{i18n.newAsset}</h3>
                    <p className="text-[13px] text-gray-500">{i18n.newAssetSubtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewAssetModal(false)}
                  className="w-7 h-7 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleConfirmNewAsset} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.assetNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={i18n.assetNamePlaceholder}
                    value={newAssetName}
                    onChange={(e) => setNewAssetName(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-2 text-[15px] font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-gray-400 block">
                    {i18n.assetClassLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(CATEGORY_LABELS) as InvestmentCategory[]).map((catKey) => {
                      const c = CATEGORY_LABELS[catKey];
                      const isSelected = newAssetCategory === catKey;
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => {
                            setNewAssetCategory(catKey);
                            setNewAssetColor(c.color);
                          }}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all ${
 isSelected
 ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-600 text-teal-800 dark:text-teal-200 font-semibold'
 : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-750 text-gray-600 dark:text-slate-400 text-[15px]'
 }`}
                        >
                          <c.icon className="w-4 h-4" style={{ color: c.color }} />
                          <span className="text-[13px] truncate">{getCategoryLabel(catKey)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewAssetModal(false)}
                    className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-800 rounded-xl font-semibold text-[15px] text-gray-600 dark:text-slate-300"
                  >
                    {i18n.cancel}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-[15px] flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{i18n.saveAssetBtn}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MODAL: DELETE ASSET CONFIRMATION                                         */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {assetToDelete && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-base">{i18n.deleteAssetTitle}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAssetToDelete(null)}
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-[15px] text-gray-600 dark:text-slate-300 leading-relaxed">
                  <strong className="text-gray-900 dark:text-slate-100">"{assetToDelete.name}"</strong> {i18n.deleteAssetConfirmText}
                </p>

                {Number(assetToDelete.currentValue) > 0 && (
                  <div className="p-3 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-start gap-2.5 text-[15px] text-gray-600 dark:text-slate-300">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold text-[13px]">{i18n.importantWarning}</p>
                      <p className="text-[13px] leading-relaxed">{i18n.deleteAssetWarningDesc}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssetToDelete(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-slate-750 text-[15px] font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {i18n.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteAsset}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[15px] font-semibold transition-all cursor-pointer active:scale-95"
                >
                  {i18n.yesDeleteAsset}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
