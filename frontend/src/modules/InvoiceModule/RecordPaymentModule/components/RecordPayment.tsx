import { useState, useEffect } from 'react';
import { Form, Button } from 'antd';

import { useSelector, useDispatch } from 'react-redux';
import { erp } from '@/redux/erp/actions';
import { selectRecordPaymentItem } from '@/redux/erp/selectors';
import useLanguage from '@/locale/useLanguage';

import Loading from '@/components/Loading';

import PaymentForm from '@/forms/PaymentForm';
import { useNavigate } from 'react-router-dom';
import calculate from '@/utils/calculate';

export default function RecordPayment({ config }: any) {
  const navigate = useNavigate();
  const translate = useLanguage();
  let { entity } = config;

  const dispatch: any = useDispatch();

  const { isLoading, isSuccess, current: currentInvoice }: any = useSelector(selectRecordPaymentItem);

  const [form] = Form.useForm();

  const [maxAmount, setMaxAmount]: any = useState(0);
  useEffect(() => {
    if (currentInvoice) {
      const credit = Number(currentInvoice.credit || 0);
      const total = Number(currentInvoice.total || 0);
      const discount = Number(currentInvoice.discount || 0);
      const totalDue = Math.max(0, calculate.sub(total, discount));
      setMaxAmount(Math.max(0, calculate.sub(totalDue, credit)));
    }
  }, [currentInvoice]);
  useEffect(() => {
    if (isSuccess) {
      form.resetFields();
      dispatch(erp.resetAction({ actionType: 'recordPayment' }));
      dispatch(erp.list({ entity }));
      navigate(`/${entity}/`);
    }
  }, [isSuccess]);

  const onSubmit = (fieldsValue: any) => {
    if (currentInvoice) {
      const { _id: invoice } = currentInvoice;
      const client = currentInvoice.client?._id || currentInvoice.client;
      fieldsValue = {
        ...fieldsValue,
        invoice,
        ...(client ? { client } : {}),
      };
    }

    dispatch(
      erp.recordPayment({
        entity: 'payment',
        jsonData: fieldsValue,
      })
    );
  };

  return (
    <Loading isLoading={isLoading}>
      <Form form={form} layout="vertical" onFinish={onSubmit}>
        <PaymentForm maxAmount={maxAmount} />
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={isLoading} disabled={isLoading || maxAmount <= 0}>
            {translate('Record Payment')}
          </Button>
        </Form.Item>
      </Form>
    </Loading>
  );
}
