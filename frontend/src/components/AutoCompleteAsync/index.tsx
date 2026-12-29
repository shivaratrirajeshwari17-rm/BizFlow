import { useState, useEffect, useRef, useCallback } from 'react';

import { request } from '@/request';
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
  const [isLoading, setIsLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  const [valToSearch, setValToSearch] = useState('');
  const [debouncedValue, setDebouncedValue] = useState('');
  const requestIdRef = useRef(0);
  const currentValueRef = useRef<any>(undefined);

  useEffect(() => {
    currentValueRef.current = currentValue;
  }, [currentValue]);

  const navigate = useNavigate();

  const extractValue = useCallback(
    (item: any) => {
      if (item === undefined || item === null) return undefined;
      if (typeof item === 'object') {
        return item[outputValue] ?? item._id;
      }
      return item;
    },
    [outputValue]
  );

  const labels = (optionField: any) => {
    if (!optionField || typeof optionField !== 'object') return String(optionField ?? '');
    return displayLabels
      .map((x: any) => optionField[x])
      .filter((part: any) => part !== undefined && part !== null && part !== '')
      .join(' ');
  };

  const fetchOptions = useCallback(
    async (query: string) => {
      const reqId = ++requestIdRef.current;
      setIsLoading(true);
      try {
        const res = await request.search({
          entity,
          options: {
            q: query,
            fields: searchFields,
          },
        });
        // Ignore stale out-of-order responses
        if (reqId !== requestIdRef.current) return;

        const next = res?.success && Array.isArray(res.result) ? res.result : [];
        // Keep the selected option visible even if the active filter hides it
        setOptions((prev: any[]) => {
          const activeVal = currentValueRef.current;
          if (!activeVal) return next;
          const alreadyPresent = next.some(
            (opt: any) => String(extractValue(opt)) === String(activeVal)
          );
          if (alreadyPresent) return next;
          const existing = prev.find(
            (opt: any) => String(extractValue(opt)) === String(activeVal)
          );
          return existing ? [existing, ...next] : next;
        });
      } catch {
        if (reqId === requestIdRef.current) {
          setOptions([]);
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
          setSearching(false);
        }
      }
    },
    [entity, searchFields, extractValue]
  );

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

  useEffect(() => {
    fetchOptions(debouncedValue);
    return () => {
      cancel();
    };
  }, [debouncedValue, fetchOptions]);

  const onSearch = (searchText: string) => {
    setSearching(true);
    setValToSearch(searchText);
  };

  // Always refresh the latest list when the dropdown opens so newly created
  // records appear immediately without a page reload or re-login.
  const handleOpenChange = (open: boolean) => {
    if (open) {
      fetchOptions(valToSearch);
    }
  };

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
  }, [value, extractValue]);

  return (
    <Select
      loading={isLoading}
      showSearch
      allowClear
      placeholder={placeholder || translate('Search')}
      defaultActiveFirstOption={false}
      filterOption={false}
      notFoundContent={searching || isLoading ? '... Searching' : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
      value={currentValue}
      onSearch={onSearch}
      onOpenChange={handleOpenChange}
      onClear={() => {
        setSearching(false);
        setValToSearch('');
        setDebouncedValue('');
        setCurrentValue(undefined);
        onChange?.(undefined);
        fetchOptions('');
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
