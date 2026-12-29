import { useEffect, useMemo } from 'react';
import dayjs from 'dayjs';
import { Form, Input, InputNumber, Button, Select, DatePicker, Divider, Row, Col } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';

import AutoCompleteAsync from '@/components/AutoCompleteAsync';
import SelectAsync from '@/components/SelectAsync';
import MoneyInputFormItem from '@/components/MoneyInputFormItem';
import { request } from '@/request';
import calculate from '@/utils/calculate';
import { useDate } from '@/settings';
import useLanguage from '@/locale/useLanguage';

export default function SalesOrderForm({ isUpdateForm = false }: { isUpdateForm?: boolean }) {
  const translate = useLanguage();
  const { dateFormat } = useDate();
  const form = Form.useFormInstance();

  const watchedItems = Form.useWatch('items', form);
  const watchedTaxRate = Form.useWatch('taxRate', form);
  const watchedDiscount = Form.useWatch('discount', form);

  const { subTotal, taxTotal, total } = useMemo(() => {
    const items = Array.isArray(watchedItems) ? watchedItems : [];
    let sub = 0;
    for (const item of items) {
      if (!item) continue;
      const qty = Number(item.quantity || 0);
      const price = Number(item.price || 0);
      if (qty > 0 && price >= 0) {
        sub = calculate.add(sub, calculate.multiply(qty, price));
      }
    }
    const rate = Number(watchedTaxRate || 0) / 100;
    const tax = Number.parseFloat(String(calculate.multiply(sub, rate) || 0));
    const discount = Number(watchedDiscount || 0);
    const gross = calculate.add(sub, tax);
    const finalTotal = Math.max(0, Number.parseFloat(String(calculate.sub(gross, discount) || 0)));
    return { subTotal: sub, taxTotal: tax, total: finalTotal };
  }, [watchedItems, watchedTaxRate, watchedDiscount]);

  useEffect(() => {
    if (!isUpdateForm) {
      const currentItems = form.getFieldValue('items');
      if (!Array.isArray(currentItems) || currentItems.length === 0) {
        form.setFieldValue('items', [{ quantity: 1, price: 0, itemName: '' }]);
      }
    }
  }, [isUpdateForm, form]);

  const handleProductSelect = async (index: number, productId: any) => {
    if (!productId) {
      form.setFieldValue(['items', index, 'product'], undefined);
      form.setFieldValue(['items', index, 'itemName'], '');
      form.setFieldValue(['items', index, 'description'], '');
      form.setFieldValue(['items', index, 'price'], 0);
      return;
    }
    try {
      const res = await request.read({ entity: 'product', id: productId });
      if (res?.result) {
        const product = res.result as {
          _id?: string;
          name?: string;
          description?: string;
          price?: number;
        };
        form.setFieldValue(['items', index, 'product'], product._id || productId);
        form.setFieldValue(['items', index, 'itemName'], product.name || '');
        form.setFieldValue(['items', index, 'description'], product.description || '');
        form.setFieldValue(['items', index, 'price'], Number(product.price || 0));
        const qty = form.getFieldValue(['items', index, 'quantity']);
        if (!qty) form.setFieldValue(['items', index, 'quantity'], 1);
      }
    } catch {
      // Allow manual entry if product lookup fails
    }
  };

  return (
    <>
      <Form.Item
        name="client"
        label={translate('Client')}
        rules={[{ required: true, message: 'Please select a customer' }]}
      >
        <AutoCompleteAsync
          entity="client"
          displayLabels={['name', 'email']}
          searchFields="name,email"
          outputValue="_id"
          withRedirect
          urlToRedirect="/customer"
          redirectLabel="Add New Client"
          placeholder={translate('Select Client')}
        />
      </Form.Item>

      <Row gutter={12}>
        <Col span={12}>
          <Form.Item
            name="date"
            label={translate('Date')}
            initialValue={dayjs()}
            rules={[{ required: true, type: 'object' }]}
          >
            <DatePicker style={{ width: '100%' }} format={dateFormat} />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item
            name="expiredDate"
            label={translate('Expected Delivery')}
            initialValue={dayjs().add(7, 'days')}
            rules={[{ required: true, type: 'object' }]}
          >
            <DatePicker style={{ width: '100%' }} format={dateFormat} />
          </Form.Item>
        </Col>
      </Row>

      <Form.Item
        name="status"
        label={translate('Status')}
        initialValue="draft"
        rules={[{ required: true }]}
      >
        <Select
          options={[
            { value: 'draft', label: 'Draft' },
            { value: 'pending', label: 'Pending' },
            { value: 'confirmed', label: 'Confirmed' },
            { value: 'shipped', label: 'Shipped' },
            { value: 'delivered', label: 'Delivered' },
            { value: 'cancelled', label: 'Cancelled' },
            { value: 'invoiced', label: 'Invoiced' },
          ]}
        />
      </Form.Item>

      <Divider dashed>{translate('Products')}</Divider>

      <Form.List name="items">
        {(fields, { add, remove }) => (
          <>
            {fields.map(({ key, name }) => (
              <div
                key={key}
                style={{
                  border: '1px solid #f0f0f0',
                  borderRadius: 6,
                  padding: 10,
                  marginBottom: 10,
                  position: 'relative',
                }}
              >
                <Form.Item name={[name, 'product']} label={translate('Product')} style={{ marginBottom: 8 }}>
                  <AutoCompleteAsync
                    entity="product"
                    displayLabels={['name', 'sku']}
                    searchFields="name,sku"
                    outputValue="_id"
                    placeholder={translate('Select product')}
                    onChange={(val: any) => handleProductSelect(name, val)}
                  />
                </Form.Item>
                <Form.Item
                  name={[name, 'itemName']}
                  label={translate('Item')}
                  rules={[{ required: true, message: 'Item name is required' }]}
                  style={{ marginBottom: 8 }}
                >
                  <Input placeholder="Item name" />
                </Form.Item>
                <Form.Item name={[name, 'description']} label={translate('Description')} style={{ marginBottom: 8 }}>
                  <Input placeholder="Description" />
                </Form.Item>
                <Row gutter={8}>
                  <Col span={10}>
                    <Form.Item
                      name={[name, 'quantity']}
                      label={translate('Quantity')}
                      initialValue={1}
                      rules={[{ required: true }]}
                      style={{ marginBottom: 0 }}
                    >
                      <InputNumber min={1} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={10}>
                    <Form.Item
                      name={[name, 'price']}
                      label={translate('Price')}
                      initialValue={0}
                      rules={[{ required: true }]}
                      style={{ marginBottom: 0 }}
                    >
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={4} style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                    {fields.length > 1 && (
                      <Button
                        danger
                        type="text"
                        icon={<DeleteOutlined />}
                        onClick={() => remove(name)}
                      />
                    )}
                  </Col>
                </Row>
              </div>
            ))}
            <Form.Item>
              <Button
                type="dashed"
                onClick={() => add({ quantity: 1, price: 0, itemName: '' })}
                block
                icon={<PlusOutlined />}
              >
                {translate('Add product')}
              </Button>
            </Form.Item>
          </>
        )}
      </Form.List>

      <Row gutter={12}>
        <Col span={12}>
          <Form.Item name="taxRate" label={translate('Tax Rate (%)')} initialValue={0}>
            <SelectAsync
              entity="taxes"
              outputValue="taxValue"
              displayLabels={['taxName']}
              withRedirect
              urlToRedirect="/taxes"
              redirectLabel={translate('Add New Tax')}
              placeholder={translate('Select Tax Value')}
            />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="discount" label={translate('Discount')} initialValue={0}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={8} style={{ marginBottom: 12 }}>
        <Col span={8}>
          <div style={{ fontSize: 12, color: '#888' }}>{translate('Sub Total')}</div>
          <MoneyInputFormItem readOnly value={subTotal} />
        </Col>
        <Col span={8}>
          <div style={{ fontSize: 12, color: '#888' }}>{translate('Tax Total')}</div>
          <MoneyInputFormItem readOnly value={taxTotal} />
        </Col>
        <Col span={8}>
          <div style={{ fontSize: 12, color: '#888' }}>{translate('Total')}</div>
          <MoneyInputFormItem readOnly value={total} />
        </Col>
      </Row>

      <Form.Item name="notes" label={translate('Notes')}>
        <Input.TextArea rows={3} />
      </Form.Item>
    </>
  );
}
