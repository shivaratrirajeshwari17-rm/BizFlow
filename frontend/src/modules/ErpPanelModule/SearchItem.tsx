import { useEffect, useState, useRef } from 'react';

import { AutoComplete, Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useSelector, useDispatch } from 'react-redux';
import { erp } from '@/redux/erp/actions';

import { useErpContext } from '@/context/erp';
import { selectSearchedItems } from '@/redux/erp/selectors';

import { Empty } from 'antd';

export default function Search({ config }: any) {
  let { entity, searchConfig } = config;

  const { displayLabels, searchFields, outputValue = '_id' } = searchConfig;
  const dispatch: any = useDispatch();
  const [value, setValue]: any = useState('');
  const [options, setOptions]: any = useState([]);

  const { erpContextAction }: any = useErpContext();
  const { readPanel } = erpContextAction || {};

  const { result, isLoading, isSuccess }: any = useSelector(selectSearchedItems);

  const isTyping = useRef(false);
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isLoading) setOptions([{ label: '... Searching', value: '__loading__' }]);
  }, [isLoading]);

  useEffect(() => {
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, []);

  const onSearch = (searchText: string) => {
    isTyping.current = true;
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    delayTimerRef.current = setTimeout(() => {
      if (isTyping.current && searchText !== '') {
        dispatch(
          erp.search({
            entity,
            options: {
              q: searchText,
              fields: searchFields,
            },
          })
        );
      }
      isTyping.current = false;
    }, 500);
  };

  const onSelect = (data: any) => {
    if (data === '__loading__') return;
    const currentItem = (Array.isArray(result) ? result : []).find(
      (item: any) => item[outputValue] === data
    );
    if (!currentItem) return;
    dispatch(erp.currentItem({ data: currentItem }));
    readPanel?.open?.();
  };

  const onChange = (data: any) => {
    const currentItem = options.find((item: any) => {
      return item.value === data;
    });
    const currentValue = currentItem ? currentItem.label : data;
    setValue(currentValue);
  };

  useEffect(() => {
    const items = Array.isArray(result) ? result : [];
    const optionResults = items.map((item: any) => ({
      label: displayLabels.map((x: any) => item[x]).filter(Boolean).join(' '),
      value: item[outputValue],
    }));
    setOptions(optionResults);
  }, [result]);

  return (
    <AutoComplete
      value={value}
      options={options}
      style={{
        width: '100%',
      }}
      onSelect={onSelect}
      onSearch={onSearch}
      onChange={onChange}
      notFoundContent={!isSuccess ? <Empty /> : ''}
      allowClear={true}
      placeholder="Your Search here"
    >
      <Input suffix={<SearchOutlined />} />
    </AutoComplete>
  );
}
