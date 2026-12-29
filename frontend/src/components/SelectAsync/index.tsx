import { useState, useEffect } from 'react';
import { request } from '@/request';
import useFetch from '@/hooks/useFetch';
import { Select, Tag } from 'antd';
import { useNavigate } from 'react-router-dom';
import color from '@/utils/color';
import useLanguage from '@/locale/useLanguage';

const SelectAsync = ({
  entity,
  displayLabels = ['name'],
  outputValue = '_id',
  redirectLabel = '',
  withRedirect = false,
  urlToRedirect = '/',
  placeholder = 'select',
  value,
  onChange,
}: any) => {
  const translate = useLanguage();
  const [selectOptions, setOptions]: any = useState([]);
  const [currentValue, setCurrentValue]: any = useState(undefined);

  const navigate = useNavigate();

  const asyncList = () => {
    return request.listAll({ entity });
  };
  const { result, isLoading: fetchIsLoading, isSuccess }: any = useFetch(asyncList);

  useEffect(() => {
    if (isSuccess) {
      setOptions(Array.isArray(result) ? result : []);
    }
  }, [isSuccess, result]);

  const labels = (optionField: any) => {
    if (!optionField || typeof optionField !== 'object') return String(optionField ?? '');
    return displayLabels
      .map((x: any) => optionField[x])
      .filter((part: any) => part !== undefined && part !== null && part !== '')
      .join(' ');
  };

  useEffect(() => {
    if (value === undefined || value === null) {
      setCurrentValue(undefined);
      return;
    }
    const val = typeof value === 'object' ? value?.[outputValue] ?? value?._id : value;
    setCurrentValue(val);
  }, [value, outputValue]);

  const handleSelectChange = (newValue: any) => {
    if (newValue === 'redirectURL') {
      setCurrentValue(undefined);
      onChange?.(undefined);
      navigate(urlToRedirect);
      return;
    }
    const val =
      typeof newValue === 'object' && newValue !== null
        ? newValue?.[outputValue] ?? newValue?._id
        : newValue;
    setCurrentValue(val);
    onChange?.(val);
  };

  const optionsList = () => {
    return selectOptions.map((optionField: any) => {
      const optionValue = optionField[outputValue] ?? optionField._id ?? optionField;
      const label = labels(optionField);
      const currentColor = optionField?.color;
      const labelColor = color.find((x: any) => x.color === currentColor);
      return { value: optionValue, label, color: labelColor?.color };
    });
  };

  return (
    <Select
      loading={fetchIsLoading}
      disabled={fetchIsLoading}
      allowClear
      value={currentValue}
      onChange={handleSelectChange}
      onClear={() => {
        setCurrentValue(undefined);
        onChange?.(undefined);
      }}
      placeholder={placeholder}
      style={{ width: '100%' }}
    >
      {optionsList().map((option: any, index: number) => (
        <Select.Option key={`${String(option.value)}-${index}`} value={option.value}>
          {option.color ? (
            <Tag bordered={false} color={option.color}>
              {option.label}
            </Tag>
          ) : (
            option.label
          )}
        </Select.Option>
      ))}
      {withRedirect && (
        <Select.Option key="redirectURL" value={'redirectURL'}>
          {`+ ` + translate(redirectLabel)}
        </Select.Option>
      )}
    </Select>
  );
};

export default SelectAsync;
