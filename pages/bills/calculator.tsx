// pages/bills/calculator.tsx

import { formatAmount, parseAmount, toAmountInput } from "@/lib/amountUtils";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { Plus, Minus, Wallet, ArrowRightLeft, Share2, Copy } from "lucide-react";
import { SecondaryFullButton } from "@/components/ui/CommonButtons";
import { useToast } from "@/providers/ToastProvider";
import { BILL_SPLIT_SUBJECT, formatBillSplit, splitBill } from "@/lib/billSplit";
import { useEuroRate } from "@/hooks/useEuroRate";
import { SkeletonLine } from "@/components/ui/Skeleton";
import Seo from "@/components/ui/SEO";
import { BILLS_CALCULATOR_DEFAULTS } from "@/config/defaults";

const InputField = ({
  label,
  inputRef,
  defaultValue = 0,
  icon,
  suffix = "zł",
  onChange,
  className = "",
  readOnly = false,
}: {
  label: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  defaultValue?: number;
  icon?: React.ReactNode;
  suffix?: string;
  onChange: () => void;
  className?: string;
  readOnly?: boolean;
}) => {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label className="pl-1 text-xs font-bold text-text-secondary">{label}</label>
      <div className="relative flex items-stretch">
        <div className="flex w-11 shrink-0 items-center justify-center rounded-l-xl text-text-muted">
          {icon || <Plus size={16} />}
        </div>
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          defaultValue={toAmountInput(defaultValue || "")}
          placeholder="0"
          aria-label={typeof label === "string" ? label : undefined}
          onChange={onChange}
          onBlur={(e) => {
            e.currentTarget.value = toAmountInput(e.currentTarget.value);
          }}
          readOnly={readOnly}
          className={`card w-full rounded-r-xl px-3 py-2.5 font-medium text-text transition-all outline-none focus:border-primary focus:ring-2 focus:ring-primary ${
            readOnly ? "cursor-not-allowed bg-surface opacity-70" : ""
          }`}
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm font-bold text-text-muted">
          {suffix}
        </span>
      </div>
    </div>
  );
};

export default function BillCalculator() {
  const { toast } = useToast();
  const baseRentRef = useRef<HTMLInputElement>(null);
  const communityRef = useRef<HTMLInputElement>(null);
  const waterRef = useRef<HTMLInputElement>(null);
  const electricityRef = useRef<HTMLInputElement>(null);
  const gasRef = useRef<HTMLInputElement>(null);
  const overpaymentRef = useRef<HTMLInputElement>(null);

  const exchangeRateRef = useRef<HTMLInputElement>(null);
  const { rate: fetchedEuroRate, loading: rateLoading } = useEuroRate();

  const income1Ref = useRef<HTMLInputElement>(null);
  const pit1Ref = useRef<HTMLInputElement>(null);
  const zus1Ref = useRef<HTMLInputElement>(null);
  const [currency1, setCurrency1] = useState<"PLN" | "EUR">("EUR");

  const income2Ref = useRef<HTMLInputElement>(null);
  const pit2Ref = useRef<HTMLInputElement>(null);
  const zus2Ref = useRef<HTMLInputElement>(null);
  const [currency2, setCurrency2] = useState<"PLN" | "EUR">("PLN");

  // Zasady podziału są stanem, nie refem: zmiana suwaka ma od razu przeliczyć wynik.
  const [equalPercent, setEqualPercent] = useState<number>(BILLS_CALCULATOR_DEFAULTS.equalSharePercent);
  const [limitDifference, setLimitDifference] = useState(false);
  const [maxDifferencePercent, setMaxDifferencePercent] = useState<number>(
    BILLS_CALCULATOR_DEFAULTS.maxDifferencePercent
  );

  const [results, setResults] = useState({
    total: 0,
    share1: 0,
    share2: 0,
    capped: false,
    netIncome1: 0,
    netIncome2: 0,
    pitValue1: 0,
    pitValue2: 0,
    grossPln1: 0,
    grossPln2: 0,
  });

  const calculate = useCallback(() => {
    const baseRent = parseAmount(baseRentRef.current?.value);
    const community = parseAmount(communityRef.current?.value);
    const water = parseAmount(waterRef.current?.value);
    const electricity = parseAmount(electricityRef.current?.value);
    const gas = parseAmount(gasRef.current?.value);
    const overpayment = parseAmount(overpaymentRef.current?.value);

    const rate = parseAmount(exchangeRateRef.current?.value);

    const inc1Raw = parseAmount(income1Ref.current?.value);
    const grossPln1 = inc1Raw * (currency1 === "EUR" ? rate : 1);
    const pit1Percent = parseAmount(pit1Ref.current?.value);
    const zus1 = parseAmount(zus1Ref.current?.value);
    const pitVal1 = grossPln1 * (pit1Percent / 100);
    const net1 = Math.max(0, grossPln1 - pitVal1 - zus1);

    const inc2Raw = parseAmount(income2Ref.current?.value);
    const grossPln2 = inc2Raw * (currency2 === "EUR" ? rate : 1);
    const pit2Percent = parseAmount(pit2Ref.current?.value);
    const zus2 = parseAmount(zus2Ref.current?.value);
    const pitVal2 = grossPln2 * (pit2Percent / 100);
    const net2 = Math.max(0, grossPln2 - pitVal2 - zus2);

    const totalCost = baseRent + community + water + electricity + gas - overpayment;
    const { share1, share2, capped } = splitBill({
      total: totalCost,
      netIncome1: net1,
      netIncome2: net2,
      equalPercent,
      maxDifferencePercent: limitDifference ? maxDifferencePercent : null,
    });

    setResults({
      total: totalCost,
      share1,
      share2,
      capped,
      netIncome1: net1,
      netIncome2: net2,
      pitValue1: pitVal1,
      pitValue2: pitVal2,
      grossPln1: grossPln1,
      grossPln2: grossPln2,
    });
  }, [currency1, currency2, equalPercent, limitDifference, maxDifferencePercent]);

  useEffect(() => {
    calculate();
  }, [calculate]);

  useEffect(() => {
    if (fetchedEuroRate && exchangeRateRef.current) {
      exchangeRateRef.current.value = toAmountInput(fetchedEuroRate);
      calculate();
    }
  }, [fetchedEuroRate, calculate]);

  const getCurrencySymbol = (curr: string) => {
    if (curr === "EUR") {
      return "€";
    } else {
      return "zł";
    }
  };

  const showExchangeRate = currency1 === "EUR" || currency2 === "EUR";

  const splitText = formatBillSplit({ total: results.total, share1: results.share1, share2: results.share2 });

  const copySplit = async () => {
    try {
      await navigator.clipboard.writeText(splitText);
      toast.success("Skopiowano podział.");
    } catch {
      toast.error("Nie udało się skopiować podziału.");
    }
  };

  const shareSplit = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: BILL_SPLIT_SUBJECT, text: splitText });
        return;
      } catch (err) {
        // Anulowanie okna udostępniania nie jest błędem.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    await copySplit();
  };

  return (
    <>
      <Seo
        title="Kalkulator podziału"
        description="Podziel wspólne koszty mieszkania między dwie osoby proporcjonalnie do dochodów netto, z uwzględnieniem ZUS, zaliczki na PIT i kursu EUR/PLN."
        canonical="https://www.dzisiaj.fun/bills/calculator"
      />
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <h1 className="page-title">Kalkulator podziału</h1>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="card p-5 sm:p-6">
              <h2 className="section-title mb-5 flex items-center gap-2 border-b border-line pb-3">
                Miesięczne opłaty
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                <InputField
                  label="Wynajem"
                  inputRef={baseRentRef}
                  defaultValue={BILLS_CALCULATOR_DEFAULTS.flatRental}
                  onChange={calculate}
                />
                <InputField
                  label="Czynsz"
                  inputRef={communityRef}
                  defaultValue={BILLS_CALCULATOR_DEFAULTS.flatFee}
                  onChange={calculate}
                />
                <InputField label="Woda" inputRef={waterRef} onChange={calculate} />
                <InputField label="Prąd" inputRef={electricityRef} onChange={calculate} />
                <InputField label="Gaz" inputRef={gasRef} onChange={calculate} />
                <InputField
                  label="Nadpłata"
                  inputRef={overpaymentRef}
                  icon={<Minus size={16} />}
                  onChange={calculate}
                />
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                <span className="text-sm font-medium text-text-secondary">Suma:</span>
                <span className="text-xl font-bold text-primary">{formatAmount(results.total)} zł</span>
              </div>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="section-title mb-4 flex items-center gap-2 border-b border-line pb-3">
                Dochody i podatki
              </h2>

              <div
                className={`overflow-hidden transition-all duration-500 ease-in-out ${showExchangeRate ? "mb-6 max-h-40 opacity-100" : "mb-0 max-h-0 opacity-0"}`}
              >
                <div className="relative rounded-xl border border-line bg-surface p-4">
                  <InputField
                    label="Kurs EUR/PLN"
                    inputRef={exchangeRateRef}
                    defaultValue={4.21}
                    icon={<ArrowRightLeft size={16} />}
                    onChange={calculate}
                  />
                  {rateLoading && <SkeletonLine className="mt-2 ml-1 h-3 w-40" />}
                  {!rateLoading && Boolean(fetchedEuroRate) && (
                    <p className="mt-2 ml-1 text-xs font-bold text-primary">
                      Aktualny kurs z NBP: {toAmountInput(fetchedEuroRate)} zł
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="flex flex-col justify-between space-y-4 rounded-xl border border-line p-4">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <h3 className="font-bold text-text">Osoba 1</h3>
                    <select
                      aria-label="Waluta, osoba 1"
                      value={currency1}
                      onChange={(e) => setCurrency1(e.target.value as "PLN" | "EUR")}
                      className="card px-2 py-1 text-xs font-bold text-text outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="PLN">PLN</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-between gap-2">
                    <div className="min-h-22.5 flex-1">
                      <InputField
                        label="Przychód brutto"
                        inputRef={income1Ref}
                        icon={<Wallet size={16} />}
                        suffix={getCurrencySymbol(currency1)}
                        onChange={calculate}
                      />
                      {currency1 !== "PLN" && (
                        <div className="mt-1 text-right text-xs font-bold text-text-muted">
                          w przeliczeniu: {formatAmount(results.grossPln1)} zł
                        </div>
                      )}
                    </div>

                    <div className="min-h-22.5 flex-1">
                      <InputField
                        label="Zaliczka PIT"
                        inputRef={pit1Ref}
                        defaultValue={BILLS_CALCULATOR_DEFAULTS.taxPercent}
                        suffix="%"
                        onChange={calculate}
                        icon={<Minus size={16} />}
                      />
                      <div className="mt-1 text-right text-xs font-bold text-danger">
                        - {formatAmount(results.pitValue1)} zł
                      </div>
                    </div>
                    <div className="min-h-22.5 flex-1">
                      <InputField
                        label="Składka ZUS"
                        inputRef={zus1Ref}
                        defaultValue={BILLS_CALCULATOR_DEFAULTS.zus}
                        icon={<Minus size={16} />}
                        onChange={calculate}
                      />
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-right">
                    <span className="text-xs font-medium text-text-secondary">Dochód netto:</span>
                    <span className="text-lg font-medium text-success">{formatAmount(results.netIncome1)} zł</span>
                  </div>
                </div>

                <div className="flex flex-col justify-between space-y-4 rounded-xl border border-line p-4">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <h3 className="font-medium text-text">Osoba 2</h3>
                    <select
                      aria-label="Waluta, osoba 2"
                      value={currency2}
                      onChange={(e) => setCurrency2(e.target.value as "PLN" | "EUR")}
                      className="card px-2 py-1 text-xs font-bold text-text outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="PLN">PLN</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-between gap-2">
                    <div className="min-h-22.5 flex-1">
                      <InputField
                        label="Przychód brutto"
                        inputRef={income2Ref}
                        icon={<Wallet size={16} />}
                        suffix={getCurrencySymbol(currency2)}
                        onChange={calculate}
                      />
                      {currency2 !== "PLN" && (
                        <div className="mt-1 text-right text-xs font-bold text-text-muted">
                          w przeliczeniu: {formatAmount(results.grossPln2)} zł
                        </div>
                      )}
                    </div>

                    <div className="min-h-22.5 flex-1">
                      <InputField
                        label="Zaliczka PIT"
                        inputRef={pit2Ref}
                        defaultValue={0}
                        icon={<Minus size={16} />}
                        suffix="%"
                        onChange={calculate}
                      />
                      <div className="mt-1 text-right text-xs font-bold text-danger">
                        - {formatAmount(results.pitValue2)} zł
                      </div>
                    </div>
                    <div className="min-h-22.5 flex-1">
                      <InputField
                        label="Składka ZUS"
                        inputRef={zus2Ref}
                        defaultValue={0}
                        icon={<Minus size={16} />}
                        onChange={calculate}
                      />
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-right">
                    <span className="text-xs font-bold text-text-secondary">Dochód netto:</span>
                    <span className="text-lg font-black text-success">{formatAmount(results.netIncome2)} zł</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
          <div className="lg:col-span-1">
            <section className="card sticky top-6 p-5 sm:p-6">
              <h2 className="section-title mb-4 border-b border-line pb-3 text-center">Podsumowanie</h2>

              <div className="mb-4 space-y-3 rounded-xl border border-line bg-surface p-4">
                <div>
                  <label htmlFor="equal-percent" className="text-xs font-bold text-text-secondary">
                    Po równo: {equalPercent}%, według dochodów: {100 - equalPercent}%
                  </label>
                  <input
                    id="equal-percent"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={equalPercent}
                    onChange={(e) => setEqualPercent(Number(e.target.value))}
                    className="mt-1 h-6 w-full accent-primary"
                  />
                  <p className="text-xs text-text-secondary tabular-nums">
                    Po równo {formatAmount((results.total * equalPercent) / 100)} zł, według dochodów{" "}
                    {formatAmount((results.total * (100 - equalPercent)) / 100)} zł
                  </p>
                </div>

                <div className="border-t border-line pt-3">
                  <label htmlFor="limit-difference" className="flex min-h-11 items-center gap-2 text-sm text-text">
                    <input
                      id="limit-difference"
                      type="checkbox"
                      checked={limitDifference}
                      onChange={(e) => setLimitDifference(e.target.checked)}
                      className="h-4 w-4"
                    />
                    <span>Ogranicz różnicę między osobami</span>
                  </label>
                  {limitDifference && (
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        id="max-difference"
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={maxDifferencePercent}
                        onChange={(e) => setMaxDifferencePercent(Number(e.target.value))}
                        aria-label="Limit różnicy w procentach całej kwoty"
                        className="input-field w-20 py-1.5"
                      />
                      <span className="text-xs text-text-secondary tabular-nums">
                        % kwoty, czyli {formatAmount((Math.abs(results.total) * maxDifferencePercent) / 100)} zł
                      </span>
                    </div>
                  )}
                  {results.capped && <p className="mt-2 text-xs font-bold text-warning">Zastosowano limit różnicy.</p>}
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-line bg-surface p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-text-secondary">Osoba 1</span>
                    <span className="px-2.5 py-1 text-sm font-bold text-primary">
                      {((results.share1 / results.total) * 100 || 0).toFixed(0)}%
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-text">
                    {formatAmount(results.share1)} <span className="text-base font-bold text-text-muted">zł</span>
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-surface p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-text-secondary">Osoba 2</span>
                    <span className="px-2.5 py-1 text-sm font-bold text-primary">
                      {((results.share2 / results.total) * 100 || 0).toFixed(0)}%
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-text">
                    {formatAmount(results.share2)} <span className="text-base font-bold text-text-muted">zł</span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-line px-4 py-2">
                  <span className="text-sm font-bold text-text-secondary">Różnica</span>
                  <span className="text-sm font-bold text-text tabular-nums">
                    {formatAmount(Math.abs(results.share1 - results.share2))} zł (
                    {((Math.abs(results.share1 - results.share2) / results.total) * 100 || 0).toFixed(0)}%)
                  </span>
                </div>

                <div className="grid gap-2">
                  <SecondaryFullButton Icon={Share2} onClick={() => void shareSplit()}>
                    Udostępnij
                  </SecondaryFullButton>
                  <SecondaryFullButton Icon={Copy} onClick={() => void copySplit()}>
                    Kopiuj
                  </SecondaryFullButton>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
