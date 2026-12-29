import { useState, useEffect } from 'react';
import { Form, Input, InputNumber, Row, Col } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { useMoney } from '@/settings';
import calculate from '@/utils/calculate';
import useLanguage from '@/locale/useLanguage';
import { request } from '@/request';
import AutoCompleteAsync from '@/components/AutoCompleteAsync';

export default function ItemRow({ field, remove, current = null, form, onItemChange }: any) {
  const translate = useLanguage();
  const [totalState, setTotal]: any = useState(0);
  const [price, setPrice]: any = useState(0);
  const [quantity, setQuantity]: any = useState(0);
  const [productInfo, setProductInfo]: any = useState(null);

  const money = useMoney();
  const namePath = (key: string) => ['items', field.name, key];

  // Hydrate row display state when editing an existing document
  useEffect(() => {
    if (!current) return;
    const list = current.items || current.invoice?.items || [];
    const item = list[field.name];
    if (item) {
      setQuantity(Number(item.quantity || 0));
      setPrice(Number(item.price || 0));
      if (item.product && typeof item.product === 'object') {
        setProductInfo(item.product);
      }
    }
  }, [current, field.name]);

  useEffect(() => {
    const currentTotal = calculate.multiply(Number(price || 0), Number(quantity || 0));
    setTotal(currentTotal);
  }, [price, quantity]);

  const updateQt = (value: any) => {
    setQuantity(Number(value || 0));
    onItemChange?.();
  };

  const updatePrice = (value: any) => {
    setPrice(Number(value || 0));
    onItemChange?.();
  };

  // Resolve selected product details and auto-fill itemName / description / price
  const handleProductChange = async (productId: any) => {
    if (!productId) {
      setProductInfo(null);
      setPrice(0);
      if (form) {
        form.setFieldValue(namePath('product'), undefined);
        form.setFieldValue(namePath('itemName'), '');
        form.setFieldValue(namePath('description'), '');
        form.setFieldValue(namePath('price'), undefined);
      }
      onItemChange?.();
      return;
    }

    if (form) {
      form.setFieldValue(namePath('product'), productId);
    }

    try {
      const response = await request.read({ entity: 'product', id: productId });
      if (response && response.result) {
        const product = response.result as {
          _id?: string;
          name?: string;
          description?: string;
          price?: number;
          trackStock?: boolean;
          availableQuantity?: number;
          stockQuantity?: number;
          minStock?: number;
        };
        setProductInfo(product);
        const unitPrice = Number(product.price || 0);
        setPrice(unitPrice);
        if (form) {
          form.setFieldValue(namePath('product'), product._id);
          form.setFieldValue(namePath('itemName'), product.name || '');
          form.setFieldValue(namePath('description'), product.description || '');
          form.setFieldValue(namePath('price'), unitPrice);
          const currentQty = form.getFieldValue(namePath('quantity'));
          if (currentQty === undefined || currentQty === null) {
            form.setFieldValue(namePath('quantity'), 1);
            setQuantity(1);
          }
        }
        onItemChange?.();
      }
    } catch {
      // Ignore read errors; user can still fill fields manually
    }
  };

  return (
    <Row gutter={[12, 12]} style={{ position: 'relative', alignItems: 'flex-start' }}>
      <Col className="gutter-row" span={4}>
        <Form.Item name={[field.name, 'product']} style={{ marginBottom: 4 }}>
          <AutoCompleteAsync
            entity={'product'}
            displayLabels={['name', 'sku']}
            searchFields={'name,sku'}
            outputValue={'_id'}
            placeholder={translate('Select product')}
            onChange={handleProductChange}
          />
        </Form.Item>
        {productInfo && productInfo.trackStock !== false && (
          <div style={{ fontSize: 11, marginBottom: 8 }}>
            {`Available: ${productInfo.availableQuantity ?? productInfo.stockQuantity ?? 0}`}
            {(productInfo.availableQuantity ?? productInfo.stockQuantity ?? 0) <=
              (productInfo.minStock || 0) &&
              (productInfo.availableQuantity ?? productInfo.stockQuantity ?? 0) > 0 && (
                <span style={{ color: '#faad14', marginLeft: 6 }}>⚠ Low stock</span>
              )}
            {(productInfo.availableQuantity ?? productInfo.stockQuantity ?? 0) <= 0 && (
              <span style={{ color: '#f5222d', marginLeft: 6 }}>⛔ Out of stock</span>
            )}
          </div>
        )}
      </Col>
      <Col className="gutter-row" span={4}>
        <Form.Item
          name={[field.name, 'itemName']}
          rules={[
            {
              required: true,
              message: 'Missing item name',
            },
            {
              pattern: /^(?!\s*$)[\s\S]+$/,
              message: 'Item name cannot be blank',
            },
          ]}
        >
          <Input placeholder="Item Name" />
        </Form.Item>
      </Col>
      <Col className="gutter-row" span={4}>
        <Form.Item name={[field.name, 'description']}>
          <Input placeholder="Description" />
        </Form.Item>
      </Col>
      <Col className="gutter-row" span={3}>
        <Form.Item
          name={[field.name, 'quantity']}
          initialValue={1}
          rules={[{ required: true }]}
        >
          <InputNumber style={{ width: '100%' }} min={0} onChange={updateQt} />
        </Form.Item>
      </Col>
      <Col className="gutter-row" span={4}>
        <Form.Item name={[field.name, 'price']} rules={[{ required: true }]}>
          <InputNumber
            className="moneyInput"
            onChange={updatePrice}
            min={0}
            controls={false}
            addonAfter={money.currency_position === 'after' ? money.currency_symbol : undefined}
            addonBefore={money.currency_position === 'before' ? money.currency_symbol : undefined}
          />
        </Form.Item>
      </Col>
      <Col className="gutter-row" span={5}>
        <Form.Item>
          <InputNumber
            readOnly
            className="moneyInput"
            value={totalState}
            min={0}
            controls={false}
            addonAfter={money.currency_position === 'after' ? money.currency_symbol : undefined}
            addonBefore={money.currency_position === 'before' ? money.currency_symbol : undefined}
            formatter={(value: any) =>
              money.amountFormatter({ amount: value, currency_code: money.currency_code })
            }
          />
        </Form.Item>
      </Col>

      <div style={{ position: 'absolute', right: '-20px', top: '5px', cursor: 'pointer' }}>
        <DeleteOutlined onClick={() => remove(field.name)} />
      </div>
    </Row>
  );
}
