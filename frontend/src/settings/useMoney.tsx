import currency from 'currency.js';

import { useSelector } from 'react-redux';
import type { RootState } from '@/redux/store';
import storePersist from '@/redux/storePersist';

import { selectMoneyFormat } from '@/redux/settings/selectors';

type MoneyFormatSettings = {
  currency_code?: string;
  currency_name?: string;
  currency_symbol?: string;
  currency_position?: 'before' | 'after';
  decimal_sep?: string;
  thousand_sep?: string;
  cent_precision?: number;
  zero_format?: boolean | string;
  [key: string]: unknown;
};

type MoneyFormatterArgs = {
  amount?: number;
  currency_code?: string;
  [key: string]: unknown;
};

const useMoney = () => {
  const money_format_settings = useSelector<RootState, MoneyFormatSettings | undefined>(selectMoneyFormat);

  const persistedSettings = storePersist.get('settings') as
    | { money_format_settings?: MoneyFormatSettings }
    | undefined;

  const money_format_state: MoneyFormatSettings =
    (money_format_settings ?? persistedSettings?.money_format_settings ?? {}) as MoneyFormatSettings;

  function currencyFormat({ amount = 0, currency_code }: MoneyFormatterArgs) {
    const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    const formatted = currency(safeAmount, {
      separator: (money_format_state.thousand_sep as string) ?? ',',
      decimal: (money_format_state.decimal_sep as string) ?? '.',
      symbol: '',
      precision:
        typeof money_format_state.cent_precision === 'number'
          ? money_format_state.cent_precision
          : 2,
    }).format();
    if (safeAmount < 0 || Math.abs(currency(safeAmount).dollars()) > 0 || !money_format_state.zero_format) {
      return formatted;
    }
    return '0' + formatted;
  }

  function moneyFormatter({ amount = 0, currency_code }: MoneyFormatterArgs) {
    const symbol = (money_format_state.currency_symbol as string) || (currency_code && currency_code !== 'NA' ? currency_code : '');
    const formatted = currencyFormat({ amount, currency_code });
    if (!symbol) return formatted;
    return money_format_state.currency_position === 'before'
      ? `${symbol} ${formatted}`
      : `${formatted} ${symbol}`;
  }

  function amountFormatter({ amount = 0, currency_code }: MoneyFormatterArgs) {
    return currencyFormat({ amount, currency_code });
  }

  function moneyRowFormatter({ amount = 0, currency_code }: MoneyFormatterArgs) {
    return {
      props: {
        style: {
          textAlign: 'right',
          whiteSpace: 'nowrap',
          direction: 'ltr',
        },
      },
      children: (
        <>
          {money_format_state.currency_position === 'before'
            ? money_format_state.currency_symbol + ' ' + currencyFormat({ amount, currency_code })
            : currencyFormat({ amount, currency_code }) + ' ' + money_format_state.currency_symbol}
        </>
      ),
    };
  }

  return {
    moneyRowFormatter,
    moneyFormatter,
    amountFormatter,
    currency_symbol: money_format_state.currency_symbol,
    currency_code: money_format_state.currency_code,
    currency_position: money_format_state.currency_position,
    decimal_sep: money_format_state.decimal_sep,
    thousand_sep: money_format_state.thousand_sep,
    cent_precision: money_format_state.cent_precision,
    zero_format: money_format_state.zero_format,
  };
};

export default useMoney;
