import { useState, useEffect, useRef } from 'react';

import { request } from '@/request';
import useOnFetch from '@/hooks/useOnFetch';
import useDebounce from '@/hooks/useDebounce';
import { useNavigate } from 'react-router-dom';

import { Select, Empty } from 'antd';
import useLanguage from '@/locale/useLanguage';

export default function AutoCompleteAsync({
  entity,
  displayLabels = ['name'],
  searchFields = 'name',
  outputValue = '_id',
  redirectLabel = 'Add New',
  withRedirect = false,
  urlToRedirect = '/',
  placeholder,
  value,
  onChange,
}: any) {
  const translate = useLanguage();

  const addNewValue = { value: 'redirectURL', label: `+ ${translate(redirectLabel)}` };

  const [selectOptions, setOptions]: any = useState([]);
  const [currentValue, setCurrentValue]: any = useState(undefined);

  const isSearching: any = useRef(false);
  const [searching, setSearching]: any = useState(false);

  const [valToSearch, setValToSearch]: any = useState('');
  const [debouncedValue, setDebouncedValue]: any = useState('');

  const navigate = useNavigate();

  const extractValue = (item: any) => {
    if (item === undefined || item === null) return undefined;
    if (typeof item === 'object') {
      return item[outputValue] ?? item._id;
    }
    return item;
  };

  const handleSelectChange = (newValue: any) => {
    if (newValue === 'redirectURL' && withRedirect) {
      setCurrentValue(undefined);
      onChange?.(undefined);
      navigate(urlToRedirect);
      return;
    }

    const resolved = extractValue(newValue);
    setCurrentValue(resolved);
    onChange?.(resolved);
  };

  const [, cancel]: any = useDebounce(
    () => {
      setDebouncedValue(valToSearch);
    },
    300,
    [valToSearch]
  );

  const asyncSearch = async (options: any) => {
    return await request.search({ entity, options });
  };

  const { onFetch, result, isSuccess, isLoading }: any = useOnFetch();

  const labels = (optionField: any) => {
    if (!optionField || typeof optionField !== 'object') return String(optionField ?? '');
    return displayLabels
      .map((x: any) => optionField[x])
      .filter((part: any) => part !== undefined && part !== null && part !== '')
      .join(' ');
  };

  useEffect(() => {
    const options = {
      q: debouncedValue,
      fields: searchFields,
    };
    const callback = asyncSearch(options);
    onFetch(callback);

    return () => {
      cancel();
    };
  }, [debouncedValue, entity, searchFields]);

  const onSearch = (searchText: any) => {
    isSearching.current = true;
    setSearching(true);
    setValToSearch(searchText);
  };

  useEffect(() => {
    if (isSuccess) {
      const next = Array.isArray(result) ? result : [];
      // Preserve the currently selected option object so its label stays visible
      // even when the active search query does not include it.
      setOptions((prev: any[]) => {
        if (!currentValue) return next;
        const alreadyPresent = next.some(
          (opt: any) => String(extractValue(opt)) === String(currentValue)
        );
        if (alreadyPresent) return next;
        const existing = prev.find(
          (opt: any) => String(extractValue(opt)) === String(currentValue)
        );
        return existing ? [existing, ...next] : next;
      });
      setSearching(false);
    } else if (!isLoading) {
      setSearching(false);
    }
  }, [isSuccess, isLoading, result]);

  useEffect(() => {
    if (value === undefined || value === null || value === '') {
      setCurrentValue(undefined);
      return;
    }

    const resolved = extractValue(value);
    setCurrentValue(resolved);

    if (typeof value === 'object' && value !== null) {
      setOptions((prev: any[]) => {
        const exists = prev.some((opt: any) => String(extractValue(opt)) === String(resolved));
        return exists ? prev : [value, ...prev];
      });
    }
  }, [value, outputValue]);

  return (
    <Select
      loading={isLoading}
      showSearch
      allowClear
      placeholder={placeholder || translate('Search')}
      defaultActiveFirstOption={false}
      filterOption={false}
      notFoundContent={searching ? '... Searching' : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
      value={currentValue}
      onSearch={onSearch}
      onClear={() => {
        setSearching(false);
        setValToSearch('');
        setDebouncedValue('');
        setCurrentValue(undefined);
        onChange?.(undefined);
      }}
      onChange={handleSelectChange}
      style={{ width: '100%', minWidth: '180px' }}
    >
      {selectOptions.map((optionField: any) => {
        const optionVal = extractValue(optionField);
        return (
          <Select.Option key={String(optionVal)} value={optionVal}>
            {labels(optionField)}
          </Select.Option>
        );
      })}
      {withRedirect && (
        <Select.Option key="redirectURL" value={addNewValue.value}>
          {addNewValue.label}
        </Select.Option>
      )}
    </Select>
  );
}
