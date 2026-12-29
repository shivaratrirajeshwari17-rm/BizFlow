import { useState, useEffect, useRef } from 'react';
import dayjs from 'dayjs';
import { Form, Input, InputNumber, Button, Select, Divider, Row, Col, DatePicker } from 'antd';
import { PlusOutlined } from '@ant-design/icons';

import AutoCompleteAsync from '@/components/AutoCompleteAsync';
import ItemRow from '@/modules/ErpPanelModule/ItemRow';
import MoneyInputFormItem from '@/components/MoneyInputFormItem';
import SelectAsync from '@/components/SelectAsync';
import { selectFinanceSettings } from '@/redux/settings/selectors';
import { useDate } from '@/settings';
import useLanguage from '@/locale/useLanguage';
import calculate from '@/utils/calculate';
import { useSelector } from 'react-redux';

export default function QuoteForm({ subTotal = 0, current = null, form, onItemsChange }: any) {
  const { last_quote_number }: any = useSelector(selectFinanceSettings);

  if (last_quote_number === undefined && !current) {
    return <></>;
  }

  return (
    <LoadQuoteForm
      subTotal={subTotal}
      current={current}
      form={form}
      onItemsChange={onItemsChange}
    />
  );
}

function LoadQuoteForm({ subTotal = 0, current = null, form, onItemsChange }: any) {
  const translate = useLanguage();
  const { dateFormat } = useDate();
  const { last_quote_number = 0 }: any = useSelector(selectFinanceSettings);
  const [lastNumber, setLastNumber]: any = useState(() => Number(last_quote_number || 0) + 1);

  const [total, setTotal]: any = useState(0);
  const [taxTotal, setTaxTotal]: any = useState(0);
  const [currentYear, setCurrentYear]: any = useState(() => new Date().getFullYear());

  const watchedTaxRate = Form.useWatch('taxRate', form);
  const watchedDiscount = Form.useWatch('discount', form);

  useEffect(() => {
    if (current) {
      const { year, number } = current;
      if (year !== undefined) setCurrentYear(year);
      if (number !== undefined) setLastNumber(number);
    }
  }, [current]);

  useEffect(() => {
    const rate = Number(watchedTaxRate ?? (current?.taxRate ?? 0)) / 100;
    const discount = Number(watchedDiscount ?? (current?.discount ?? 0));
    const computedTax = Number.parseFloat(String(calculate.multiply(subTotal, rate) || 0));
    const grossTotal = calculate.add(subTotal, computedTax);
    const finalTotal = Math.max(0, Number.parseFloat(String(calculate.sub(grossTotal, discount) || 0)));
    setTaxTotal(computedTax);
    setTotal(finalTotal);
  }, [subTotal, watchedTaxRate, watchedDiscount, current]);

  const addField: any = useRef(false);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const existingItems = form?.getFieldValue('items');
    if (!current && (!Array.isArray(existingItems) || existingItems.length === 0)) {
      addField.current?.click?.();
    }
  }, [current, form]);

  return (
    <>
      <Row gutter={[12, 0]}>
        <Col className="gutter-row" xs={24} md={8}>
          <Form.Item
            name="client"
            label={translate('Client')}
            rules={[
              {
                required: true,
                message: 'Please select a client',
              },
            ]}
          >
            <AutoCompleteAsync
              entity={'client'}
              displayLabels={['name']}
              searchFields={'name,email'}
              redirectLabel={'Add New Client'}
              withRedirect
              urlToRedirect={'/customer'}
              placeholder={translate('Select Client')}
            />
          </Form.Item>
        </Col>
        <Col className="gutter-row" xs={12} md={5}>
          <Form.Item
            label={translate('number')}
            name="number"
            initialValue={lastNumber}
            rules={[
              {
                required: true,
              },
            ]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col className="gutter-row" xs={12} md={5}>
          <Form.Item
            label={translate('year')}
            name="year"
            initialValue={currentYear}
            rules={[
              {
                required: true,
              },
            ]}
          >
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
        </Col>

        <Col className="gutter-row" xs={24} md={6}>
          <Form.Item
            label={translate('status')}
            name="status"
            rules={[
              {
                required: false,
              },
            ]}
            initialValue={'draft'}
          >
            <Select
              options={[
                { value: 'draft', label: translate('Draft') },
                { value: 'pending', label: translate('Pending') },
                { value: 'sent', label: translate('Sent') },
                { value: 'accepted', label: translate('Accepted') },
                { value: 'declined', label: translate('Declined') },
              ]}
            />
          </Form.Item>
        </Col>

        <Col className="gutter-row" xs={24} md={8}>
          <Form.Item
            name="date"
            label={translate('Date')}
            rules={[
              {
                required: true,
                type: 'object',
              },
            ]}
            initialValue={dayjs()}
          >
            <DatePicker style={{ width: '100%' }} format={dateFormat} />
          </Form.Item>
        </Col>
        <Col className="gutter-row" xs={24} md={6}>
          <Form.Item
            name="expiredDate"
            label={translate('Expire Date')}
            rules={[
              {
                required: true,
                type: 'object',
              },
            ]}
            initialValue={dayjs().add(30, 'days')}
          >
            <DatePicker style={{ width: '100%' }} format={dateFormat} />
          </Form.Item>
        </Col>
        <Col className="gutter-row" xs={24} md={10}>
          <Form.Item label={translate('Note')} name="notes">
            <Input />
          </Form.Item>
        </Col>
      </Row>
      <Divider dashed />
      <Row gutter={[12, 12]} style={{ position: 'relative' }}>
        <Col className="gutter-row" span={4}>
          <p>{translate('Product')}</p>
        </Col>
        <Col className="gutter-row" span={4}>
          <p>{translate('Item')}</p>
        </Col>
        <Col className="gutter-row" span={4}>
          <p>{translate('Description')}</p>
        </Col>
        <Col className="gutter-row" span={3}>
          <p>{translate('Quantity')}</p>
        </Col>
        <Col className="gutter-row" span={4}>
          <p>{translate('Price')}</p>
        </Col>
        <Col className="gutter-row" span={5}>
          <p>{translate('Total')}</p>
        </Col>
      </Row>
      <Form.List name="items">
        {(fields: any, { add, remove }: any) => (
          <>
            {fields.map((field: any) => (
              <ItemRow
                key={field.key}
                remove={(idx: any) => {
                  remove(idx);
                  setTimeout(() => onItemsChange?.(), 0);
                }}
                field={field}
                current={current}
                form={form}
                onItemChange={onItemsChange}
              />
            ))}
            <Form.Item>
              <Button
                type="dashed"
                onClick={() => add()}
                block
                icon={<PlusOutlined />}
                ref={addField}
              >
                {translate('Add field')}
              </Button>
            </Form.Item>
          </>
        )}
      </Form.List>
      <Divider dashed />
      <div style={{ position: 'relative', width: '100%', float: 'right' }}>
        <Row gutter={[12, -5]}>
          <Col className="gutter-row" span={5}>
            <Form.Item>
              <Button type="primary" htmlType="submit" icon={<PlusOutlined />} block>
                {translate('Save')}
              </Button>
            </Form.Item>
          </Col>
          <Col className="gutter-row" span={4} offset={10}>
            <p style={{ paddingLeft: '12px', paddingTop: '5px', margin: 0, textAlign: 'right' }}>
              {translate('Sub Total')} :
            </p>
          </Col>
          <Col className="gutter-row" span={5}>
            <MoneyInputFormItem readOnly value={subTotal} />
          </Col>
        </Row>
        <Row gutter={[12, -5]}>
          <Col className="gutter-row" span={4} offset={15}>
            <Form.Item
              name="taxRate"
              initialValue={0}
              rules={[
                {
                  required: true,
                  message: 'Please select a tax rate',
                },
              ]}
            >
              <SelectAsync
                entity={'taxes'}
                outputValue={'taxValue'}
                displayLabels={['taxName']}
                withRedirect={true}
                urlToRedirect="/taxes"
                redirectLabel={translate('Add New Tax')}
                placeholder={translate('Select Tax Value')}
              />
            </Form.Item>
          </Col>
          <Col className="gutter-row" span={5}>
            <MoneyInputFormItem readOnly value={taxTotal} />
          </Col>
        </Row>
        <Row gutter={[12, -5]}>
          <Col className="gutter-row" span={4} offset={15}>
            <p style={{ paddingLeft: '12px', paddingTop: '5px', margin: 0, textAlign: 'right' }}>
              {translate('Discount')} :
            </p>
          </Col>
          <Col className="gutter-row" span={5}>
            <Form.Item name="discount" initialValue={0}>
              <InputNumber min={0} style={{ width: '100%' }} className="moneyInput" controls={false} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={[12, -5]}>
          <Col className="gutter-row" span={4} offset={15}>
            <p style={{ paddingLeft: '12px', paddingTop: '5px', margin: 0, textAlign: 'right' }}>
              {translate('Total')} :
            </p>
          </Col>
          <Col className="gutter-row" span={5}>
            <MoneyInputFormItem readOnly value={total} />
          </Col>
        </Row>
      </div>
    </>
  );
}
