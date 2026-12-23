import { dateLocale, tt } from '../i18n/text';
import React,{ useState,useMemo } from 'react';
import { Transaction } from '../types';
import { calculateLiquidCashBalance } from '../utils/storage';
import { useI18n } from '../i18n/I18nContext';
import { useBackHandler } from '../utils/backButton';
import { ArrowDownLeft, ArrowUpRight, Check, X, Info, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

interface WalletCardProps {
  transactions: Transaction[];
  initialCashBalance: number;
  onUpdateInitialBalance: (newBalance: number) => void;
}

export const WalletCard: React.FC<WalletCardProps> = ({
  transactions,
  initialCashBalance,
  onUpdateInitialBalance,
}) => {
  const { t: i18n, formatCurrency, currency } = useI18n();
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [balanceInput, setBalanceInput] = useState<string>(initialCashBalance.toString());

  // Bottom Sheet Analysis Drawer State
  const [showAnalysisModal, setShowAnalysisModal] = useState<boolean>(false);
  const [analysisType, setAnalysisType] = useState<'inflow' | 'outflow'>('inflow');

  useBackHandler(() => {
    if (showEditModal) {
      setShowEditModal(false);
      return;
    }
    if (showAnalysisModal) {
      setShowAnalysisModal(false);
      return;
    }
  }, showEditModal || showAnalysisModal, 15);

  // Current liquid cash balance
  const currentCash = useMemo(
    () => calculateLiquidCashBalance(transactions, initialCashBalance),
    [transactions, initialCashBalance]
  );

  // Cash Inflow vs Outflow breakdowns
  const { totalInflow, totalOutflow } = useMemo(() => {
    let inflow = initialCashBalance;
    let outflow = 0;

    transactions.forEach((t) => {
      const amount = Number(t.amount) || 0;
      switch (t.type) {
        case 'income':
          inflow += amount;
          break;
        case 'investment_withdraw':
          inflow += amount;
          break;
        case 'expense':
          if (t.sourceType === 'cash_bank') {
            outflow += amount;
          }
          break;
        case 'card_payment':
          outflow += amount;
          break;
        case 'investment_deposit':
          outflow += amount;
          break;
        default:
          break;
      }
    });

    return { totalInflow: inflow, totalOutflow: outflow };
  }, [transactions, initialCashBalance]);

  // Monthly Cash Flow Aggregation for Line Chart
  const monthlyData = useMemo(() => {
    const monthMap: Record<
      string,
      {
        monthKey: string;
        label: string;
        inflow: number;
        outflow: number;
        yearMonth: number;
      }
    > = {};

    // Process all transactions
    transactions.forEach((t) => {
      const d = new Date(t.date);
      if (d > new Date()) return; // installments still to come
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const key = `${year}-${String(month).padStart(2, '0')}`;
      const yearMonth = year * 100 + month;
      const label = d.toLocaleDateString(dateLocale(), { month: 'short', year: '2-digit' });

      if (!monthMap[key]) {
        monthMap[key] = {
          monthKey: key,
          label,
          inflow: 0,
          outflow: 0,
          yearMonth,
        };
      }

      const amount = Number(t.amount) || 0;
      switch (t.type) {
        case 'income':
        case 'investment_withdraw':
          monthMap[key].inflow += amount;
          break;
        case 'expense':
          if (t.sourceType === 'cash_bank') {
            monthMap[key].outflow += amount;
          }
          break;
        case 'card_payment':
        case 'investment_deposit':
          monthMap[key].outflow += amount;
          break;
        default:
          break;
      }
    });

    // Make sure current month always exists in map
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth() + 1;
    const currentKey = `${currYear}-${String(currMonth).padStart(2, '0')}`;
    if (!monthMap[currentKey]) {
      monthMap[currentKey] = {
        monthKey: currentKey,
        label: now.toLocaleDateString(dateLocale(), { month: 'short', year: '2-digit' }),
        inflow: 0,
        outflow: 0,
        yearMonth: currYear * 100 + currMonth,
      };
    }

    // Sort chronologically and take at least 4-12 points
    const sorted = Object.values(monthMap).sort((a, b) => a.yearMonth - b.yearMonth);
    return sorted;
  }, [transactions, currency.locale]);

  // Peak month & average calculations for the active analysis type
  const analysisStats = useMemo(() => {
    const isIncome = analysisType === 'inflow';
    const values = monthlyData.map((d) => (isIncome ? d.inflow : d.outflow));
    const total = isIncome ? totalInflow : totalOutflow;
    const peakValue = Math.max(0, ...values);
    const peakItem = monthlyData.find((d) => (isIncome ? d.inflow : d.outflow) === peakValue);
    const nonZeroMonths = values.filter((v) => v > 0).length || 1;
    const avgMonthly = total / nonZeroMonths;

    return {
      peakValue,
      peakMonthLabel: peakItem?.label || '-',
      avgMonthly,
      total,
    };
  }, [monthlyData, analysisType, totalInflow, totalOutflow]);

  const handleOpenEdit = () => {
    setBalanceInput(initialCashBalance.toString());
    setShowEditModal(true);
  };

  const handleSaveBalance = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(balanceInput);
    if (isNaN(val)) return;
    onUpdateInitialBalance(val);
    setShowEditModal(false);
  };

  const handleOpenAnalysis = (type: 'inflow' | 'outflow') => {
    setAnalysisType(type);
    setShowAnalysisModal(true);
  };

  return (
    <>
      <section className="bg-white dark:bg-slate-850 rounded-3xl p-4">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-[15px] text-gray-500 dark:text-slate-400">{i18n.cashBank}</h2>
            <p className={`figure text-[34px] leading-tight font-semibold ${currentCash < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{formatCurrency(currentCash)}</p>
          </div>
          <button type="button" onClick={handleOpenEdit} className="min-h-11 -mt-1.5 pl-4 text-sm font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">
            {i18n.adjust}
          </button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {([
            ['inflow', i18n.cashInflows, totalInflow, ArrowDownLeft],
            ['outflow', i18n.cashOutflows, totalOutflow, ArrowUpRight],
          ] as const).map(([id, label, value, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleOpenAnalysis(id)}
              className="rounded-2xl bg-gray-50 dark:bg-slate-800 px-3.5 py-2.5 text-left cursor-pointer active:opacity-70"
            >
              <span className="flex items-center gap-1.5 text-[13px] text-gray-500 dark:text-slate-400">
                <Icon className="w-4 h-4" />
                {label}
              </span>
              <span className="figure block text-[17px] font-semibold">{formatCurrency(value)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* BOTTOM SHEET: MONTHLY CASH FLOW LINE CHART & STATISTICS */}
      <AnimatePresence>
        {showAnalysisModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: '100%', opacity: 0.8 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md flex flex-col"
            >
              {/* Drawer Drag Bar (Mobile) */}

              {/* Drawer Header */}
              <div className="flex items-center justify-between px-5 pt-3 pb-3 border-b border-gray-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div>
                    <h3 className="font-semibold text-base text-gray-900 dark:text-slate-100">
                      {i18n.cashFlowAnalysisTitle}
                    </h3>
                    <p className="text-[13px] text-gray-500 dark:text-slate-400">
                      {i18n.cashFlowAnalysisSubtitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAnalysisModal(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Inflow / Outflow Switcher Tabs */}
              <div className="p-4 pb-2">
                <div className="grid grid-cols-2 p-1 bg-gray-100 dark:bg-slate-800/80 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setAnalysisType('inflow')}
                    className={`py-2 rounded-xl text-[15px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
 analysisType === 'inflow'
 ? 'bg-emerald-600 text-white scale-[1.01]'
 : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
 }`}
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>{i18n.cashInflows}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnalysisType('outflow')}
                    className={`py-2 rounded-xl text-[15px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
 analysisType === 'outflow'
 ? 'bg-rose-600 text-white scale-[1.01]'
 : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
 }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>{i18n.cashOutflows}</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Content Body */}
              <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-4">
                {/* 3 Metric Cards */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-slate-750/80 rounded-2xl p-2.5 text-center">
                    <span className="text-[13px] font-semibold text-gray-400 dark:text-slate-400 block">
                      {analysisType === 'inflow' ? i18n.totalInflowLabel : i18n.totalOutflowLabel}
                    </span>
                    <span
                      className={`text-[15px] sm:text-base font-semibold figure block mt-0.5 ${
 analysisType === 'inflow'
 ? 'text-emerald-600 dark:text-emerald-400'
 : 'text-rose-600 dark:text-rose-400'
 }`}
                    >
                      {formatCurrency(analysisStats.total)}
                    </span>
                  </div>

                  <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-slate-750/80 rounded-2xl p-2.5 text-center">
                    <span className="text-[13px] font-semibold text-gray-400 dark:text-slate-400 block">
                      {i18n.monthlyAverage}
                    </span>
                    <span className="text-[15px] sm:text-base font-semibold figure text-gray-900 dark:text-slate-100 block mt-0.5">
                      {formatCurrency(analysisStats.avgMonthly)}
                    </span>
                  </div>

                  <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-slate-750/80 rounded-2xl p-2.5 text-center">
                    <span className="text-[13px] font-semibold text-gray-400 dark:text-slate-400 block">
                      {i18n.peakMonth}
                    </span>
                    <span className="text-[15px] sm:text-base font-semibold text-gray-900 dark:text-slate-100 block mt-0.5">
                      {analysisStats.peakMonthLabel}
                    </span>
                  </div>
                </div>

                {/* Monthly Line Chart Container */}
                <div className="bg-gray-50/70 dark:bg-slate-800/40 border border-gray-100 dark:border-slate-800 rounded-3xl p-4 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[15px] font-semibold text-gray-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-500" />
                      <span>{i18n.monthlyTrendChart} ({currency.symbol})</span>
                    </span>
                    <span className="text-[13px] text-gray-400 figure">
                      {tt('{n} months', { n: monthlyData.length })}
                    </span>
                  </div>

                  <div className="h-56 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={{ stroke: '#cbd5e1', opacity: 0.3 }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(val) => (val >= 1000 ? `${(val / 1000).toFixed(0)}k` : String(val))}
                        />
                        <Tooltip
                          formatter={(val: any) => [formatCurrency(Number(val) || 0), analysisType === 'inflow' ? i18n.cashInflowTooltip : i18n.cashOutflowTooltip]}
                          labelFormatter={(label) => `${i18n.periodLabel} ${label}`}
                          contentStyle={{
                            backgroundColor: '#1e293b',
                            borderColor: '#334155',
                            borderRadius: '12px',
                            color: '#f8fafc',
                            fontSize: '12px',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey={analysisType === 'inflow' ? 'inflow' : 'outflow'}
                          stroke={analysisType === 'inflow' ? 'var(--color-emerald-500)' : 'var(--color-rose-500)'}
                          strokeWidth={3}
                          dot={{
                            r: 4,
                            fill: analysisType === 'inflow' ? '#10b981' : '#f43f5e',
                            strokeWidth: 2,
                            stroke: '#ffffff',
                          }}
                          activeDot={{
                            r: 6,
                            fill: analysisType === 'inflow' ? '#10b981' : '#f43f5e',
                            strokeWidth: 2,
                            stroke: '#ffffff',
                          }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Month-by-Month Breakdown List */}
                <div className="space-y-2">
                  <h4 className="text-[15px] font-semibold text-gray-500 dark:text-slate-400 px-1">
                    {i18n.detailedMonthlyBreakdown}
                  </h4>
                  <div className="space-y-1.5">
                    {[...monthlyData]
                      .reverse()
                      .map((item) => {
                        const val = analysisType === 'inflow' ? item.inflow : item.outflow;
                        return (
                          <div
                            key={item.monthKey}
                            className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-slate-750 text-[15px]"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-blue-500" />
                              <span className="font-semibold text-gray-800 dark:text-slate-200">
                                {item.label}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 figure">
                              <span
                                className={`font-semibold ${
 analysisType === 'inflow'
 ? 'text-emerald-600 dark:text-emerald-400'
 : 'text-rose-600 dark:text-rose-400'
 }`}
                              >
                                {analysisType === 'inflow' ? '+' : '-'}
                                {formatCurrency(val)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT INITIAL CASH BALANCE MODAL */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-50 bg-gray-950/50 flex items-end justify-center">
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              className="sheet bg-white dark:bg-slate-850 text-gray-900 dark:text-slate-100 rounded-t-3xl w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{i18n.setWalletBalanceTitle}</h3>
                    <p className="text-[13px] text-gray-400">{i18n.setWalletBalanceSubtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveBalance} className="space-y-3.5">
                <div className="p-3 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-[13px] text-gray-600 dark:text-slate-300 space-y-1">
                  <p className="font-semibold flex items-center gap-1">
                    <Info className="w-3.5 h-3.5" />
                    {i18n.howIsCalculated}
                  </p>
                  <p className="leading-relaxed opacity-90">
                    {i18n.howIsCalculatedDesc}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[15px] font-semibold text-gray-600 dark:text-slate-300">
                    {i18n.initialCashAmount} ({currency.symbol})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(e.target.value)}
                    placeholder="0.00"
                    required
                    className="w-full bg-gray-50 dark:bg-slate-800 border-2 border-gray-200 focus:border-blue-500 rounded-2xl py-2.5 px-3.5 text-xl font-semibold text-gray-900 dark:text-slate-100 figure focus:outline-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-slate-750 text-[15px] font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {i18n.cancel}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[15px] font-semibold transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{i18n.save}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

